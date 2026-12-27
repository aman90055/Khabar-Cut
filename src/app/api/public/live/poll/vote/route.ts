import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { requireAuth } from '@/middleware/rbac';
import { PRIMARY_STREAM_KEY } from '@/lib/live-stream';
import { getActiveLivePoll, hashLiveVisitor } from '@/lib/db/live-hub';

export const dynamic = 'force-dynamic';

const voteSchema = z.object({
  pollId: z.string().uuid(),
  optionId: z.string().trim().min(1).max(40),
  visitorId: z.string().trim().min(4).max(100),
});

const limiter = new RateLimiter({
  maxTokens: 15,
  refillRate: 8,
  refillIntervalMs: 60000,
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = limiter.consume(`live-poll:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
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
      // Guest voter uses stable client visitorId
    }
    const voterHash = hashLiveVisitor(voterIdentity);

    const supabase = createAdminClient();
    const { data: poll } = await supabase
      .from('live_polls')
      .select('id, options, is_active')
      .eq('id', parsed.data.pollId)
      .eq('stream_key', PRIMARY_STREAM_KEY)
      .maybeSingle();

    if (!poll || !poll.is_active) {
      return NextResponse.json({ error: 'यह पोल अब सक्रिय नहीं है।' }, { status: 404 });
    }

    const opts = Array.isArray(poll.options) ? poll.options : [];
    const validOption = opts.some(
      (o) =>
        o &&
        typeof o === 'object' &&
        (o as { id?: unknown }).id === parsed.data.optionId
    );
    if (!validOption) {
      return NextResponse.json({ error: 'Invalid option' }, { status: 400 });
    }

    await supabase.from('live_poll_votes').upsert(
      [
        {
          poll_id: poll.id,
          option_id: parsed.data.optionId,
          voter_hash: voterHash,
        },
      ],
      { onConflict: 'poll_id,voter_hash' }
    );

    const updatedPoll = await getActiveLivePoll(PRIMARY_STREAM_KEY, voterHash);
    return NextResponse.json({ data: updatedPoll });
  } catch (err) {
    console.error('live poll vote error:', err);
    return NextResponse.json({ error: 'Failed to record vote' }, { status: 500 });
  }
}
