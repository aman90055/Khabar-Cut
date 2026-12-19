import { siteConfig } from '@/config/site';

const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;
const MAX_URLS_PER_BATCH = 100;
const REQUEST_TIMEOUT_MS = 5000;

export interface IndexNowResult {
  ok: boolean;
  status: number;
  submitted: number;
  skippedReason?: string;
}

export function getIndexNowConfig(): {
  configured: boolean;
  key: string | null;
  host: string;
  origin: string;
  keyLocation: string | null;
} {
  const url = new URL(siteConfig.url);
  const origin = url.origin;
  const host = url.host;
  const rawKey = process.env.INDEXNOW_KEY?.trim() || '';
  const valid = KEY_PATTERN.test(rawKey);
  return {
    configured: valid,
    key: valid ? rawKey : null,
    host,
    origin,
    keyLocation: valid ? `${origin}/${rawKey}.txt` : null,
  };
}

export function buildArticlePublicUrl(
  slug: string,
  categorySlug?: string | null
): string {
  const { origin } = getIndexNowConfig();
  const safeCat = (categorySlug || 'news').replace(/^\/+|\/+$/g, '') || 'news';
  const safeSlug = encodeURIComponent(slug.trim());
  return `${origin}/${safeCat}/${safeSlug}`;
}

function normalizeSiteUrls(rawUrls: string[], origin: string): string[] {
  const seen = new Set<string>();
  for (const raw of rawUrls) {
    if (!raw || typeof raw !== 'string') continue;
    try {
      const parsed = new URL(raw, origin);
      if (parsed.origin !== origin) continue;
      const clean = parsed.toString();
      if (!seen.has(clean)) seen.add(clean);
      if (seen.size >= MAX_URLS_PER_BATCH) break;
    } catch {
      // Skip malformed URLs
    }
  }
  return Array.from(seen);
}

/**
 * Submits one or more Khabar Cut URLs to IndexNow (Bing, Yandex, Naver, Seznam, Yep).
 * Note: Google does not participate in IndexNow; Google relies on sitemap.xml & news-sitemap.xml.
 */
export async function submitIndexNow(rawUrls: string[]): Promise<IndexNowResult> {
  const config = getIndexNowConfig();
  if (!config.configured || !config.key || !config.keyLocation) {
    return { ok: false, status: 0, submitted: 0, skippedReason: 'INDEXNOW_KEY not configured' };
  }

  const urlList = normalizeSiteUrls(rawUrls, config.origin);
  if (urlList.length === 0) {
    return { ok: false, status: 0, submitted: 0, skippedReason: 'No valid site URLs' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: config.host,
        key: config.key,
        keyLocation: config.keyLocation,
        urlList,
      }),
      signal: controller.signal,
    });

    const ok = res.status === 200 || res.status === 202;
    if (!ok) {
      console.warn('[IndexNow] Submission returned status:', res.status);
    }
    return { ok, status: res.status, submitted: ok ? urlList.length : 0 };
  } catch (err) {
    console.warn('[IndexNow] Submission error:', err instanceof Error ? err.message : 'unknown');
    return { ok: false, status: 0, submitted: 0, skippedReason: 'Network or timeout error' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Non-throwing helper designed to run inside Next.js `after()` when an article is
 * published, updated, or removed.
 */
export async function pingIndexNowForArticle(
  slug: string | null | undefined,
  categorySlug?: string | null,
  options: { includeFeeds?: boolean; extraUrls?: string[] } = {}
): Promise<IndexNowResult> {
  const { origin } = getIndexNowConfig();
  const urls: string[] = [];

  if (slug) {
    urls.push(buildArticlePublicUrl(slug, categorySlug));
  }
  if (options.includeFeeds) {
    urls.push(`${origin}/`);
    if (categorySlug) {
      urls.push(`${origin}/${categorySlug.replace(/^\/+|\/+$/g, '')}`);
    }
  }
  if (Array.isArray(options.extraUrls)) {
    urls.push(...options.extraUrls);
  }

  return submitIndexNow(urls);
}
