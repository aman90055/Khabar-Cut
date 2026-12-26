import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { isBotUserAgent } from '@/lib/analytics/bot-filter';
import { COMMENT_REACTION_KEYS } from '@/lib/comment-reactions';
import { toggleCommentReaction } from '@/lib/db/comment-reactions';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const reactSchema = z.object({
  reaction: z.enum(COMMENT_REACTION_KEYS as [string, ...string[]]),
  visitorId: z.string().trim().min(4).max(120),
});

const limiter = new RateLimiter({
  maxTokens: 45,
  refillRate: 20,
  refillIntervalMs: 60000,
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ articleId: string; commentId: string }> }
) {
  try {
    const ua = request.headers.get('user-agent') || '';
    if (isBotUserAgent(ua)) {
      return NextResponse.json({ error: 'Ignored' }, { status: 204 });
    }

    const ip = getClientIp(request);
    const rate = limiter.consume(`comment-react:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'कृपया थोड़ी देर बाद प्रयास करें।' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 30) } }
      );
    }

    const { articleId, commentId } = await params;
    if (!UUID_REGEX.test(articleId) || !UUID_REGEX.test(commentId)) {
      return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = reactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid reaction payload' }, { status: 400 });
    }

    // Confirm comment belongs to this article & is approved
    const supabase = createAdminClient();
    const { data: comment } = await supabase
      .from('comments')
      .select('id')
      .eq('id', commentId)
      .eq('article_id', articleId)
      .eq('status', 'APPROVED')
      .is('deleted_at', null)
      .maybeSingle();

    if (!comment) {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
    }

    const snapshot = await toggleCommentReaction({
      scope: 'article',
      parentId: articleId,
      commentId,
      reaction: parsed.data.reaction as (typeof COMMENT_REACTION_KEYS)[number],
      visitorId: parsed.data.visitorId,
    });

    return NextResponse.json({ success: true, reactions: snapshot });
  } catch (err) {
    console.error('[ArticleCommentReact] Error:', err);
    return NextResponse.json({ error: 'Failed to update reaction' }, { status: 500 });
  }
}
