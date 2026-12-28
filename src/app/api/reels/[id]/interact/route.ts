import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAuth } from '@/middleware/rbac';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { isBotUserAgent } from '@/lib/analytics/bot-filter';

const interactSchema = z.object({
  action: z.enum(['view', 'like', 'unlike', 'share']),
  visitorId: z.string().trim().max(120).optional(),
});

const reelInteractLimiter = new RateLimiter({
  maxTokens: 30,
  refillRate: 10,
  refillIntervalMs: 60000,
});

function hashViewer(raw: string): string {
  return crypto.createHash('sha256').update(`kc-rv:${raw}`).digest('hex').slice(0, 24);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ua = request.headers.get('user-agent') || '';
    if (isBotUserAgent(ua)) {
      return NextResponse.json({ success: true, ignored: 'bot' });
    }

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

    // For views: exclude staff self-views and run atomic Postgres-backed 30-min dedupe
    // (replaces broken serverless in-memory Map).
    if (parsed.data.action === 'view') {
      try {
        const authUser = await requireAuth();
        const roleSlug = authUser?.role?.slug?.toLowerCase() || '';
        const roleLevel = authUser?.role?.level ?? 100;
        if (roleSlug && roleSlug !== 'reader' && roleSlug !== 'guest' && roleLevel <= 49) {
          const { data: existing } = await supabase
            .from('videos')
            .select('view_count, likes_count, shares_count')
            .eq('id', id)
            .maybeSingle();
          return NextResponse.json({
            success: true,
            ignored: 'staff_self_visit',
            view_count: Number(existing?.view_count ?? 0),
            likes_count: Number(existing?.likes_count ?? 0),
            shares_count: Number(existing?.shares_count ?? 0),
          });
        }
      } catch {}

      const viewerHash = hashViewer(parsed.data.visitorId || ip);
      const { data: viewRows, error: viewErr } = await supabase.rpc('try_increment_view', {
        p_scope: 'reel',
        p_target_id: id,
        p_viewer_hash: viewerHash,
        p_dedupe_seconds: 1800,
      });

      if (viewErr) {
        return NextResponse.json({ error: viewErr.message }, { status: 500 });
      }

      const row = Array.isArray(viewRows) ? viewRows[0] : viewRows;
      if (!row) {
        return NextResponse.json({ error: 'Reel not found or unpublished' }, { status: 404 });
      }

      return NextResponse.json({
        success: true,
        deduped: !row.incremented,
        view_count: Number(row.new_count ?? 0),
        likes_count: Number(row.likes_count ?? 0),
        shares_count: Number(row.shares_count ?? 0),
      });
    }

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
