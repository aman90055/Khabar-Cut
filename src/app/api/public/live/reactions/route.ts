import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import {
  LIVE_REACTION_KEYS,
  PRIMARY_STREAM_KEY,
  normalizeLiveStreamConfig,
  type LiveReactionKey,
} from '@/lib/live-stream';
import { getLiveReactionCounts } from '@/lib/db/live-hub';

export const dynamic = 'force-dynamic';

const reactionBatchSchema = z.object({
  counts: z.record(z.enum(LIVE_REACTION_KEYS), z.number().int().min(1).max(20)),
});

const limiter = new RateLimiter({
  maxTokens: 30,
  refillRate: 15,
  refillIntervalMs: 30000,
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = limiter.consume(`live-react:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many reactions' }, { status: 429 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = reactionBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid reaction payload' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: streamSetting } = await supabase
      .from('settings')
      .select('value')
      .eq('group', 'live_stream')
      .eq('key', PRIMARY_STREAM_KEY)
      .maybeSingle();
    const config = normalizeLiveStreamConfig(streamSetting?.value);
    if (!config.reactionsEnabled) {
      return NextResponse.json(
        { error: 'लाइव रिएक्शन अभी बंद हैं।' },
        { status: 403 }
      );
    }

    const entries = Object.entries(parsed.data.counts) as Array<[LiveReactionKey, number]>;
    if (entries.length === 0) {
      return NextResponse.json({ data: await getLiveReactionCounts(PRIMARY_STREAM_KEY) });
    }

    await Promise.all(
      entries.map(([reactionKey, delta]) =>
        supabase.rpc('increment_live_reaction', {
          p_stream_key: PRIMARY_STREAM_KEY,
          p_reaction_key: reactionKey,
          p_delta: Math.min(20, Math.max(1, delta)),
        })
      )
    );

    const updated = await getLiveReactionCounts(PRIMARY_STREAM_KEY);
    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error('live reaction error:', err);
    return NextResponse.json(
      { error: 'Failed to save reactions' },
      { status: 500 }
    );
  }
}
