import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { isBotUserAgent } from '@/lib/analytics/bot-filter';
import { POPULAR_GAMES } from '@/lib/games';

const GAME_GROUP = 'game_plays';
const VALID_SLUGS = new Set(POPULAR_GAMES.map((g) => g.slug));

const schema = z.object({
  slug: z.string().min(1).max(60),
});

const limiter = new RateLimiter({
  maxTokens: 20,
  refillRate: 6,
  refillIntervalMs: 60000,
});

export async function GET() {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('settings')
      .select('key, value')
      .eq('group', GAME_GROUP);

    const counts: Record<string, number> = {};
    let totalPlays = 0;
    for (const row of data ?? []) {
      const p = Number((row.value as { plays?: unknown } | null)?.plays || 0);
      counts[String(row.key)] = p;
      totalPlays += p;
    }
    return NextResponse.json({ success: true, counts, totalPlays });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load game stats' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const ua = request.headers.get('user-agent') || '';
    if (isBotUserAgent(ua)) {
      return NextResponse.json({ success: true, ignored: 'bot' });
    }
    const ip = getClientIp(request);
    if (!limiter.consume(`game:${ip}`).allowed) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    if (!parsed.success || !VALID_SLUGS.has(parsed.data.slug as (typeof POPULAR_GAMES)[number]['slug'])) {
      return NextResponse.json({ error: 'Invalid game slug' }, { status: 400 });
    }

    const slug = parsed.data.slug;
    const supabase = createAdminClient();
    const { data: row } = await supabase
      .from('settings')
      .select('id, value')
      .eq('group', GAME_GROUP)
      .eq('key', slug)
      .maybeSingle();

    const prevPlays = Number((row?.value as { plays?: unknown } | null)?.plays || 0);
    const nextPlays = prevPlays + 1;

    if (row?.id) {
      await supabase
        .from('settings')
        .update({ value: { plays: nextPlays }, updated_at: new Date().toISOString() })
        .eq('id', row.id);
    } else {
      await supabase.from('settings').insert({
        group: GAME_GROUP,
        key: slug,
        value: { plays: nextPlays },
        updated_at: new Date().toISOString(),
      });
    }

    return NextResponse.json({ success: true, slug, plays: nextPlays });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to record play' },
      { status: 500 }
    );
  }
}
