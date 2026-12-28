/**
 * Shared bot / crawler / internal-utility filtering for 100% real analytics.
 * Used identically at BOTH write-time (/api/analytics/pageview) and read-time
 * (/api/admin/analytics, /api/admin/stats) so reported numbers stay strictly real.
 */

export const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|vercel|uptime|pingdom|curl\/|wget\/|python|go-http|node-fetch|axios\/|postman|insomnia|monitor|ahrefs|semrush|mj12|bingpreview|facebookexternalhit|twitterbot|whatsapp\/|linkedinbot|discordbot|telegrambot|applebot|googlebot|yandex|baiduspider|embedly|quora|pinterest|mediapartners|duckduckbot|bytespider|gptbot|claudebot|anthropic/i;

export const UTILITY_PATH_PREFIXES = [
  '/admin',
  '/api',
  '/login',
  '/signup',
  '/register',
  '/reset-password',
  '/forgot-password',
  '/verify-press',
  '/profile',
];

export function isBotUserAgent(ua?: string | null): boolean {
  if (!ua) return false;
  return BOT_UA_PATTERN.test(ua);
}

export function isUtilityPath(rawPath?: string | null): boolean {
  if (!rawPath) return true;
  const clean = rawPath.split('?')[0]?.trim().toLowerCase() || '/';
  return UTILITY_PATH_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(`${prefix}/`)
  );
}

export function getIstStartOfTodayIso(now = new Date()): string {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const istMidnight = Date.UTC(
    istNow.getUTCFullYear(),
    istNow.getUTCMonth(),
    istNow.getUTCDate(),
    0,
    0,
    0,
    0
  );
  return new Date(istMidnight - istOffsetMs).toISOString();
}
