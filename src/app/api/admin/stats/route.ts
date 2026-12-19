import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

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
    const viewsQ = supabase.from('articles').select('view_count').eq('status', 'PUBLISHED').is('deleted_at', null).limit(5000);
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
      viewsQ.eq('author_id', staffUser.id);
      topQ.eq('author_id', staffUser.id);
      recentQ.eq('author_id', staffUser.id);
    }

    const [
      { count: totalArticles },
      { count: publishedArticles },
      { count: draftArticles },
      { count: reviewArticles },
      { count: scheduledArticles },
      { count: todayArticles },
      { data: viewsData },
      { data: topArticles },
      { data: recentArticles },
      { count: reelsCount },
      { count: breakingActive },
      { count: pendingComments },
      { count: leadsCount },
      { count: usersCount },
      { data: staffUsers },
    ] = await Promise.all([
      artTotalQ,
      artPubQ,
      artDraftQ,
      artReviewQ,
      artSchedQ,
      artTodayQ,
      viewsQ,
      topQ,
      recentQ,
      supabase.from('videos').select('id', { count: 'exact', head: true }).is('deleted_at', null),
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
    ]);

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
