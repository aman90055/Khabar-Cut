import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';

const interactSchema = z.object({
  action: z.enum(['view', 'like', 'unlike', 'share']),
});

const reelInteractLimiter = new RateLimiter({
  maxTokens: 30,
  refillRate: 10,
  refillIntervalMs: 60000,
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(request);
    const rate = reelInteractLimiter.consume(`reel:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many requests' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 30) } }
      );
    }

    const { id } = await context.params;
    if (!id || id.length > 100) {
      return NextResponse.json({ error: 'Invalid reel ID' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = interactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid action', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data, error } = await supabase.rpc('increment_reel_metric', {
      p_reel_id: id,
      p_metric: parsed.data.action,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return NextResponse.json({ error: 'Reel not found or unpublished' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      view_count: Number(row.view_count ?? 0),
      likes_count: Number(row.likes_count ?? 0),
      shares_count: Number(row.shares_count ?? 0),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to record reel interaction' },
      { status: 500 }
    );
  }
}
