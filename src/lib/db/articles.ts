// ============================================================
// KHABAR CUT — Articles DB Layer
// Supabase JS Client — No Prisma
// ============================================================

import { getPublicClient } from '@/lib/supabase/server';
import type { ArticleListItem, ArticleWithRelations } from '@/types/supabase';

const ARTICLE_LIST_SELECT = `
  id, title, slug, excerpt,
  published_at, views:view_count, reading_time,
  is_breaking, is_featured, status,
  category:categories!category_id (name, slug),
  author:users!author_id (display_name:full_name),
  featured_image:media!featured_image_id (public_url:url, alt_text)
`;

const ARTICLE_FULL_SELECT = `
  *,
  category:categories!category_id (*),
  author:users!author_id (id, full_name, avatar_url),
  featured_image:media!featured_image_id (*),
  tags:article_tags (tag:tags (*))
`;

const CATEGORY_SLUG_ALIASES: Record<string, string> = {
  'tech': 'technology',
  'takneek': 'technology',
  'ai': 'technology',
  'gadgets': 'technology',
  'cyber': 'technology',
  'gaming': 'technology',
  'khel': 'sports',
  'rajniti': 'politics',
  'elections': 'politics',
  'vigyan': 'science',
  'vyapar': 'business',
  'startup': 'business',
  'arthavyavastha': 'economy',
  'market': 'economy',
  'fuel-price': 'economy',
  'raksha': 'defense',
  'defence': 'defense',
  'auto': 'automobile',
  'shiksha': 'education',
  'literature': 'education',
  'antarrashtriy': 'world',
  'international': 'world',
  'entertainment': 'world',
  'parivahan': 'transport',
  'paryavaran': 'environment',
  'weather': 'environment',
  'krishi': 'agriculture',
  'swasthya': 'health',
  'buniyadidhanca': 'infrastructure',
  'realestate': 'infrastructure',
  'states': 'national',
  'rajyasamachar': 'national',
  'trending': 'national',
  'archive': 'national',
  'information': 'national',
  'explained': 'national',
  'full-coverage': 'national',
  'foryou': 'national',
  'sarkariyojana': 'schemes',
  'paryatan': 'travel',
  'nyaypalika': 'legal',
  'crime': 'legal',
  'dharm': 'religion',
  'culture': 'religion',
  'suraksha': 'security',
};

// ── Get published articles (with optional category filter) ───
export async function getPublishedArticles(opts?: {
  limit?: number;
  offset?: number;
  categorySlug?: string;
  featured?: boolean;
  trending?: boolean;
  breaking?: boolean;
}): Promise<ArticleListItem[]> {
  const supabase = getPublicClient();
  const limit = opts?.limit ?? 10;
  const offset = opts?.offset ?? 0;

  let query = supabase
    .from('articles')
    .select(ARTICLE_LIST_SELECT)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .is('deleted_at', null)
    .range(offset, offset + limit - 1);

  if (opts?.categorySlug) {
    const normSlug = CATEGORY_SLUG_ALIASES[opts.categorySlug.toLowerCase()] || opts.categorySlug.toLowerCase();
    // Get category id first
    let { data: cat } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', normSlug)
      .eq('is_active', true)
      .maybeSingle();

    if (!cat) {
      const fallback = await supabase
        .from('categories')
        .select('id')
        .eq('slug', opts.categorySlug)
        .eq('is_active', true)
        .maybeSingle();
      cat = fallback.data;
    }

    if (cat) {
      query = query.eq('category_id', (cat as { id: string }).id);
    } else {
      return [];
    }
  }

  if (opts?.featured) query = query.eq('is_featured', true);
  if (opts?.breaking) query = query.eq('is_breaking', true);

  if (opts?.trending) {
    // There is no is_trending column, so we order by view_count to get trending
    query = query.order('view_count', { ascending: false }).order('published_at', { ascending: false });
  } else {
    query = query.order('published_at', { ascending: false });
  }

  const { data, error } = await query;
  if (error) {
    console.error('[DB] getPublishedArticles error:', error.message);
    return [];
  }
  return (data ?? []) as unknown as ArticleListItem[];
}

// ── Get single article by category slug + article slug ───────
export async function getArticleBySlug(
  categorySlug: string,
  articleSlug: string
): Promise<ArticleWithRelations | null> {
  const supabase = getPublicClient();

  let decodedSlug = articleSlug;
  try {
    decodedSlug = decodeURIComponent(articleSlug);
  } catch {}

  // 1. Try with decodedSlug
  const { data: initialData, error } = await supabase
    .from('articles')
    .select(ARTICLE_FULL_SELECT)
    .eq('slug', decodedSlug)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .is('deleted_at', null)
    .maybeSingle();
  let data = initialData;

  // 2. If not found, try with raw articleSlug
  if (!data && decodedSlug !== articleSlug) {
    const res = await supabase
      .from('articles')
      .select(ARTICLE_FULL_SELECT)
      .eq('slug', articleSlug)
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .maybeSingle();
    data = res.data;
  }

  // 3. Fallback: try by UUID in case slug is id
  if (!data) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decodedSlug);
    if (isUuid) {
      const res = await supabase
        .from('articles')
        .select(ARTICLE_FULL_SELECT)
        .eq('id', decodedSlug)
        .eq('status', 'PUBLISHED')
        .eq('visibility', 'PUBLIC')
        .is('deleted_at', null)
        .maybeSingle();
      data = res.data;
    }
  }

  if (error || !data) {
    return null;
  }

  // Normalize tags from join table
  const rawRow = data as Record<string, unknown>;
  const rawTags = Array.isArray(rawRow.tags) ? (rawRow.tags as Array<{ tag?: unknown }>) : [];
  const normalized = {
    ...rawRow,
    tags: rawTags.map((t) => t.tag),
  };

  return normalized as unknown as ArticleWithRelations;
}

// ── Get featured articles for homepage hero ───────────────────
export async function getFeaturedArticles(limit = 5): Promise<ArticleListItem[]> {
  return getPublishedArticles({ limit, featured: true });
}

// ── Get trending articles ─────────────────────────────────────
export async function getTrendingArticles(limit = 5): Promise<ArticleListItem[]> {
  return getPublishedArticles({ limit, trending: true });
}

// ── Get breaking news articles ────────────────────────────────
export async function getBreakingArticles(limit = 3): Promise<ArticleListItem[]> {
  return getPublishedArticles({ limit, breaking: true });
}

// ── Increment article views ───────────────────────────────────
export async function incrementArticleViews(
  articleId: string,
  sessionId?: string
): Promise<void> {
  const supabase = getPublicClient();
  await supabase.rpc('increment_article_views', {
    p_article_id: articleId,
    p_session_id: sessionId ?? null,
  });
}

// ── Get articles by state ─────────────────────────────────────
export async function getArticlesByState(
  stateId: string,
  limit = 10
): Promise<ArticleListItem[]> {
  const supabase = getPublicClient();

  const { data, error } = await supabase
    .from('articles')
    .select(ARTICLE_LIST_SELECT)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .eq('state_id', stateId)
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return data as unknown as ArticleListItem[];
}

// ── Search articles ───────────────────────────────────────────
export async function searchArticles(
  query: string,
  limit = 10
): Promise<ArticleListItem[]> {
  const supabase = getPublicClient();

  const { data, error } = await supabase
    .from('articles')
    .select(ARTICLE_LIST_SELECT)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .is('deleted_at', null)
    .textSearch('title', query, { type: 'websearch', config: 'simple' })
    .order('published_at', { ascending: false })
    .limit(limit);

  if (error) return [];
  return (data ?? []) as unknown as ArticleListItem[];
}

// ── Get articles by state slug ────────────────────────────────
export async function getArticlesByStateSlug(
  stateSlug: string,
  limit = 10
): Promise<ArticleListItem[]> {
  const supabase = getPublicClient();
  // Get state id first
  const { data: state } = await supabase
    .from('states')
    .select('id')
    .eq('slug', stateSlug)
    .maybeSingle();
  if (!state) return [];
  const { data, error } = await supabase
    .from('articles')
    .select(ARTICLE_LIST_SELECT)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .eq('state_id', (state as { id: string }).id)
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as unknown as ArticleListItem[];
}

// ── Get articles by district slug ─────────────────────────────
export async function getArticlesByDistrictSlug(
  districtSlug: string,
  limit = 10
): Promise<ArticleListItem[]> {
  const supabase = getPublicClient();
  const { data: district } = await supabase
    .from('districts')
    .select('id')
    .eq('slug', districtSlug)
    .maybeSingle();
  if (!district) return [];
  const { data, error } = await supabase
    .from('articles')
    .select(ARTICLE_LIST_SELECT)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .eq('district_id', (district as { id: string }).id)
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as unknown as ArticleListItem[];
}
