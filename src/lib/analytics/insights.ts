export type AnalyticsRangeKey = 'today' | '7d' | '30d' | '90d' | 'all';

export interface AnalyticsRangeOption {
  key: AnalyticsRangeKey;
  label: string;
  days: number | null;
}

export const ANALYTICS_RANGE_OPTIONS: AnalyticsRangeOption[] = [
  { key: 'today', label: 'आज', days: 1 },
  { key: '7d', label: '7 दिन', days: 7 },
  { key: '30d', label: '30 दिन', days: 30 },
  { key: '90d', label: '90 दिन', days: 90 },
  { key: 'all', label: 'कुल', days: null },
];

export interface AnalyticsSummary {
  pageviews: number;
  uniqueVisitors: number;
  sessions: number;
  activeNow: number;
  articleViewsTotal: number;
  totalArticles: number;
  publishedArticles: number;
  draftArticles: number;
  reviewArticles: number;
  approvedArticles: number;
  archivedArticles: number;
  scheduledArticles: number;
  avgViewsPerPublished: number;
  deltas: {
    pageviews: number | null;
    uniqueVisitors: number | null;
    sessions: number | null;
  };
  newsroom?: {
    reelsCount: number;
    videoViews: number;
    videoLikes: number;
    commentsCount: number;
    subscribersCount: number;
  };
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  views: number;
  uniqueVisitors: number;
}

export interface ShareItem {
  name: string;
  count: number;
  pct: number;
}

export interface LocationItem {
  country: string;
  region: string;
  label: string;
  count: number;
  pct: number;
}

export interface CategoryPerfItem {
  name: string;
  slug: string;
  articles: number;
  views: number;
  avgViews: number;
}

export interface AuthorPerfItem {
  id: string;
  name: string;
  articles: number;
  views: number;
}

export interface AnalyticsArticleRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  categoryName: string;
  categorySlug: string;
  authorName: string;
  views: number;
  publishedAt: string | null;
  createdAt: string;
}

export interface AnalyticsApiResponse {
  scope: 'personal' | 'full';
  range: AnalyticsRangeKey;
  generatedAt: string;
  summary: AnalyticsSummary;
  dailySeries: DailySeriesPoint[];
  devices: ShareItem[];
  browsers: ShareItem[];
  operatingSystems: ShareItem[];
  locations: LocationItem[];
  referrers: ShareItem[];
  topPages: ShareItem[];
  categories: CategoryPerfItem[];
  statusBreakdown: Array<{ status: string; label: string; count: number; color: string }>;
  topAuthors: AuthorPerfItem[];
  articles: AnalyticsArticleRow[];
}

const REGION_DISPLAY = new Intl.DisplayNames(['en'], { type: 'region' });

const INDIA_REGION_NAMES: Record<string, string> = {
  DL: 'Delhi',
  MH: 'Maharashtra',
  UP: 'Uttar Pradesh',
  UK: 'Uttarakhand',
  UL: 'Uttar Pradesh / Uttarakhand',
  JH: 'Jharkhand',
  BR: 'Bihar',
  HR: 'Haryana',
  RJ: 'Rajasthan',
  MP: 'Madhya Pradesh',
  CG: 'Chhattisgarh',
  CT: 'Chhattisgarh',
  WB: 'West Bengal',
  GJ: 'Gujarat',
  KA: 'Karnataka',
  TN: 'Tamil Nadu',
  TG: 'Telangana',
  AP: 'Andhra Pradesh',
  KL: 'Kerala',
  PB: 'Punjab',
  AS: 'Assam',
  OR: 'Odisha',
  OD: 'Odisha',
  JK: 'Jammu & Kashmir',
  HP: 'Himachal Pradesh',
};

export function parseCountryLabel(raw?: string | null): string {
  const code = (raw || '').trim();
  if (!code) return 'Unknown';
  if (/^[A-Z]{2}$/i.test(code)) {
    try {
      const name = REGION_DISPLAY.of(code.toUpperCase());
      if (name) return name;
    } catch {
      // fall through
    }
  }
  return code;
}

export function formatLocationLabel(country?: string | null, region?: string | null): string {
  const cCode = (country || '').trim().toUpperCase();
  const rCode = (region || '').trim().toUpperCase();
  const cName = parseCountryLabel(cCode);
  if (cCode === 'IN' && rCode && INDIA_REGION_NAMES[rCode]) {
    return `${INDIA_REGION_NAMES[rCode]}, India`;
  }
  if (rCode) return `${rCode}, ${cName}`;
  return cName;
}

export function classifyReferrer(raw?: string | null): string {
  const val = (raw || '').trim();
  if (!val) return 'Direct / App';
  try {
    const parsed = new URL(val);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host.includes('khabarcut.in') || host.includes('localhost')) return 'Internal (Khabar Cut)';
    if (host.includes('google.')) return 'Google Search';
    if (host.includes('bing.')) return 'Bing Search';
    if (host.includes('facebook.') || host.includes('fb.')) return 'Facebook';
    if (host.includes('instagram.')) return 'Instagram';
    if (host.includes('whatsapp.') || host === 'wa.me') return 'WhatsApp';
    if (host === 't.co' || host.includes('twitter.') || host === 'x.com') return 'X (Twitter)';
    if (host.includes('youtube.') || host === 'youtu.be') return 'YouTube';
    if (host.includes('t.me') || host.includes('telegram.')) return 'Telegram';
    if (host.includes('reddit.')) return 'Reddit';
    if (host.includes('linkedin.')) return 'LinkedIn';
    return host;
  } catch {
    return val.slice(0, 40) || 'Direct / App';
  }
}

export function parseBrowser(ua?: string | null): string {
  const s = (ua || '').toLowerCase();
  if (!s) return 'Unknown';
  if (s.includes('edg/')) return 'Edge';
  if (s.includes('opr/') || s.includes('opera')) return 'Opera';
  if (s.includes('samsungbrowser')) return 'Samsung Internet';
  if (s.includes('firefox/')) return 'Firefox';
  if (s.includes('chrome/') || s.includes('crios/')) return 'Chrome';
  if (s.includes('safari/')) return 'Safari';
  if (s.includes('bot') || s.includes('crawler') || s.includes('spider')) return 'Bots / Crawlers';
  return 'Other';
}

export function parseOS(ua?: string | null): string {
  const s = (ua || '').toLowerCase();
  if (!s) return 'Unknown';
  if (s.includes('android')) return 'Android';
  if (s.includes('iphone') || s.includes('ipad') || s.includes('ipod')) return 'iOS';
  if (s.includes('windows')) return 'Windows';
  if (s.includes('mac os x') || s.includes('macintosh')) return 'macOS';
  if (s.includes('linux')) return 'Linux';
  if (s.includes('bot') || s.includes('crawler') || s.includes('spider')) return 'Bots';
  return 'Other';
}

export function normalizeDevice(raw?: string | null): string {
  const v = (raw || '').trim().toLowerCase();
  if (!v) return 'Unknown';
  if (v.includes('mob')) return 'Mobile';
  if (v.includes('tab')) return 'Tablet';
  if (v.includes('desk')) return 'Desktop';
  return v.charAt(0).toUpperCase() + v.slice(1);
}

export function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  const pct = ((current - previous) / previous) * 100;
  return Math.round(pct * 10) / 10;
}

export function toPct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function csvCell(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAnalyticsCsv(data: AnalyticsApiResponse): string {
  const lines: string[] = [];
  lines.push(['Khabar Cut Analytics Report', data.scope === 'personal' ? 'Personal' : 'Full Newsroom', data.range].map(csvCell).join(','));
  lines.push(['Generated At', data.generatedAt].map(csvCell).join(','));
  lines.push('');
  lines.push(['Metric', 'Value'].map(csvCell).join(','));
  lines.push(['Tracked Pageviews', data.summary.pageviews].map(csvCell).join(','));
  lines.push(['Unique Visitors', data.summary.uniqueVisitors].map(csvCell).join(','));
  lines.push(['Sessions', data.summary.sessions].map(csvCell).join(','));
  lines.push(['Live Readers (30m)', data.summary.activeNow].map(csvCell).join(','));
  lines.push(['All-Time Article Views', data.summary.articleViewsTotal].map(csvCell).join(','));
  lines.push(['Published Articles', data.summary.publishedArticles].map(csvCell).join(','));
  lines.push(['Avg Views / Published Article', data.summary.avgViewsPerPublished].map(csvCell).join(','));
  lines.push('');
  lines.push(['Rank', 'Title', 'Category', 'Author', 'Status', 'Views', 'Published At'].map(csvCell).join(','));
  data.articles.forEach((art, idx) => {
    lines.push(
      [
        idx + 1,
        art.title,
        art.categoryName,
        art.authorName,
        art.status,
        art.views,
        art.publishedAt || art.createdAt,
      ]
        .map(csvCell)
        .join(',')
    );
  });
  return '\uFEFF' + lines.join('\r\n');
}
