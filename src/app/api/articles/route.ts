import { after, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getPublicClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { hasPermission } from '@/config/permissions';
import { escapePostgrestFilter, sanitizeHtml } from '@/utils/sanitize';
import {
  computeWordCount,
  resolveFeaturedImageId,
  revalidateArticleCaches,
  syncArticlePhotoCredit,
  syncArticleSeo,
  syncArticleTags,
} from '@/lib/db/article-mutations';
import { generateEnglishSeoSlug } from '@/lib/seo/ai-slug';
import {
  buildFallbackSeoSlug,
  containsNonAscii,
  isCleanEnglishSlug,
  sanitizeAsciiSlug,
} from '@/lib/seo/slug';
import { pingIndexNowForArticle } from '@/lib/seo/indexnow';

const ALLOWED_ARTICLE_STATUSES = new Set([
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'ARCHIVED',
  'REJECTED',
]);

function normalizeArticleStatus(raw?: string | null): string {
  const upper = (raw || 'DRAFT').toUpperCase();
  if (upper === 'REVIEW') return 'IN_REVIEW';
  return ALLOWED_ARTICLE_STATUSES.has(upper) ? upper : 'DRAFT';
}

export async function GET(request: Request) {
  try {
    let staffUser: Awaited<ReturnType<typeof requireStaff>> | null = null;
    try {
      staffUser = await requireStaff();
    } catch {
      staffUser = null;
    }
    const isStaff = Boolean(staffUser);

    const supabase = isStaff ? createAdminClient() : getPublicClient();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const rawPageSize = parseInt(searchParams.get('pageSize') ?? '20', 10);
    const pageSize = Math.min(100, Math.max(1, rawPageSize));
    const status = searchParams.get('status') ?? undefined;
    const search = searchParams.get('search') ?? undefined;
    const categoryFilter = searchParams.get('category_id') ?? undefined;
    const stateFilter = searchParams.get('state_id') ?? undefined;
    const sortParam = searchParams.get('sort') ?? 'latest';

    let query = supabase
      .from('articles')
      .select(
        `
        id, title, slug, excerpt, status,
        published_at, scheduled_at, created_at, view_count, views:view_count,
        is_featured, is_breaking, state_id, district_id,
        category:categories!category_id ( id, name, slug ),
        author:users!author_id ( id, full_name, display_name:full_name ),
        featured_image:media!featured_image_id ( id, url, alt_text )
        `,
        { count: 'exact' }
      )
      .is('deleted_at', null);

    if (sortParam === 'views') {
      query = query.order('view_count', { ascending: false }).order('created_at', { ascending: false });
    } else if (sortParam === 'scheduled') {
      query = query.order('scheduled_at', { ascending: true, nullsFirst: false }).order('created_at', { ascending: false });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    query = query.range((page - 1) * pageSize, page * pageSize - 1);

    if (!isStaff) {
      query = query.eq('status', 'PUBLISHED').eq('visibility', 'PUBLIC');
    } else {
      if (status && status !== 'ALL') {
        query = query.eq('status', normalizeArticleStatus(status));
      }
      // Reporters, contributors, and CEO see only their own authored articles inside CMS
      const roleSlug = staffUser?.role?.slug || '';
      if (
        staffUser &&
        ['reporter', 'district-reporter', 'contributor', 'ceo'].includes(roleSlug)
      ) {
        query = query.eq('author_id', staffUser.id);
      }
    }

    if (categoryFilter) {
      query = query.eq('category_id', categoryFilter);
    }
    if (stateFilter) {
      query = query.eq('state_id', stateFilter);
    }

    if (search) {
      const safeSearch = escapePostgrestFilter(search);
      if (safeSearch) {
        query = query.or(`title.ilike.%${safeSearch}%,excerpt.ilike.%${safeSearch}%`);
      }
    }

    const { data: articles, count, error } = await query;

    if (error) {
      console.error('[API] Articles fetch error:', error.message);
      return NextResponse.json({ data: [], meta: { total: 0, page, pageSize, totalPages: 0 } });
    }

    const total = count ?? 0;
    const totalPages = Math.ceil(total / pageSize);

    const formattedArticles = (articles ?? []).map((a: Record<string, unknown>) => {
      const authorObj = (Array.isArray(a.author) ? a.author[0] : a.author) as Record<string, unknown> | null;
      return {
        ...a,
        categories: a.category,
        view_count: a.view_count ?? a.views ?? 0,
        views: a.views ?? a.view_count ?? 0,
        author: authorObj
          ? {
              ...authorObj,
              full_name: authorObj.full_name || authorObj.display_name || 'Aman Vishwakarma',
              display_name: authorObj.display_name || authorObj.full_name || 'Aman Vishwakarma',
            }
          : { full_name: 'Aman Vishwakarma', display_name: 'Aman Vishwakarma' },
      };
    });

    return NextResponse.json({
      data: formattedArticles,
      meta: { total, page, pageSize, totalPages },
    });
  } catch (err) {
    console.error('[API] Articles route error:', err);
    return NextResponse.json({ data: [], meta: { total: 0, page: 1, pageSize: 20, totalPages: 0 } });
  }
}

export async function POST(request: Request) {
  try {
    const staffUser = await requireStaff();
    if (!hasPermission(staffUser.role.slug, 'articles', 'create')) {
      return NextResponse.json(
        { error: 'आपके पद को नया आर्टिकल बनाने की अनुमति नहीं है।' },
        { status: 403 }
      );
    }
    const supabase = createAdminClient();
    const body = await request.json();
    const {
      title,
      slug,
      short_description,
      excerpt,
      content,
      category_id,
      state_id,
      district_id,
      scheduled_at,
      status,
      is_featured,
      is_breaking,
      author_id,
      seo_title,
      seo_description,
      focus_keyword,
      featured_image_url,
      featured_image_media_id,
      featured_image_id,
      photo_credit,
      image_alt,
      tags,
    } = body;

    const cleanedTitle =
      typeof title === 'string'
        ? title
            .replace(/\s*read\s+more\s*(at\s*:?)?\s*$/i, '')
            .replace(/\s+/g, ' ')
            .trim()
        : '';

    if (!cleanedTitle) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    let parsedScheduledAt: string | null = null;
    if (scheduled_at && typeof scheduled_at === 'string' && scheduled_at.trim()) {
      const dt = new Date(scheduled_at);
      if (Number.isNaN(dt.getTime())) {
        return NextResponse.json({ error: 'Invalid scheduled_at date' }, { status: 400 });
      }
      parsedScheduledAt = dt.toISOString();
    }

    const rawIncomingSlug = typeof slug === 'string' ? slug.trim() : '';
    let articleSlug = '';
    if (rawIncomingSlug && !containsNonAscii(rawIncomingSlug)) {
      const sanitized = sanitizeAsciiSlug(rawIncomingSlug);
      if (isCleanEnglishSlug(sanitized)) {
        articleSlug = sanitized;
      }
    }
    if (!articleSlug) {
      const generated = await generateEnglishSeoSlug(cleanedTitle);
      articleSlug = generated.slug || buildFallbackSeoSlug(cleanedTitle) || `news-${Date.now().toString(36)}`;
    }
    const roleSlug = staffUser.role.slug;
    const isOwnOnlyRole = ['reporter', 'district-reporter', 'contributor', 'ceo'].includes(roleSlug);
    const cannotPublishRole = ['reporter', 'district-reporter', 'contributor'].includes(roleSlug);
    const requestedStatus = normalizeArticleStatus(status);
    const normalizedStatus =
      cannotPublishRole && ['PUBLISHED', 'APPROVED', 'ARCHIVED', 'REJECTED'].includes(requestedStatus)
        ? 'IN_REVIEW'
        : requestedStatus;
    const now = new Date().toISOString();
    const resolvedAuthorId = isOwnOnlyRole ? staffUser.id : (author_id || staffUser.id);
    const resolvedFeaturedId = await resolveFeaturedImageId(
      supabase,
      featured_image_media_id || featured_image_id,
      featured_image_url,
      staffUser.id,
      cleanedTitle
    );
    const wordCount = computeWordCount(content);
    const sanitizedContent = typeof content === 'string' ? sanitizeHtml(content) : (content || '');

    const { data: article, error } = await supabase
      .from('articles')
      .insert({
        id: crypto.randomUUID(),
        title: cleanedTitle,
        slug: `${articleSlug}-${crypto.randomUUID().slice(0, 5)}`,
        excerpt: excerpt || short_description || null,
        content: sanitizedContent,
        featured_image_id: resolvedFeaturedId,
        category_id: category_id || null,
        state_id: typeof state_id === 'string' && state_id.trim() ? state_id.trim() : null,
        district_id: typeof district_id === 'string' && district_id.trim() ? district_id.trim() : null,
        scheduled_at: parsedScheduledAt,
        author_id: resolvedAuthorId,
        status: normalizedStatus,
        is_featured: Boolean(is_featured),
        is_breaking: Boolean(is_breaking),
        published_at: normalizedStatus === 'PUBLISHED' ? now : null,
        visibility: 'PUBLIC',
        view_count: 0,
        word_count: wordCount,
        reading_time: Math.max(1, Math.ceil(wordCount / 200)),
        updated_at: now,
      })
      .select('*, category:categories!category_id(slug)')
      .single();

    if (error) {
      console.error('[API] Article create error:', error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (article) {
      await Promise.all([
        syncArticleTags(supabase, article.id, tags),
        syncArticleSeo(supabase, article.id, seo_title, seo_description, focus_keyword),
        syncArticlePhotoCredit(supabase, resolvedFeaturedId, photo_credit, image_alt),
      ]);
      const cat = Array.isArray(article.category) ? article.category[0] : article.category;
      const catSlug = (cat as { slug?: string } | null)?.slug;
      revalidateArticleCaches(article.slug, catSlug);
      if (article.status === 'PUBLISHED') {
        after(() => pingIndexNowForArticle(article.slug, catSlug, { includeFeeds: true }));
      }
    }

    return NextResponse.json({ data: article, success: true }, { status: 201 });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to create article');
  }
}
