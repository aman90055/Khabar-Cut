import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { requireAuth } from '@/middleware/rbac';

export const dynamic = 'force-dynamic';

const POLL_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;

const voteSchema = z.object({
  pollId: z.string().trim().regex(POLL_ID_RE),
  optionId: z.string().trim().min(1).max(40),
  visitorId: z.string().trim().min(4).max(100),
});

const limiter = new RateLimiter({
  maxTokens: 25,
  refillRate: 12,
  refillIntervalMs: 60000,
});

function hashVoter(raw: string): string {
  return crypto.createHash('sha256').update(`kc-artpoll:${raw}`).digest('hex').slice(0, 24);
}

export interface ArticlePollVoteSnapshot {
  counts: Record<string, number>;
  totalVotes: number;
  userVotedOptionId: string | null;
}

async function buildSnapshots(
  pollIds: string[],
  voterHash: string | null
): Promise<Record<string, ArticlePollVoteSnapshot>> {
  const result: Record<string, ArticlePollVoteSnapshot> = {};
  for (const id of pollIds) {
    result[id] = { counts: {}, totalVotes: 0, userVotedOptionId: null };
  }
  if (pollIds.length === 0) return result;

  const supabase = createAdminClient();
  const { data } = await supabase
    .from('article_poll_votes')
    .select('poll_id, option_id, voter_hash')
    .in('poll_id', pollIds);

  for (const row of data || []) {
    const pid = String(row.poll_id);
    const oid = String(row.option_id);
    const bucket = result[pid] || { counts: {}, totalVotes: 0, userVotedOptionId: null };
    bucket.counts[oid] = (bucket.counts[oid] || 0) + 1;
    bucket.totalVotes += 1;
    if (voterHash && row.voter_hash === voterHash) {
      bucket.userVotedOptionId = oid;
    }
    result[pid] = bucket;
  }

  return result;
}

export async function GET(request: NextRequest) {
  try {
    const idsParam = request.nextUrl.searchParams.get('ids') || '';
    const pollIds = Array.from(
      new Set(
        idsParam
          .split(',')
          .map((s) => s.trim())
          .filter((s) => POLL_ID_RE.test(s))
      )
    ).slice(0, 20);

    if (pollIds.length === 0) {
      return NextResponse.json({ data: {} });
    }

    const rawVisitorId = request.nextUrl.searchParams.get('visitorId')?.trim() || '';
    let voterIdentity = rawVisitorId;
    try {
      const authUser = await requireAuth();
      if (authUser?.id) voterIdentity = `user:${authUser.id}`;
    } catch {
      // Guest voter uses stable client visitorId
    }
    const voterHash = voterIdentity ? hashVoter(voterIdentity) : null;

    const snapshots = await buildSnapshots(pollIds, voterHash);
    return NextResponse.json({ data: snapshots });
  } catch (err) {
    console.error('article-polls GET error:', err);
    return NextResponse.json({ error: 'Failed to load poll votes' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = limiter.consume(`artpoll:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'कृपया थोड़ी देर बाद प्रयास करें।' }, { status: 429 });
    }

    const payload = await request.json().catch(() => ({}));
    const parsed = voteSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid poll vote' }, { status: 400 });
    }

    let voterIdentity = parsed.data.visitorId;
    try {
      const authUser = await requireAuth();
      if (authUser?.id) voterIdentity = `user:${authUser.id}`;
    } catch {
      // Guest voter uses stable visitorId
    }
    const voterHash = hashVoter(voterIdentity);

    const supabase = createAdminClient();
    await supabase.from('article_poll_votes').upsert(
      [
        {
          poll_id: parsed.data.pollId,
          option_id: parsed.data.optionId,
          voter_hash: voterHash,
        },
      ],
      { onConflict: 'poll_id,voter_hash' }
    );

    const snapshots = await buildSnapshots([parsed.data.pollId], voterHash);
    return NextResponse.json({ data: snapshots[parsed.data.pollId] });
  } catch (err) {
    console.error('article-polls POST error:', err);
    return NextResponse.json({ error: 'Failed to save vote' }, { status: 500 });
  }
}
