import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';
import { isBotUserAgent } from '@/lib/analytics/bot-filter';
import { getReelAdsConfig, saveReelAdsConfig } from '@/lib/db/reel-ads';

const trackSchema = z.object({
  adId: z.string().min(1).max(100),
  action: z.enum(['impression', 'click']),
});

const limiter = new RateLimiter({
  maxTokens: 40,
  refillRate: 20,
  refillIntervalMs: 60000,
});

export async function POST(request: NextRequest) {
  try {
    const ua = request.headers.get('user-agent') || '';
    if (isBotUserAgent(ua)) {
      return NextResponse.json({ success: true, ignored: 'bot' });
    }

    const ip = getClientIp(request);
    const rate = limiter.consume(`reel-ad:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const body = await request.json();
    const parsed = trackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const current = await getReelAdsConfig();
    let matched = false;
    const nextAds = current.ads.map((ad) => {
      if (ad.id !== parsed.data.adId) return ad;
      matched = true;
      return {
        ...ad,
        impressions:
          parsed.data.action === 'impression' ? ad.impressions + 1 : ad.impressions,
        clicks: parsed.data.action === 'click' ? ad.clicks + 1 : ad.clicks,
      };
    });

    if (!matched) {
      return NextResponse.json({ success: false, error: 'Ad not found' }, { status: 404 });
    }

    await saveReelAdsConfig({ ...current, ads: nextAds });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Tracking failed' }, { status: 500 });
  }
}
