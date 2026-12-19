import { getPublicClient } from '@/lib/supabase/server';
import type { ReelRecord } from '@/features/videos/types';

const REEL_SELECT = `
  id, title, slug, description, video_url, thumbnail_url, duration,
  category_id, author_id, article_id, cta_label, aspect_ratio, media_type,
  sort_order, status, view_count, likes_count, shares_count, is_featured,
  created_at, updated_at,
  category:categories!category_id (id, name, slug),
  author:authors!author_id (id, display_name, slug, avatar_url, is_verified),
  article:articles!article_id (
    id, title, slug,
    category:categories!category_id (slug)
  )
`;

function normalizeReelRow(row: any): ReelRecord {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description ?? null,
    video_url: row.video_url,
    thumbnail_url: row.thumbnail_url ?? null,
    duration: row.duration ?? null,
    category_id: row.category_id ?? null,
    author_id: row.author_id,
    article_id: row.article_id ?? null,
    cta_label: row.cta_label ?? null,
    aspect_ratio: row.aspect_ratio || '9:16',
    media_type: row.media_type || 'MP4',
    sort_order: Number(row.sort_order ?? 0),
    status: row.status,
    view_count: Number(row.view_count ?? 0),
    likes_count: Number(row.likes_count ?? 0),
    shares_count: Number(row.shares_count ?? 0),
    is_featured: Boolean(row.is_featured),
    created_at: row.created_at,
    updated_at: row.updated_at,
    category: Array.isArray(row.category) ? row.category[0] ?? null : row.category ?? null,
    author: Array.isArray(row.author) ? row.author[0] ?? null : row.author ?? null,
    article: (() => {
      const a = Array.isArray(row.article) ? row.article[0] : row.article;
      if (!a) return null;
      return {
        id: a.id,
        title: a.title,
        slug: a.slug,
        category: Array.isArray(a.category) ? a.category[0] ?? null : a.category ?? null,
      };
    })(),
  };
}

export async function getPublishedReels(opts?: {
  limit?: number;
  offset?: number;
  categorySlug?: string;
  featuredOnly?: boolean;
}): Promise<ReelRecord[]> {
  try {
    const supabase = getPublicClient();
    const limit = opts?.limit ?? 24;
    const offset = opts?.offset ?? 0;

    let categoryIdFilter: string | null = null;
    if (opts?.categorySlug && opts.categorySlug !== 'all') {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', opts.categorySlug.toLowerCase())
        .maybeSingle();
      if (!cat) return [];
      categoryIdFilter = cat.id;
    }

    let query = supabase
      .from('videos')
      .select(REEL_SELECT)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null);

    if (categoryIdFilter) {
      query = query.eq('category_id', categoryIdFilter);
    }
    if (opts?.featuredOnly) {
      query = query.eq('is_featured', true);
    }

    const { data, error } = await query
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('[reels] getPublishedReels error:', error.message);
      return [];
    }

    return (data ?? []).map(normalizeReelRow);
  } catch (err) {
    console.error('[reels] getPublishedReels unexpected error:', err);
    return [];
  }
}

export async function getReelBySlugOrId(identifier: string): Promise<ReelRecord | null> {
  try {
    const supabase = getPublicClient();
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

    let query = supabase
      .from('videos')
      .select(REEL_SELECT)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null);

    query = isUuid ? query.eq('id', identifier) : query.eq('slug', identifier);

    const { data, error } = await query.maybeSingle();
    if (error || !data) return null;
    return normalizeReelRow(data);
  } catch {
    return null;
  }
}

export async function getActiveReelCategories(): Promise<Array<{ id: string; name: string; slug: string }>> {
  try {
    const supabase = getPublicClient();
    const { data: reels } = await supabase
      .from('videos')
      .select('category:categories!category_id(id, name, slug)')
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null);

    const map = new Map<string, { id: string; name: string; slug: string }>();
    for (const row of reels ?? []) {
      const cat = Array.isArray((row as any).category) ? (row as any).category[0] : (row as any).category;
      if (cat?.id && cat?.slug && !map.has(cat.id)) {
        map.set(cat.id, { id: cat.id, name: cat.name, slug: cat.slug });
      }
    }
    return Array.from(map.values());
  } catch {
    return [];
  }
}
