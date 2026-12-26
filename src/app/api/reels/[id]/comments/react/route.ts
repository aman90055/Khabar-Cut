import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { isBotUserAgent } from '@/lib/analytics/bot-filter';
import { COMMENT_REACTION_KEYS } from '@/lib/comment-reactions';
import { toggleCommentReaction } from '@/lib/db/comment-reactions';

const reactSchema = z.object({
  commentId: z.string().trim().min(2).max(120),
  reaction: z.enum(COMMENT_REACTION_KEYS as [string, ...string[]]),
  visitorId: z.string().trim().min(4).max(120),
});

const limiter = new RateLimiter({
  maxTokens: 45,
  refillRate: 20,
  refillIntervalMs: 60000,
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ua = request.headers.get('user-agent') || '';
    if (isBotUserAgent(ua)) {
      return NextResponse.json({ error: 'Ignored' }, { status: 204 });
    }

    const ip = getClientIp(request);
    const rate = limiter.consume(`reel-comment-react:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'कृपया थोड़ी देर बाद प्रयास करें।' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 30) } }
      );
    }

    const { id: reelId } = await context.params;
    if (!reelId || reelId.length > 100) {
      return NextResponse.json({ error: 'Invalid reel ID' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = reactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid reaction payload' }, { status: 400 });
    }

    const snapshot = await toggleCommentReaction({
      scope: 'reel',
      parentId: reelId,
      commentId: parsed.data.commentId,
      reaction: parsed.data.reaction as (typeof COMMENT_REACTION_KEYS)[number],
      visitorId: parsed.data.visitorId,
    });

    return NextResponse.json({ success: true, reactions: snapshot });
  } catch (err) {
    console.error('[ReelCommentReact] Error:', err);
    return NextResponse.json({ error: 'Failed to update reaction' }, { status: 500 });
  }
}
