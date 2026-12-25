import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAuth } from '@/middleware/rbac';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';

const FOLLOW_GROUP = 'author_followers';

const followBodySchema = z.object({
  followerKey: z.string().min(4).max(120).optional(),
});

const limiter = new RateLimiter({
  maxTokens: 40,
  refillRate: 15,
  refillIntervalMs: 60000,
});

function sanitizeKey(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._:-]/g, '').slice(0, 100);
  return cleaned.length >= 4 ? cleaned : null;
}

async function resolveFollowerId(request: NextRequest, bodyKey?: string | null): Promise<string | null> {
  try {
    const authUser = await requireAuth();
    if (authUser?.id) return `u:${authUser.id}`;
  } catch {}
  const fromQuery = request.nextUrl.searchParams.get('followerKey');
  const clean = sanitizeKey(bodyKey || fromQuery);
  return clean ? `g:${clean}` : null;
}

async function loadFollowers(authorId: string): Promise<{ rowId: string | null; followers: string[] }> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from('settings')
    .select('id, value')
    .eq('group', FOLLOW_GROUP)
    .eq('key', authorId)
    .maybeSingle();

  const raw = (data?.value as { followers?: unknown } | null)?.followers;
  const followers = Array.isArray(raw)
    ? Array.from(new Set(raw.filter((x): x is string => typeof x === 'string' && x.length > 0)))
    : [];
  return { rowId: data?.id ?? null, followers };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Invalid author ID' }, { status: 400 });
    }
    const followerId = await resolveFollowerId(request);
    const { followers } = await loadFollowers(id);
    return NextResponse.json({
      success: true,
      followerCount: followers.length,
      isFollowing: followerId ? followers.includes(followerId) : false,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load follow status' },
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
    const rate = limiter.consume(`follow:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const { id } = await context.params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Invalid author ID' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = followBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const followerId = await resolveFollowerId(request, parsed.data.followerKey);
    if (!followerId) {
      return NextResponse.json({ error: 'Missing follower identifier' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { rowId, followers } = await loadFollowers(id);
    const exists = followers.includes(followerId);
    const nextFollowers = exists
      ? followers.filter((x) => x !== followerId)
      : [...followers, followerId];

    if (rowId) {
      const { error } = await supabase
        .from('settings')
        .update({ value: { followers: nextFollowers }, updated_at: new Date().toISOString() })
        .eq('id', rowId);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    } else {
      const { error } = await supabase.from('settings').insert({
        group: FOLLOW_GROUP,
        key: id,
        value: { followers: nextFollowers },
        updated_at: new Date().toISOString(),
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      followerCount: nextFollowers.length,
      isFollowing: !exists,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to toggle follow' },
      { status: 500 }
    );
  }
}
