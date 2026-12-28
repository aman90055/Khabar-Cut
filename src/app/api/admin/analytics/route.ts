import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import {
  type AnalyticsApiResponse,
  type AnalyticsRangeKey,
  classifyReferrer,
  computeDeltaPct,
  formatLocationLabel,
  normalizeDevice,
  parseBrowser,
  parseOS,
  toPct,
} from '@/lib/analytics/insights';
import { isBotUserAgent, isUtilityPath, getIstStartOfTodayIso } from '@/lib/analytics/bot-filter';

export const dynamic = 'force-dynamic';

const VALID_RANGES = new Set<AnalyticsRangeKey>(['today', '7d', '30d', '90d', 'all']);
const PERSONAL_ROLES = new Set(['ceo', 'reporter', 'district-reporter', 'contributor']);

function safeDecodePath(rawPath: string): string {
  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}

const STATUS_META: Record<string, { label: string; color: string }> = {
  PUBLISHED: { label: 'Published', color: '#16794F' },
  APPROVED: { label: 'Approved', color: '#4F46E5' },
  IN_REVIEW: { label: 'In Review', color: '#B4690E' },
  DRAFT: { label: 'Draft', color: '#64748B' },
  ARCHIVED: { label: 'Archived', color: '#71717A' },
  REJECTED: { label: 'Rejected', color: '#D71920' },
};

function getRangeBounds(range: AnalyticsRangeKey): {
  currentFrom: Date | null;
  prevFrom: Date | null;
  prevTo: Date | null;
  now: Date;
} {
  const now = new Date();
  if (range === 'all') {
    return { currentFrom: null, prevFrom: null, prevTo: null, now };
  }
  if (range === 'today') {
    const startOfToday = new Date(getIstStartOfTodayIso(now));
    const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
    return { currentFrom: startOfToday, prevFrom: startOfYesterday, prevTo: startOfToday, now };
  }
  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
  const ms = days * 24 * 60 * 60 * 1000;
  const currentFrom = new Date(now.getTime() - ms);
  const prevFrom = new Date(currentFrom.getTime() - ms);
  return { currentFrom, prevFrom, prevTo: currentFrom, now };
}

function toIstDateKey(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso.slice(0, 10);
  const ist = new Date(dt.getTime() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function formatDayLabel(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const m = Number(parts[1]) - 1;
  return `${parts[2]} ${months[m] || ''}`.trim();
}

function toSortedShares(map: Map<string, number>, total: number, limit = 8) {
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count, pct: toPct(count, total) }));
}

interface RawAnalyticsRow {
  article_id: string | null;
  page_path: string | null;
  referrer: string | null;
  user_agent: string | null;
  ip_hash: string | null;
  country: string | null;
  region: string | null;
  device_type: string | null;
  session_id: string | null;
  created_at: string;
}

interface RawArticleRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  view_count: number | null;
  published_at: string | null;
  scheduled_at: string | null;
  created_at: string;
  author_id: string | null;
  category: { name?: string; slug?: string } | Array<{ name?: string; slug?: string }> | null;
  author: { id?: string; full_name?: string } | Array<{ id?: string; full_name?: string }> | null;
}

export async function GET(request: Request) {
  try {
    const staffUser = await requireStaff();
    const { searchParams } = new URL(request.url);
    const rawRange = (searchParams.get('range') || '30d').toLowerCase() as AnalyticsRangeKey;
    const range: AnalyticsRangeKey = VALID_RANGES.has(rawRange) ? rawRange : '30d';

    const isPersonal = PERSONAL_ROLES.has(staffUser.role.slug);
    const supabase = createAdminClient();
    const { currentFrom, prevFrom, prevTo, now } = getRangeBounds(range);

    // 1. Load articles (strictly scoped to own authored articles for CEO/reporters)
    let articlesQ = supabase
      .from('articles')
      .select(
        'id, title, slug, status, view_count, published_at, scheduled_at, created_at, author_id, category:categories!category_id(name, slug), author:users!author_id(id, full_name)'
      )
      .is('deleted_at', null)
      .order('view_count', { ascending: false })
      .limit(1000);

    if (isPersonal) {
      articlesQ = articlesQ.eq('author_id', staffUser.id);
    }

    const { data: articleData, error: artError } = await articlesQ;
    if (artError) {
      return NextResponse.json({ error: artError.message }, { status: 500 });
    }
    const articles = (articleData || []) as unknown as RawArticleRow[];
    const ownIds = articles.map((a) => a.id);

    // 2. Load analytics events for current & previous window
    let currentEvents: RawAnalyticsRow[] = [];
    let prevEvents: Array<{ ip_hash: string | null; session_id: string | null }> = [];

    const skipEvents = isPersonal && ownIds.length === 0;
    if (!skipEvents) {
      const fetchPaged = async <T,>(
        buildQ: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
      ): Promise<T[]> => {
        const all: T[] = [];
        for (let offset = 0; offset < 50000; offset += 1000) {
          const { data, error } = await buildQ(offset, offset + 999);
          if (error || !Array.isArray(data) || data.length === 0) break;
          all.push(...data);
          if (data.length < 1000) break;
        }
        return all;
      };

      const curPromise = fetchPaged<RawAnalyticsRow>((from, to) => {
        let q = supabase
          .from('analytics')
          .select('article_id, page_path, referrer, user_agent, ip_hash, country, region, device_type, session_id, created_at')
          .is('deleted_at', null)
          .order('created_at', { ascending: true })
          .range(from, to);
        if (currentFrom) q = q.gte('created_at', currentFrom.toISOString());
        if (isPersonal) q = q.in('article_id', ownIds.slice(0, 200));
        return q;
      });

      const prevPromise =
        prevFrom && prevTo
          ? fetchPaged<{ ip_hash: string | null; session_id: string | null; user_agent: string | null; page_path: string | null }>((from, to) => {
              let pQ = supabase
                .from('analytics')
                .select('ip_hash, session_id, user_agent, page_path')
                .is('deleted_at', null)
                .gte('created_at', prevFrom.toISOString())
                .lt('created_at', prevTo.toISOString())
                .order('created_at', { ascending: true })
                .range(from, to);
              if (isPersonal) pQ = pQ.in('article_id', ownIds.slice(0, 200));
              return pQ;
            })
          : Promise.resolve([]);

      const [curRows, prevRows] = await Promise.all([curPromise, prevPromise]);
      const curRes = { data: curRows };
      const prevRes = { data: prevRows };
      currentEvents = ((curRes.data || []) as RawAnalyticsRow[]).filter(
        (ev) => !isBotUserAgent(ev.user_agent) && !isUtilityPath(ev.page_path)
      );
      prevEvents = (
        (prevRes.data || []) as Array<{ ip_hash: string | null; session_id: string | null; user_agent?: string | null; page_path?: string | null }>
      ).filter((ev) => !isBotUserAgent(ev.user_agent) && !isUtilityPath(ev.page_path));
    }

    // 3. Newsroom-wide engagement extras (ONLY for full scope)
    let newsroom: AnalyticsApiResponse['summary']['newsroom'] = undefined;
    if (!isPersonal) {
      const [videosRes, commentsRes, subsRes] = await Promise.all([
        supabase
          .from('videos')
          .select('view_count, likes_count')
          .eq('status', 'PUBLISHED')
          .is('deleted_at', null),
        supabase.from('comments').select('id', { count: 'exact', head: true }).is('deleted_at', null),
        supabase.from('subscribers').select('id', { count: 'exact', head: true }).is('deleted_at', null),
      ]);
      const vids = videosRes.data || [];
      newsroom = {
        reelsCount: vids.length,
        videoViews: vids.reduce((s, v) => s + (Number(v.view_count) || 0), 0),
        videoLikes: vids.reduce((s, v) => s + (Number(v.likes_count) || 0), 0),
        commentsCount: commentsRes.count ?? 0,
        subscribersCount: subsRes.count ?? 0,
      };
    }

    // 4. Aggregate article stats, status breakdown, category & author performance
    let publishedArticles = 0;
    let draftArticles = 0;
    let reviewArticles = 0;
    let approvedArticles = 0;
    let archivedArticles = 0;
    let scheduledArticles = 0;
    let articleViewsTotal = 0;

    const statusCountMap = new Map<string, number>();
    const categoryMap = new Map<string, { name: string; slug: string; articles: number; views: number }>();
    const authorMap = new Map<string, { id: string; name: string; articles: number; views: number }>();

    const formattedArticles = articles.map((a) => {
      const views = Number(a.view_count) || 0;
      articleViewsTotal += views;
      statusCountMap.set(a.status, (statusCountMap.get(a.status) || 0) + 1);
      if (a.status === 'PUBLISHED') publishedArticles += 1;
      else if (a.status === 'DRAFT') draftArticles += 1;
      else if (a.status === 'IN_REVIEW') reviewArticles += 1;
      else if (a.status === 'APPROVED') approvedArticles += 1;
      else if (a.status === 'ARCHIVED') archivedArticles += 1;
      if (a.scheduled_at && a.status !== 'PUBLISHED') scheduledArticles += 1;

      const catObj = Array.isArray(a.category) ? a.category[0] : a.category;
      const catSlug = catObj?.slug || 'uncategorized';
      const catName = catObj?.name || 'Uncategorized';
      const cEntry = categoryMap.get(catSlug) || { name: catName, slug: catSlug, articles: 0, views: 0 };
      cEntry.articles += 1;
      cEntry.views += views;
      categoryMap.set(catSlug, cEntry);

      const authObj = Array.isArray(a.author) ? a.author[0] : a.author;
      const authId = authObj?.id || a.author_id || 'unknown';
      const authName = authObj?.full_name || 'Khabar Cut Desk';
      if (!isPersonal) {
        const aEntry = authorMap.get(authId) || { id: authId, name: authName, articles: 0, views: 0 };
        aEntry.articles += 1;
        aEntry.views += views;
        authorMap.set(authId, aEntry);
      }

      return {
        id: a.id,
        title: a.title,
        slug: a.slug,
        status: a.status,
        categoryName: catName,
        categorySlug: catSlug,
        authorName: authName,
        views,
        publishedAt: a.published_at,
        createdAt: a.created_at,
      };
    });

    // 5. Aggregate event analytics
    const pageviews = currentEvents.length;
    const uniqueIpSet = new Set<string>();
    const sessionSet = new Set<string>();
    const activeIpSet = new Set<string>();
    const thirtyMinAgoMs = now.getTime() - 30 * 60 * 1000;

    const deviceMap = new Map<string, number>();
    const browserMap = new Map<string, number>();
    const osMap = new Map<string, number>();
    const referrerMap = new Map<string, number>();
    const locationMap = new Map<string, { country: string; region: string; label: string; count: number }>();
    const pagePathMap = new Map<string, number>();
    const dailyMap = new Map<string, { views: number; ips: Set<string> }>();

    // Seed continuous timeline for 7d/30d/90d
    if (range === '7d' || range === '30d' || range === '90d') {
      const days = range === '7d' ? 7 : range === '90d' ? 90 : 30;
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        const key = toIstDateKey(d.toISOString());
        if (!dailyMap.has(key)) dailyMap.set(key, { views: 0, ips: new Set() });
      }
    }

    for (const ev of currentEvents) {
      if (ev.ip_hash) uniqueIpSet.add(ev.ip_hash);
      if (ev.session_id) sessionSet.add(ev.session_id);
      if (ev.ip_hash) {
        const t = new Date(ev.created_at).getTime();
        if (!Number.isNaN(t) && t >= thirtyMinAgoMs) activeIpSet.add(ev.ip_hash);
      }

      const dev = normalizeDevice(ev.device_type);
      deviceMap.set(dev, (deviceMap.get(dev) || 0) + 1);

      const br = parseBrowser(ev.user_agent);
      browserMap.set(br, (browserMap.get(br) || 0) + 1);

      const os = parseOS(ev.user_agent);
      osMap.set(os, (osMap.get(os) || 0) + 1);

      const ref = classifyReferrer(ev.referrer);
      referrerMap.set(ref, (referrerMap.get(ref) || 0) + 1);

      const label = formatLocationLabel(ev.country, ev.region);
      const locKey = `${(ev.country || '').toUpperCase()}|${(ev.region || '').toUpperCase()}`;
      const existingLoc = locationMap.get(locKey) || {
        country: ev.country || 'Unknown',
        region: ev.region || '',
        label,
        count: 0,
      };
      existingLoc.count += 1;
      locationMap.set(locKey, existingLoc);

      if (!isPersonal && ev.page_path) {
        const cleanPath = safeDecodePath(ev.page_path.split('?')[0] || '/');
        if (!isUtilityPath(cleanPath)) {
          pagePathMap.set(cleanPath, (pagePathMap.get(cleanPath) || 0) + 1);
        }
      }

      const dayKey = toIstDateKey(ev.created_at);
      const dayEntry = dailyMap.get(dayKey) || { views: 0, ips: new Set<string>() };
      dayEntry.views += 1;
      if (ev.ip_hash) dayEntry.ips.add(ev.ip_hash);
      dailyMap.set(dayKey, dayEntry);
    }

    const prevPageviews = prevEvents.length;
    const prevUnique = new Set(prevEvents.map((e) => e.ip_hash).filter(Boolean)).size;
    const prevSessions = new Set(prevEvents.map((e) => e.session_id).filter(Boolean)).size;

    const dailySeries = Array.from(dailyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, d]) => ({
        date,
        label: formatDayLabel(date),
        views: d.views,
        uniqueVisitors: d.ips.size,
      }));

    const locations = Array.from(locationMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map((l) => ({ ...l, pct: toPct(l.count, pageviews) }));

    const categories = Array.from(categoryMap.values())
      .sort((a, b) => b.views - a.views)
      .slice(0, 10)
      .map((c) => ({
        ...c,
        avgViews: c.articles > 0 ? Math.round(c.views / c.articles) : 0,
      }));

    const topAuthors = isPersonal
      ? []
      : Array.from(authorMap.values())
          .sort((a, b) => b.views - a.views)
          .slice(0, 8);

    const statusBreakdown = Object.entries(STATUS_META)
      .map(([status, meta]) => ({
        status,
        label: meta.label,
        color: meta.color,
        count: statusCountMap.get(status) || 0,
      }))
      .filter((s) => s.count > 0);

    const payload: AnalyticsApiResponse = {
      scope: isPersonal ? 'personal' : 'full',
      range,
      generatedAt: now.toISOString(),
      summary: {
        pageviews,
        uniqueVisitors: uniqueIpSet.size,
        sessions: sessionSet.size,
        activeNow: activeIpSet.size,
        articleViewsTotal,
        totalArticles: articles.length,
        publishedArticles,
        draftArticles,
        reviewArticles,
        approvedArticles,
        archivedArticles,
        scheduledArticles,
        avgViewsPerPublished: publishedArticles > 0 ? Math.round(articleViewsTotal / publishedArticles) : 0,
        deltas: {
          pageviews: computeDeltaPct(pageviews, prevPageviews),
          uniqueVisitors: computeDeltaPct(uniqueIpSet.size, prevUnique),
          sessions: computeDeltaPct(sessionSet.size, prevSessions),
        },
        ...(newsroom ? { newsroom } : {}),
      },
      dailySeries,
      devices: toSortedShares(deviceMap, pageviews, 5),
      browsers: toSortedShares(browserMap, pageviews, 6),
      operatingSystems: toSortedShares(osMap, pageviews, 6),
      locations,
      referrers: toSortedShares(referrerMap, pageviews, 8),
      topPages: isPersonal ? [] : toSortedShares(pagePathMap, pageviews, 8),
      categories,
      statusBreakdown,
      topAuthors,
      articles: formattedArticles.slice(0, 100),
    };

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to load analytics');
  }
}
