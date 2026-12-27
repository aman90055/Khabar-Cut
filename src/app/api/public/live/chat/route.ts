import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { requireAuth } from '@/middleware/rbac';
import { sanitizeText } from '@/utils/sanitize';
import { PRIMARY_STREAM_KEY, normalizeLiveStreamConfig } from '@/lib/live-stream';
import { getLiveChatMessages, hashLiveVisitor } from '@/lib/db/live-hub';

export const dynamic = 'force-dynamic';

const chatSchema = z.object({
  authorName: z.string().trim().min(1).max(60).optional(),
  visitorId: z.string().trim().max(100).optional(),
  body: z.string().trim().min(1).max(300),
});

const LINK_SPAM_RE = /(https?:\/\/|www\.|<a\b|bit\.ly|tinyurl\.com|t\.me\/|wa\.me\/)/i;

const chatLimiter = new RateLimiter({
  maxTokens: 12,
  refillRate: 6,
  refillIntervalMs: 60000,
});

export async function GET() {
  try {
    const messages = await getLiveChatMessages(PRIMARY_STREAM_KEY, 60);
    return NextResponse.json({ data: messages });
  } catch (err) {
    console.error('live chat GET error:', err);
    return NextResponse.json({ error: 'Failed to load chat' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = chatLimiter.consume(`live-chat:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'कृपया थोड़ा धीरे संदेश भेजें।' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 10) } }
      );
    }

    const payload = await request.json().catch(() => ({}));
    const parsed = chatSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'कृपया 1–300 अक्षरों का सही संदेश लिखें।' },
        { status: 400 }
      );
    }

    const cleanBody = sanitizeText(parsed.data.body).trim();
    if (!cleanBody) {
      return NextResponse.json(
        { error: 'कृपया सही संदेश लिखें।' },
        { status: 400 }
      );
    }
    if (LINK_SPAM_RE.test(cleanBody)) {
      return NextResponse.json(
        { error: 'लाइव चैट में लिंक भेजने की अनुमति नहीं है।' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: streamSetting } = await supabase
      .from('settings')
      .select('value')
      .eq('group', 'live_stream')
      .eq('key', PRIMARY_STREAM_KEY)
      .maybeSingle();
    const config = normalizeLiveStreamConfig(streamSetting?.value);
    if (!config.chatEnabled) {
      return NextResponse.json(
        { error: 'लाइव चैट अभी बंद की गई है।' },
        { status: 403 }
      );
    }

    let authorName = sanitizeText(parsed.data.authorName || '').trim().slice(0, 60) || 'दर्शक';
    let isStaff = false;
    let authorRole: string | null = null;
    let userId: string | null = null;

    try {
      const authUser = await requireAuth();
      if (authUser) {
        userId = authUser.id;
        authorName =
          sanitizeText(authUser.fullName || authUser.email?.split('@')[0] || authorName)
            .trim()
            .slice(0, 60) || 'दर्शक';
        const slug = authUser.role?.slug?.toLowerCase();
        if (slug && slug !== 'reader' && slug !== 'guest') {
          isStaff = true;
          authorRole = authUser.role?.name || 'संपादकीय टीम';
        }
      }
    } catch {
      // Guest chat allowed when chatEnabled
    }

    const visitorHash = parsed.data.visitorId
      ? hashLiveVisitor(parsed.data.visitorId)
      : hashLiveVisitor(ip);

    const { data: inserted, error } = await supabase
      .from('live_chat_messages')
      .insert([
        {
          stream_key: PRIMARY_STREAM_KEY,
          author_name: authorName,
          author_role: authorRole,
          is_staff: isStaff,
          user_id: userId,
          visitor_hash: visitorHash,
          body: cleanBody,
        },
      ])
      .select('id, author_name, author_role, is_staff, body, is_pinned, created_at')
      .single();

    if (error || !inserted) {
      return NextResponse.json(
        { error: 'संदेश भेजा नहीं जा सका।' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        data: {
          id: String(inserted.id),
          authorName: String(inserted.author_name),
          authorRole: inserted.author_role ? String(inserted.author_role) : null,
          isStaff: Boolean(inserted.is_staff),
          body: String(inserted.body),
          isPinned: Boolean(inserted.is_pinned),
          createdAt: String(inserted.created_at),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('live chat POST error:', err);
    return NextResponse.json(
      { error: 'Failed to send chat message' },
      { status: 500 }
    );
  }
}
