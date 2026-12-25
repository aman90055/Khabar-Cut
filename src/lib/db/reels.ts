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

function normalizeReelRow(row: Record<string, unknown>): ReelRecord {
  const cat = row.category;
  const author = row.author;
  const article = row.article;
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    description: (row.description as string | null) ?? null,
    video_url: String(row.video_url),
    thumbnail_url: (row.thumbnail_url as string | null) ?? null,
    duration: (row.duration as number | null) ?? null,
    category_id: (row.category_id as string | null) ?? null,
    author_id: String(row.author_id),
    article_id: (row.article_id as string | null) ?? null,
    cta_label: (row.cta_label as string | null) ?? null,
    aspect_ratio: (row.aspect_ratio as string) || '9:16',
    media_type: (row.media_type as string) || 'MP4',
    sort_order: Number(row.sort_order ?? 0),
    status: row.status as ReelRecord['status'],
    view_count: Number(row.view_count ?? 0),
    likes_count: Number(row.likes_count ?? 0),
    shares_count: Number(row.shares_count ?? 0),
    is_featured: Boolean(row.is_featured),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    category: (Array.isArray(cat) ? cat[0] ?? null : cat ?? null) as ReelRecord['category'],
    author: (Array.isArray(author) ? author[0] ?? null : author ?? null) as ReelRecord['author'],
    article: (() => {
      const a = (Array.isArray(article) ? article[0] : article) as {
        id: string;
        title: string;
        slug: string;
        category?: { slug: string } | Array<{ slug: string }> | null;
      } | null | undefined;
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

export interface EditorialAuthorCard {
  id: string;
  display_name: string;
  slug: string;
  avatar_url: string | null;
  is_verified: boolean;
  role_name: string;
  role_slug: string;
  reel_count: number;
  follower_count: number;
}

export async function getEditorialTeamForReels(
  publishedReels: ReelRecord[] = []
): Promise<{
  team: EditorialAuthorCard[];
  commentCounts: Record<string, number>;
}> {
  try {
    const supabase = getPublicClient();
    const [{ data: authors }, { data: followRows }, { data: commentRows }] = await Promise.all([
      supabase
        .from('authors')
        .select('id, user_id, display_name, slug, avatar_url, is_verified, user:users!user_id(is_active, deleted_at, role:roles!role_id(name, slug, level))')
        .order('is_verified', { ascending: false })
        .limit(30),
      supabase
        .from('settings')
        .select('key, value')
        .eq('group', 'author_followers'),
      supabase
        .from('settings')
        .select('key, value')
        .eq('group', 'reel_comments'),
    ]);

    const followerMap = new Map<string, number>();
    for (const row of followRows ?? []) {
      const arr = (row.value as { followers?: unknown } | null)?.followers;
      followerMap.set(String(row.key), Array.isArray(arr) ? arr.length : 0);
    }

    const commentCounts: Record<string, number> = {};
    for (const row of commentRows ?? []) {
      const arr = (row.value as { items?: unknown } | null)?.items;
      commentCounts[String(row.key)] = Array.isArray(arr) ? arr.length : 0;
    }

    const reelCountByAuthor = new Map<string, number>();
    for (const r of publishedReels) {
      if (r.author_id) {
        reelCountByAuthor.set(r.author_id, (reelCountByAuthor.get(r.author_id) ?? 0) + 1);
      }
    }

    const team: EditorialAuthorCard[] = [];
    for (const raw of authors ?? []) {
      const row = raw as {
        id: string;
        display_name: string;
        slug: string;
        avatar_url?: string | null;
        is_verified?: boolean;
        user?: {
          is_active?: boolean;
          deleted_at?: string | null;
          role?: { name?: string; slug?: string; level?: number } | Array<{ name?: string; slug?: string; level?: number }> | null;
        } | Array<{
          is_active?: boolean;
          deleted_at?: string | null;
          role?: { name?: string; slug?: string; level?: number } | Array<{ name?: string; slug?: string; level?: number }> | null;
        }> | null;
      };
      const u = Array.isArray(row.user) ? row.user[0] : row.user;
      if (u?.deleted_at || u?.is_active === false) continue;
      const role = Array.isArray(u?.role) ? u?.role[0] : u?.role;
      const roleSlug = (role?.slug || '').toLowerCase();
      const roleLevel = role?.level ?? 100;
      // Show only Editorial Team / Staff (exclude plain readers)
      if (roleSlug === 'reader' || roleSlug === 'guest' || (roleSlug && roleLevel > 49)) {
        continue;
      }

      team.push({
        id: row.id,
        display_name: row.display_name,
        slug: row.slug,
        avatar_url: row.avatar_url ?? null,
        is_verified: Boolean(row.is_verified),
        role_name: role?.name || 'Editorial Team',
        role_slug: roleSlug || 'staff',
        reel_count: reelCountByAuthor.get(row.id) ?? 0,
        follower_count: followerMap.get(row.id) ?? 0,
      });
    }

    // Sort by reel_count desc, then follower_count desc
    team.sort((a, b) => b.reel_count - a.reel_count || b.follower_count - a.follower_count);
    return { team, commentCounts };
  } catch (err) {
    console.error('[reels] getEditorialTeamForReels error:', err);
    return { team: [], commentCounts: {} };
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
      const rawCat = (row as { category?: { id: string; name: string; slug: string } | Array<{ id: string; name: string; slug: string }> | null }).category;
      const cat = Array.isArray(rawCat) ? rawCat[0] : rawCat;
      if (cat?.id && cat?.slug && !map.has(cat.id)) {
        map.set(cat.id, { id: cat.id, name: cat.name, slug: cat.slug });
      }
    }
    return Array.from(map.values());
  } catch {
    return [];
  }
}
