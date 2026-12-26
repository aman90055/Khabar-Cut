import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { z } from 'zod';
import crypto from 'crypto';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { sanitizeText } from '@/utils/sanitize';
import { getAuthUser } from '@/lib/supabase/server';
import { getCommentReactionsMap } from '@/lib/db/comment-reactions';
import { createEmptyReactionsSnapshot } from '@/lib/comment-reactions';

const postCommentSchema = z.object({
  author_name: z.string().trim().min(1).max(100),
  author_email: z.string().trim().toLowerCase().email().max(160),
  body: z.string().trim().min(2).max(2000),
});

const commentLimiter = new RateLimiter({
  maxTokens: 5,
  refillRate: 1,
  refillIntervalMs: 60000,
});

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LINK_SPAM_REGEX = /(https?:\/\/|www\.|<a\b|bit\.ly|tinyurl\.com|t\.me\/)/i;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ articleId: string }> }
) {
  try {
    const supabase = createAdminClient();
    const { articleId } = await params;

    if (!UUID_REGEX.test(articleId)) {
      return NextResponse.json({ error: 'Invalid article ID' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const visitorId = searchParams.get('visitorId');

    const [commentsRes, reactionsMap] = await Promise.all([
      supabase
        .from('comments')
        .select('id, content, created_at, user:users!user_id(full_name)')
        .eq('article_id', articleId)
        .eq('status', 'APPROVED')
        .is('deleted_at', null)
        .order('created_at', { ascending: true })
        .limit(200),
      getCommentReactionsMap('article', articleId, visitorId).catch(() => ({})),
    ]);

    const { data, error } = commentsRes;

    if (error) {
      console.error('Error fetching comments:', error);
      return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
    }

    const formatted = (data || []).map((c: Record<string, unknown>) => {
      const userRel = Array.isArray(c.user) ? c.user[0] : c.user;
      const authorName =
        (userRel as { full_name?: string } | null)?.full_name || 'पाठक';
      const cid = String(c.id);
      return {
        id: cid,
        author_name: authorName,
        body: c.content,
        created_at: c.created_at,
        reactions:
          (reactionsMap as Record<string, ReturnType<typeof createEmptyReactionsSnapshot>>)[cid] ??
          createEmptyReactionsSnapshot(),
      };
    });

    return NextResponse.json({ data: formatted });
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ articleId: string }> }
) {
  try {
    const ip = getClientIp(request);
    const rate = commentLimiter.consume(`comment:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'कृपया थोड़ी देर बाद दोबारा टिप्पणी करें।' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 60) } }
      );
    }

    const supabase = createAdminClient();
    const { articleId } = await params;

    if (!UUID_REGEX.test(articleId)) {
      return NextResponse.json({ error: 'Invalid article ID' }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const parsed = postCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
    }

    // Confirm article exists and is publicly published
    const { data: article } = await supabase
      .from('articles')
      .select('id, status')
      .eq('id', articleId)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .maybeSingle();

    if (!article) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    const email = parsed.data.author_email;
    const name = sanitizeText(parsed.data.author_name).slice(0, 100);
    const content = sanitizeText(parsed.data.body).slice(0, 2000);
    if (!name || content.length < 2) {
      return NextResponse.json({ error: 'कृपया मान्य नाम और टिप्पणी लिखें।' }, { status: 400 });
    }

    const authUser = await getAuthUser().catch(() => null);
    const now = new Date().toISOString();

    // Prevent anonymous impersonation of registered staff/verified accounts
    let userId: string;
    const { data: existingUser } = await supabase
      .from('users')
      .select('id, auth_id, role:role_id(level)')
      .eq('email', email)
      .maybeSingle();

    if (existingUser) {
      const roleRel = Array.isArray(existingUser.role) ? existingUser.role[0] : existingUser.role;
      const roleLevel = Number((roleRel as { level?: number } | null)?.level ?? 100);
      const isOwner = Boolean(authUser && existingUser.auth_id && authUser.id === existingUser.auth_id);
      if (roleLevel <= 49 && !isOwner) {
        return NextResponse.json(
          { error: 'इस ईमेल से टिप्पणी करने के लिए कृपया अपने खाते में लॉगिन करें।' },
          { status: 403 }
        );
      }
      userId = existingUser.id;
    } else {
      userId = crypto.randomUUID();
      const { data: readerRole } = await supabase
        .from('roles')
        .select('id')
        .eq('slug', 'reader')
        .maybeSingle();

      await supabase.from('users').insert({
        id: userId,
        email,
        full_name: name,
        role_id: readerRole?.id || null,
        is_active: true,
        is_verified: false,
        auth_provider: 'guest',
        updated_at: now,
      });
    }

    // Hold comments containing links for moderation to block spam campaigns
    const status = LINK_SPAM_REGEX.test(content) ? 'PENDING' : 'APPROVED';
    const commentId = crypto.randomUUID();
    const { data, error } = await supabase
      .from('comments')
      .insert({
        id: commentId,
        article_id: articleId,
        user_id: userId,
        content,
        status,
        updated_at: now,
      })
      .select()
      .single();

    if (error) {
      console.error('Error inserting comment:', error);
      return NextResponse.json({ error: 'Failed to create comment' }, { status: 500 });
    }

    return NextResponse.json(
      {
        data: {
          id: data.id,
          author_name: name,
          body: data.content,
          status: data.status,
          created_at: data.created_at,
        },
        pendingModeration: status === 'PENDING',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Unexpected error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
