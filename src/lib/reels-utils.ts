export function parseYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/')[2] || null;
      }
      if (parsed.pathname.startsWith('/embed/')) {
        return parsed.pathname.split('/')[2] || null;
      }
      return parsed.searchParams.get('v');
    }
    return null;
  } catch {
    return null;
  }
}

export function formatCompactCount(num: number | undefined | null): string {
  const n = Number(num || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export const REEL_CATEGORY_LABELS_HI: Record<string, string> = {
  politics: 'राजनीति',
  national: 'भारत',
  economy: 'अर्थव्यवस्था',
  science: 'विज्ञान',
  technology: 'टेक्नोलॉजी',
  defense: 'रक्षा',
  sports: 'खेल',
  jharkhand: 'झारखंड',
  legal: 'कानून',
  automobile: 'ऑटो',
  world: 'विश्व',
  transport: 'परिवहन',
  business: 'बिज़नेस',
  entertainment: 'मनोरंजन',
  education: 'शिक्षा',
  health: 'स्वास्थ्य',
  religion: 'धर्म',
};

export function getReelCategoryLabel(cat?: { name: string; slug: string } | null): string {
  if (!cat) return 'खबर कट';
  return REEL_CATEGORY_LABELS_HI[cat.slug.toLowerCase()] || cat.name;
}

export function formatDuration(seconds: number | undefined | null): string {
  const s = Math.max(0, Math.round(Number(seconds || 0)));
  if (!s) return '';
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function formatPlaybackTime(seconds: number | undefined | null): string {
  const s = Math.max(0, Math.floor(Number(seconds || 0)));
  if (!Number.isFinite(s)) return '0:00';
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function getReelArticleHref(
  article?: { slug: string; category?: { slug: string } | null } | null
): string | null {
  if (!article?.slug) return null;
  const catSlug = article.category?.slug || 'national';
  return `/${catSlug}/${article.slug}`;
}
