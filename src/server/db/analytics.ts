// ============================================================
// KHABAR CUT — Analytics Database Layer (Supabase JS Client)
// ============================================================

import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';

export interface CreateAnalyticsEventData {
  articleId?: string;
  pagePath: string;
  eventType: string;
  referrer?: string;
  userAgent?: string;
  ipHash?: string;
  country?: string;
  region?: string;
  deviceType?: string;
  sessionId?: string;
}

export interface DateRange {
  from: Date;
  to: Date;
}

export interface CreateAnalyticsEventResult {
  event: { id: string } | null;
  views?: number;
  deduped: boolean;
}

/**
 * Log a pageview/event with anti-duplicate guards and atomically update article view count
 */
export async function createAnalyticsEvent(
  data: CreateAnalyticsEventData
): Promise<CreateAnalyticsEventResult> {
  try {
    const supabase = createAdminClient();
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const dedupeKeyField = data.sessionId ? 'session_id' : data.ipHash ? 'ip_hash' : null;
    const dedupeKeyVal = data.sessionId || data.ipHash || null;

    // 1. Short-window duplicate pageview guard (StrictMode double mount / rapid double beacon)
    if (dedupeKeyField && dedupeKeyVal) {
      const tenSecAgo = new Date(nowMs - 10_000).toISOString();
      const { data: recentDup } = await supabase
        .from('analytics')
        .select('id')
        .eq('page_path', data.pagePath)
        .eq(dedupeKeyField, dedupeKeyVal)
        .is('deleted_at', null)
        .gte('created_at', tenSecAgo)
        .limit(1)
        .maybeSingle();

      if (recentDup?.id) {
        let currentViews: number | undefined;
        if (data.articleId) {
          const { data: artRow } = await supabase
            .from('articles')
            .select('view_count')
            .eq('id', data.articleId)
            .maybeSingle();
          if (typeof artRow?.view_count === 'number') currentViews = artRow.view_count;
        }
        return { event: { id: recentDup.id }, views: currentViews, deduped: true };
      }
    }

    // 2. Check 30-minute unique-read window BEFORE inserting new event row for article view_count
    let shouldIncrementArticle = Boolean(data.articleId);
    if (data.articleId && dedupeKeyField && dedupeKeyVal) {
      const thirtyMinAgo = new Date(nowMs - 30 * 60 * 1000).toISOString();
      const { data: recentRead } = await supabase
        .from('analytics')
        .select('id')
        .eq('article_id', data.articleId)
        .eq(dedupeKeyField, dedupeKeyVal)
        .is('deleted_at', null)
        .gte('created_at', thirtyMinAgo)
        .limit(1)
        .maybeSingle();

      if (recentRead?.id) {
        shouldIncrementArticle = false;
      }
    }

    const id = crypto.randomUUID();

    // 3. Insert into analytics table
    const { data: event, error: insertError } = await supabase
      .from('analytics')
      .insert({
        id,
        article_id: data.articleId || null,
        page_path: data.pagePath,
        event_type: data.eventType || 'pageview',
        referrer: data.referrer || null,
        user_agent: data.userAgent || null,
        ip_hash: data.ipHash || null,
        country: data.country || 'IN',
        region: data.region || null,
        device_type: data.deviceType || 'Mobile',
        session_id: data.sessionId || null,
        created_at: now,
        updated_at: now,
      })
      .select('id')
      .maybeSingle();

    if (insertError) {
      console.error('Analytics insert error:', insertError.message);
    }

    // 4. If viewing a specific active article (first time in 30m for this reader), atomically increment view_count
    let updatedViews: number | undefined;
    if (data.articleId) {
      const { data: artBefore } = await supabase
        .from('articles')
        .select('view_count, deleted_at, status')
        .eq('id', data.articleId)
        .maybeSingle();

      const isActivePublished = Boolean(
        artBefore && !artBefore.deleted_at && artBefore.status === 'PUBLISHED'
      );

      const beforeCount = Number(artBefore?.view_count ?? 0);
      if (isActivePublished && shouldIncrementArticle) {
        const { error: rpcError } = await supabase.rpc('increment_article_views', {
          p_article_id: data.articleId,
          p_session_id: data.sessionId || null,
        });

        const { data: afterRpc } = await supabase
          .from('articles')
          .select('view_count')
          .eq('id', data.articleId)
          .is('deleted_at', null)
          .maybeSingle();

        const afterCount = Number(afterRpc?.view_count ?? beforeCount);
        if (rpcError || afterCount <= beforeCount) {
          if (rpcError) {
            console.error('increment_article_views RPC error, applying fallback:', rpcError.message);
          }
          await supabase
            .from('articles')
            .update({ view_count: beforeCount + 1 })
            .eq('id', data.articleId)
            .eq('view_count', beforeCount)
            .is('deleted_at', null);
        }
      }

      const { data: artRow } = await supabase
        .from('articles')
        .select('view_count')
        .eq('id', data.articleId)
        .is('deleted_at', null)
        .maybeSingle();
      if (typeof artRow?.view_count === 'number') {
        updatedViews = artRow.view_count;
      }
    }

    return {
      event,
      views: updatedViews,
      deduped: Boolean(data.articleId && !shouldIncrementArticle),
    };
  } catch (err: unknown) {
    console.error('createAnalyticsEvent exception:', err instanceof Error ? err.message : 'Unknown error');
    return { event: null, deduped: false };
  }
}

/**
 * Get article-specific analytics
 */
export async function getArticleAnalytics(
  articleId: string,
  dateRange?: DateRange,
) {
  try {
    const supabase = createAdminClient();
    let query = supabase
      .from('analytics')
      .select('id, ip_hash')
      .eq('article_id', articleId)
      .is('deleted_at', null);

    if (dateRange?.from) {
      query = query.gte('created_at', dateRange.from.toISOString());
    }
    if (dateRange?.to) {
      query = query.lte('created_at', dateRange.to.toISOString());
    }

    const { data } = await query;
    const events = data || [];
    const uniqueIps = new Set(events.map((e) => e.ip_hash).filter(Boolean));

    // Also get article's stored view_count
    const { data: article } = await supabase
      .from('articles')
      .select('view_count')
      .eq('id', articleId)
      .maybeSingle();

    const storedViews = article?.view_count || 0;

    return {
      totalViews: events.length,
      storedViews,
      uniqueVisitors: uniqueIps.size,
    };
  } catch {
    return { totalViews: 0, storedViews: 0, uniqueVisitors: 0 };
  }
}

/**
 * Get aggregate site summary for the admin analytics dashboard (zero simulated numbers)
 */
export async function getSiteSummary(dateRange?: DateRange) {
  try {
    const supabase = createAdminClient();
    let query = supabase
      .from('analytics')
      .select('id, ip_hash, device_type, country, created_at')
      .is('deleted_at', null);

    if (dateRange?.from) {
      query = query.gte('created_at', dateRange.from.toISOString());
    }
    if (dateRange?.to) {
      query = query.lte('created_at', dateRange.to.toISOString());
    }

    const [eventsRes, articlesViewsRes] = await Promise.all([
      query,
      supabase.from('articles').select('view_count').eq('status', 'PUBLISHED').is('deleted_at', null),
    ]);

    const events = eventsRes.data || [];
    const articlesViews = articlesViewsRes.data || [];
    const articleViewsSum = articlesViews.reduce((sum, a) => sum + (a.view_count || 0), 0);

    // Real tracked pageview count in selected window (no double-counting with cumulative article views)
    const totalViews = events.length;
    const uniqueIpSet = new Set(events.map((e) => e.ip_hash).filter(Boolean));
    const uniqueVisitors = uniqueIpSet.size;

    // Real device breakdown only
    const deviceMap: Record<string, number> = {};
    for (const ev of events) {
      if (!ev.device_type) continue;
      const dev =
        ev.device_type.charAt(0).toUpperCase() + ev.device_type.slice(1).toLowerCase();
      deviceMap[dev] = (deviceMap[dev] || 0) + 1;
    }
    const deviceBreakdown = Object.entries(deviceMap)
      .map(([deviceType, count]) => ({ deviceType, count }))
      .sort((a, b) => b.count - a.count);

    // Real location breakdown only
    const countryMap: Record<string, number> = {};
    for (const ev of events) {
      const c = ev.country || 'Unknown';
      countryMap[c] = (countryMap[c] || 0) + 1;
    }
    const locationBreakdown = Object.entries(countryMap)
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const activeRecent = events.filter((e) => e.created_at >= thirtyMinAgo);
    const activeNow = new Set(activeRecent.map((e) => e.ip_hash).filter(Boolean)).size;

    return {
      totalViews,
      articleViewsTotal: articleViewsSum,
      uniqueVisitors,
      activeNow,
      deviceBreakdown,
      locationBreakdown,
    };
  } catch (err: unknown) {
    console.error('getSiteSummary error:', err instanceof Error ? err.message : 'Unknown error');
    return {
      totalViews: 0,
      articleViewsTotal: 0,
      uniqueVisitors: 0,
      activeNow: 0,
      deviceBreakdown: [],
      locationBreakdown: [],
    };
  }
}

/**
 * Top articles by real views
 */
export async function getTopArticles(limit: number, dateRange?: DateRange) {
  void dateRange;
  try {
    const supabase = createAdminClient();
    const { data: articles, error } = await supabase
      .from('articles')
      .select('id, title, slug, view_count')
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('view_count', { ascending: false })
      .limit(limit);

    if (error || !articles) return [];

    return articles.map((a) => ({
      articleId: a.id,
      title: a.title,
      slug: a.slug,
      views: a.view_count || 0,
      totalViewCount: a.view_count || 0,
    }));
  } catch {
    return [];
  }
}

/**
 * Daily views breakdown for charts
 */
export async function getDailyStats(dateRange: DateRange) {
  try {
    const supabase = createAdminClient();
    const { data: events } = await supabase
      .from('analytics')
      .select('created_at, ip_hash')
      .is('deleted_at', null)
      .gte('created_at', dateRange.from.toISOString())
      .lte('created_at', dateRange.to.toISOString())
      .order('created_at', { ascending: true });

    const dailyMap = new Map<string, { views: number; uniqueIps: Set<string> }>();

    // Initialize all days in the date range so chart displays smoothly
    const cur = new Date(dateRange.from);
    while (cur <= dateRange.to) {
      const key = cur.toISOString().split('T')[0];
      dailyMap.set(key, { views: 0, uniqueIps: new Set() });
      cur.setDate(cur.getDate() + 1);
    }

    for (const ev of events || []) {
      const dateKey = ev.created_at.split('T')[0];
      if (!dailyMap.has(dateKey)) {
        dailyMap.set(dateKey, { views: 0, uniqueIps: new Set() });
      }
      const day = dailyMap.get(dateKey)!;
      day.views++;
      if (ev.ip_hash) day.uniqueIps.add(ev.ip_hash);
    }

    return Array.from(dailyMap.entries()).map(([date, d]) => ({
      date,
      views: d.views,
      uniqueVisitors: d.uniqueIps.size,
    }));
  } catch {
    return [];
  }
}
