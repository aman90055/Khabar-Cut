import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AnalyticsService } from '@/server/services/analytics-service';
import { RateLimiter } from '@/lib/rate-limiter';

const pageviewSchema = z.object({
  pagePath: z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .transform((p) => (p.startsWith('/') ? p : `/${p}`)),
  articleId: z.string().uuid().optional().or(z.literal('')).transform((v) => v || undefined),
  referrer: z.string().trim().max(1000).optional(),
  sessionId: z.string().trim().max(120).optional(),
  deviceType: z.enum(['Mobile', 'Desktop', 'Tablet', 'mobile', 'desktop', 'tablet']).optional(),
});

const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|vercel-screenshot|vercel-favicon|uptime|pingdom|curl\/|wget\/|python-requests|go-http-client|facebookexternalhit|twitterbot|whatsapp|linkedinbot|embedly|quora|pinterest|mediapartners/i;

function safeDecodePath(rawPath: string): string {
  try {
    return decodeURIComponent(rawPath).slice(0, 1000);
  } catch {
    return rawPath.slice(0, 1000);
  }
}

const pageviewLimiter = new RateLimiter({
  maxTokens: 60,
  refillRate: 10,
  refillIntervalMs: 10000,
});

export async function POST(request: Request) {
  try {
    const userAgent = request.headers.get('user-agent')?.slice(0, 500) ?? '';
    if (BOT_UA_PATTERN.test(userAgent)) {
      return NextResponse.json({ success: true, ignored: 'bot' });
    }

    const forwarded = request.headers.get('x-forwarded-for');
    const cfIp = request.headers.get('cf-connecting-ip');
    const realIp = request.headers.get('x-real-ip');
    const ipAddress = (cfIp || (forwarded ? forwarded.split(',')[0] : realIp) || '127.0.0.1').trim();

    const rate = pageviewLimiter.consume(`pv:${ipAddress}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 10) } }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = pageviewSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid payload' }, { status: 400 });
    }

    const body = parsed.data;
    const decodedPath = safeDecodePath(body.pagePath);

    // Geographic detection from Edge CDN headers (Vercel / Cloudflare)
    const country =
      request.headers.get('x-vercel-ip-country') ||
      request.headers.get('cf-ipcountry') ||
      'IN';
    const region = request.headers.get('x-vercel-ip-country-region') || undefined;

    const result = await AnalyticsService.trackPageView({
      pagePath: decodedPath,
      articleId: body.articleId,
      referrer: body.referrer,
      sessionId: body.sessionId,
      ipAddress,
      userAgent: userAgent || undefined,
      country,
      region,
      deviceType: body.deviceType,
    });

    return NextResponse.json({
      success: true,
      views: result?.views,
      deduped: result?.deduped ?? false,
    });
  } catch (err: unknown) {
    console.error('[Analytics Track Error]:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
