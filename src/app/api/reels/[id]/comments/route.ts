import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAuth } from '@/middleware/rbac';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { getCommentReactionsMap } from '@/lib/db/comment-reactions';
import { createEmptyReactionsSnapshot } from '@/lib/comment-reactions';

const COMMENT_GROUP = 'reel_comments';
const MAX_COMMENTS = 200;

export interface StoredReelComment {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
  is_staff?: boolean;
  role_name?: string | null;
}

const createCommentSchema = z.object({
  author_name: z.string().trim().min(1).max(60).optional(),
  body: z.string().trim().min(1).max(500),
});

const limiter = new RateLimiter({
  maxTokens: 20,
  refillRate: 8,
  refillIntervalMs: 60000,
});

async function loadReelComments(reelId: string): Promise<{
  rowId: string | null;
  comments: StoredReelComment[];
}> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from('settings')
    .select('id, value')
    .eq('group', COMMENT_GROUP)
    .eq('key', reelId)
    .maybeSingle();

  const raw = (data?.value as { items?: unknown } | null)?.items;
  const comments = Array.isArray(raw)
    ? raw.filter(
        (c): c is StoredReelComment =>
          Boolean(c && typeof c === 'object' && 'id' in c && 'body' in c)
      )
    : [];
  return { rowId: data?.id ?? null, comments };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Invalid reel ID' }, { status: 400 });
    }
    const visitorId = request.nextUrl.searchParams.get('visitorId');
    const [{ comments }, reactionsMap] = await Promise.all([
      loadReelComments(id),
      getCommentReactionsMap('reel', id, visitorId).catch(() => ({})),
    ]);
    const enriched = comments.map((c) => ({
      ...c,
      reactions:
        (reactionsMap as Record<string, ReturnType<typeof createEmptyReactionsSnapshot>>)[c.id] ??
        createEmptyReactionsSnapshot(),
    }));
    return NextResponse.json({
      success: true,
      data: enriched,
      count: enriched.length,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load comments' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(request);
    const rate = limiter.consume(`reel-comment:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const { id } = await context.params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Invalid reel ID' }, { status: 400 });
    }

    const payload = await request.json().catch(() => ({}));
    const parsed = createCommentSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'कृपया सही टिप्पणी लिखें (1–500 अक्षर)।' },
        { status: 400 }
      );
    }

    let authorName = parsed.data.author_name || 'पाठक';
    let isStaff = false;
    let roleName: string | null = null;

    try {
      const authUser = await requireAuth();
      if (authUser) {
        authorName = authUser.fullName || authUser.email?.split('@')[0] || authorName;
        const slug = authUser.role?.slug?.toLowerCase();
        if (slug && slug !== 'reader' && slug !== 'guest') {
          isStaff = true;
          roleName = authUser.role?.name || 'Staff';
        }
      }
    } catch {}

    const newComment: StoredReelComment = {
      id: `rc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      author_name: authorName,
      body: parsed.data.body,
      created_at: new Date().toISOString(),
      is_staff: isStaff,
      role_name: roleName,
    };

    const supabase = createAdminClient();
    const { rowId, comments } = await loadReelComments(id);
    const nextComments = [...comments, newComment].slice(-MAX_COMMENTS);

    if (rowId) {
      const { error } = await supabase
        .from('settings')
        .update({ value: { items: nextComments }, updated_at: new Date().toISOString() })
        .eq('id', rowId);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    } else {
      const { error } = await supabase.from('settings').insert({
        group: COMMENT_GROUP,
        key: id,
        value: { items: nextComments },
        updated_at: new Date().toISOString(),
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      data: newComment,
      count: nextComments.length,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to post comment' },
      { status: 500 }
    );
  }
}
