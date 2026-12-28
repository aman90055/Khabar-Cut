import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { isBotUserAgent, isUtilityPath, getIstStartOfTodayIso } from '@/lib/analytics/bot-filter';

export type DashboardScope =
  | 'executive'
  | 'ceo'
  | 'editorial'
  | 'reporter'
  | 'seo'
  | 'social'
  | 'moderator';

export function resolveDashboardScope(roleSlug: string): DashboardScope {
  switch (roleSlug) {
    case 'super-admin':
      return 'executive';
    case 'ceo':
      return 'ceo';
    case 'editor-in-chief':
    case 'managing-editor':
    case 'state-editor':
      return 'editorial';
    case 'seo-manager':
      return 'seo';
    case 'social-media-manager':
      return 'social';
    case 'moderator':
      return 'moderator';
    case 'district-reporter':
    case 'reporter':
    case 'contributor':
    default:
      return 'reporter';
  }
}

const PAGE_SIZE = 1000;
const MAX_PAGED_ROWS = 50000;

async function fetchPaged<T>(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  maxRows = MAX_PAGED_ROWS
): Promise<T[]> {
  const results: T[] = [];
  for (let offset = 0; offset < maxRows; offset += PAGE_SIZE) {
    const { data, error } = await buildQuery(offset, offset + PAGE_SIZE - 1);
    if (error || !data || data.length === 0) break;
    results.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return results;
}

export async function GET() {
  let staffUser;
  try {
    staffUser = await requireStaff();
  } catch (authError) {
    return handleApiAuthError(authError);
  }

  const supabase = createAdminClient();
  const roleSlug = staffUser.role.slug;
  const scope = resolveDashboardScope(roleSlug);

  const viewer = {
    id: staffUser.id,
    fullName: staffUser.fullName,
    roleSlug,
    roleName: staffUser.role.name,
    roleLevel: staffUser.role.level,
    scope,
  };

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = today.toISOString();

    // Helper: strictly scope reporter/contributor/ceo article & view metrics to their OWN authored stories
    const isPersonalScope = scope === 'reporter' || scope === 'ceo';

    if (scope === 'moderator') {
      const [{ count: pendingComments }, { count: totalComments }, { count: publishedArticles }, { data: recentArticles }] =
        await Promise.all([
          supabase.from('comments').select('id', { count: 'exact', head: true }).eq('status', 'PENDING').is('deleted_at', null),
          supabase.from('comments').select('id', { count: 'exact', head: true }).is('deleted_at', null),
          supabase.from('articles').select('id', { count: 'exact', head: true }).eq('status', 'PUBLISHED').is('deleted_at', null),
          supabase
            .from('articles')
            .select('id, title, slug, status, published_at, created_at, views:view_count, category:categories!category_id(name, slug), author:users!author_id(display_name:full_name)')
            .eq('status', 'PUBLISHED')
            .is('deleted_at', null)
            .order('published_at', { ascending: false })
            .limit(6),
        ]);

      return NextResponse.json(
        {
          viewer,
          stats: {
            pendingComments: pendingComments ?? 0,
            totalComments: totalComments ?? 0,
            publishedArticles: publishedArticles ?? 0,
          },
          recentArticles: recentArticles ?? [],
          topArticles: [],
          topAuthors: [],
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    if (scope === 'social') {
      const [{ count: reelsCount }, { count: webStoriesCount }, { count: liveBlogsCount }, { data: topArticles }, { data: recentArticles }] =
        await Promise.all([
          supabase.from('videos').select('id', { count: 'exact', head: true }).is('deleted_at', null),
          supabase.from('web_stories').select('id', { count: 'exact', head: true }).is('deleted_at', null),
          supabase.from('live_blogs').select('id', { count: 'exact', head: true }),
          supabase
            .from('articles')
            .select('id, title, slug, views:view_count, category:categories!category_id(name, slug)')
            .eq('status', 'PUBLISHED')
            .is('deleted_at', null)
            .order('view_count', { ascending: false })
            .limit(6),
          supabase
            .from('articles')
            .select('id, title, slug, status, published_at, created_at, views:view_count, category:categories!category_id(name, slug), author:users!author_id(display_name:full_name)')
            .eq('status', 'PUBLISHED')
            .is('deleted_at', null)
            .order('published_at', { ascending: false })
            .limit(6),
        ]);

      return NextResponse.json(
        {
          viewer,
          stats: {
            reelsCount: reelsCount ?? 0,
            webStoriesCount: webStoriesCount ?? 0,
            liveBlogsCount: liveBlogsCount ?? 0,
          },
          topArticles: topArticles ?? [],
          recentArticles: recentArticles ?? [],
          topAuthors: [],
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    if (scope === 'seo') {
      const [
        { count: publishedArticles },
        { count: missingExcerptCount },
        { count: seoRowsCount },
        { data: topArticles },
        { data: recentArticles },
      ] = await Promise.all([
        supabase.from('articles').select('id', { count: 'exact', head: true }).eq('status', 'PUBLISHED').is('deleted_at', null),
        supabase.from('articles').select('id', { count: 'exact', head: true }).eq('status', 'PUBLISHED').is('deleted_at', null).or('excerpt.is.null,excerpt.eq.'),
        supabase.from('seo_metadata').select('id', { count: 'exact', head: true }).is('deleted_at', null),
        supabase
          .from('articles')
          .select('id, title, slug, views:view_count, category:categories!category_id(name, slug)')
          .eq('status', 'PUBLISHED')
          .is('deleted_at', null)
          .order('view_count', { ascending: false })
          .limit(6),
        supabase
          .from('articles')
          .select('id, title, slug, status, published_at, created_at, views:view_count, category:categories!category_id(name, slug), author:users!author_id(display_name:full_name)')
          .eq('status', 'PUBLISHED')
          .is('deleted_at', null)
          .order('created_at', { ascending: false })
          .limit(8),
      ]);

      return NextResponse.json(
        {
          viewer,
          stats: {
            publishedArticles: publishedArticles ?? 0,
            missingExcerptCount: missingExcerptCount ?? 0,
            seoRowsCount: seoRowsCount ?? 0,
          },
          topArticles: topArticles ?? [],
          recentArticles: recentArticles ?? [],
          topAuthors: [],
        },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    // Build article queries (personal for reporter/district-reporter/contributor, full for editorial/executive)
    const artTotalQ = supabase.from('articles').select('id', { count: 'exact', head: true }).is('deleted_at', null);
    const artPubQ = supabase.from('articles').select('id', { count: 'exact', head: true }).eq('status', 'PUBLISHED').is('deleted_at', null);
    const artDraftQ = supabase.from('articles').select('id', { count: 'exact', head: true }).eq('status', 'DRAFT').is('deleted_at', null);
    const artReviewQ = supabase.from('articles').select('id', { count: 'exact', head: true }).eq('status', 'IN_REVIEW').is('deleted_at', null);
    const artSchedQ = supabase.from('articles').select('id', { count: 'exact', head: true }).not('scheduled_at', 'is', null).neq('status', 'PUBLISHED').is('deleted_at', null);
    const artTodayQ = supabase.from('articles').select('id', { count: 'exact', head: true }).is('deleted_at', null).gte('created_at', todayIso);
    const viewsPromise = fetchPaged<{ view_count: number | null }>((from, to) => {
      const q = supabase
        .from('articles')
        .select('view_count')
        .eq('status', 'PUBLISHED')
        .is('deleted_at', null)
        .order('id', { ascending: true })
        .range(from, to);
      return isPersonalScope ? q.eq('author_id', staffUser.id) : q;
    });
    const topQ = supabase
      .from('articles')
      .select('id, title, slug, views:view_count, category:categories!category_id(name, slug)')
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('view_count', { ascending: false })
      .limit(5);
    const recentQ = supabase
      .from('articles')
      .select('id, title, slug, status, published_at, created_at, views:view_count, category:categories!category_id(name, slug), author:users!author_id(id, display_name:full_name)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(8);

    if (isPersonalScope) {
      artTotalQ.eq('author_id', staffUser.id);
      artPubQ.eq('author_id', staffUser.id);
      artDraftQ.eq('author_id', staffUser.id);
      artReviewQ.eq('author_id', staffUser.id);
      artSchedQ.eq('author_id', staffUser.id);
      artTodayQ.eq('author_id', staffUser.id);
      topQ.eq('author_id', staffUser.id);
      recentQ.eq('author_id', staffUser.id);
    }

    const istStartOfTodayIso = getIstStartOfTodayIso();

    const [
      { count: totalArticles },
      { count: publishedArticles },
      { count: draftArticles },
      { count: reviewArticles },
      { count: scheduledArticles },
      { count: todayArticles },
      viewsData,
      { data: topArticles },
      { data: recentArticles },
      { count: reelsCount },
      { count: breakingActive },
      { count: pendingComments },
      { count: leadsCount },
      { count: usersCount },
      { data: staffUsers },
      todayEventsRaw,
      { data: liveVideosRaw },
      { count: webStoriesCount },
      { count: subscribersCount },
      { count: pushSubscribersCount },
      { data: settingsStatsRaw },
    ] = await Promise.all([
      artTotalQ,
      artPubQ,
      artDraftQ,
      artReviewQ,
      artSchedQ,
      artTodayQ,
      viewsPromise,
      topQ,
      recentQ,
      supabase.from('videos').select('id', { count: 'exact', head: true }).eq('status', 'PUBLISHED').is('deleted_at', null),
      scope === 'executive' || scope === 'editorial'
        ? supabase.from('breaking_news').select('id', { count: 'exact', head: true }).eq('is_active', true)
        : Promise.resolve({ count: 0 }),
      scope === 'executive' || scope === 'editorial'
        ? supabase.from('comments').select('id', { count: 'exact', head: true }).eq('status', 'PENDING').is('deleted_at', null)
        : Promise.resolve({ count: 0 }),
      scope === 'executive' || scope === 'ceo'
        ? supabase.from('leads').select('id', { count: 'exact', head: true }).is('deleted_at', null)
        : Promise.resolve({ count: 0 }),
      scope === 'executive'
        ? supabase.from('users').select('id', { count: 'exact', head: true }).is('deleted_at', null)
        : Promise.resolve({ count: 0 }),
      scope === 'executive' || scope === 'editorial'
        ? supabase
            .from('users')
            .select('id, full_name, email, avatar_url, role:role_id(name, slug, level)')
            .is('deleted_at', null)
            .eq('is_active', true)
            .order('last_login_at', { ascending: false, nullsFirst: false })
            .limit(10)
        : Promise.resolve({ data: [] }),
      fetchPaged<{
        session_id?: string | null;
        ip_hash?: string | null;
        user_agent?: string | null;
        page_path?: string | null;
        created_at?: string | null;
      }>((from, to) =>
        supabase
          .from('analytics')
          .select('session_id, ip_hash, user_agent, page_path, created_at')
          .is('deleted_at', null)
          .gte('created_at', istStartOfTodayIso)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)
      ),
      supabase
        .from('videos')
        .select('view_count, likes_count, shares_count')
        .eq('status', 'PUBLISHED')
        .is('deleted_at', null),
      supabase
        .from('web_stories')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'PUBLISHED')
        .is('deleted_at', null),
      supabase.from('subscribers').select('id', { count: 'exact', head: true }).is('deleted_at', null),
      supabase.from('push_subscriptions').select('id', { count: 'exact', head: true }),
      supabase
        .from('settings')
        .select('group, value')
        .in('group', ['author_followers', 'reel_comments', 'game_plays']),
    ]);

    const realTodayEvents = ((todayEventsRaw || []) as Array<{
      session_id?: string | null;
      ip_hash?: string | null;
      user_agent?: string | null;
      page_path?: string | null;
      created_at?: string | null;
    }>).filter((ev) => !isBotUserAgent(ev.user_agent) && !isUtilityPath(ev.page_path));

    const todayVisits = realTodayEvents.length;
    const todayUniqueVisitors = new Set(
      realTodayEvents.map((e) => e.ip_hash || e.session_id).filter(Boolean)
    ).size;
    const thirtyMinAgoMs = Date.now() - 30 * 60 * 1000;
    const activeNow = new Set(
      realTodayEvents
        .filter((e) => e.created_at && new Date(e.created_at).getTime() >= thirtyMinAgoMs)
        .map((e) => e.ip_hash || e.session_id)
        .filter(Boolean)
    ).size;

    const liveVids = (liveVideosRaw || []) as Array<{
      view_count?: number | null;
      likes_count?: number | null;
      shares_count?: number | null;
    }>;
    const reelViews = liveVids.reduce((sum, v) => sum + Number(v.view_count || 0), 0);
    const reelLikes = liveVids.reduce((sum, v) => sum + Number(v.likes_count || 0), 0);
    const reelShares = liveVids.reduce((sum, v) => sum + Number(v.shares_count || 0), 0);

    let followersCount = 0;
    let reelCommentsCount = 0;
    let gamePlaysCount = 0;
    for (const row of (settingsStatsRaw || []) as Array<{ group: string; value: Record<string, unknown> | null }>) {
      if (row.group === 'author_followers') {
        const arr = row.value?.followers;
        if (Array.isArray(arr)) followersCount += arr.length;
      } else if (row.group === 'reel_comments') {
        const arr = row.value?.items;
        if (Array.isArray(arr)) reelCommentsCount += arr.length;
      } else if (row.group === 'game_plays') {
        gamePlaysCount += Number(row.value?.plays || 0);
      }
    }

    const totalViews = (viewsData || []).reduce(
      (sum: number, a: { view_count: number | null }) => sum + (a.view_count || 0),
      0
    );

    const topAuthors = (staffUsers || [])
      .map((u: Record<string, unknown>) => {
        const role = Array.isArray(u.role) ? u.role[0] : u.role;
        return {
          id: String(u.id),
          full_name: String(u.full_name || 'User'),
          email: String(u.email || ''),
          avatar_url: (u.avatar_url as string | null) || null,
          role: role
            ? {
                name: String((role as Record<string, unknown>).name || 'Reader'),
                slug: String((role as Record<string, unknown>).slug || 'reader'),
              }
            : null,
        };
      })
      .slice(0, 6);

    return NextResponse.json(
      {
        viewer,
        stats: {
          totalArticles: totalArticles ?? 0,
          publishedArticles: publishedArticles ?? 0,
          draftArticles: draftArticles ?? 0,
          reviewArticles: reviewArticles ?? 0,
          scheduledArticles: scheduledArticles ?? 0,
          breakingActive: breakingActive ?? 0,
          reelsCount: reelsCount ?? 0,
          ...(scope === 'executive' ? { leadsCount: leadsCount ?? 0, usersCount: usersCount ?? 0 } : {}),
          ...(scope === 'ceo' ? { leadsCount: leadsCount ?? 0 } : {}),
          ...(scope === 'executive' || scope === 'editorial'
            ? { pendingComments: pendingComments ?? 0 }
            : {}),
          totalViews,
          todayArticles: todayArticles ?? 0,
          todayVisits,
          todayUniqueVisitors,
          activeNow,
          reelViews,
          reelLikes,
          reelShares,
          reelCommentsCount,
          followersCount,
          webStoriesCount: webStoriesCount ?? 0,
          subscribersCount: subscribersCount ?? 0,
          pushSubscribersCount: pushSubscribersCount ?? 0,
          gamePlaysCount,
        },
        topArticles: topArticles ?? [],
        recentArticles: recentArticles ?? [],
        topAuthors,
      },
      {
        headers: {
          'Cache-Control': 'private, no-store',
        },
      }
    );
  } catch (err) {
    console.error('[Stats API]', err);
    return NextResponse.json({
      viewer,
      stats: {},
      topArticles: [],
      recentArticles: [],
      topAuthors: [],
    });
  }
}
