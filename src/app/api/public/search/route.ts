import { NextResponse } from 'next/server';
import { getPublicClient } from '@/lib/supabase/server';
import { escapePostgrestFilter } from '@/utils/sanitize';
import { getCategoryLabel } from '@/lib/category-labels';

export const dynamic = 'force-dynamic';

interface SearchArticleRow {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  published_at?: string | null;
  view_count?: number | null;
  reading_time?: number | null;
  category?: { name?: string | null; slug?: string | null } | Array<{ name?: string | null; slug?: string | null }> | null;
  author?: { full_name?: string | null } | Array<{ full_name?: string | null }> | null;
  featured_image?: { url?: string | null; alt_text?: string | null } | Array<{ url?: string | null; alt_text?: string | null }> | null;
}

const DEFAULT_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=720&q=80';

export async function GET(request: Request) {
  try {
    const supabase = getPublicClient();
    const { searchParams } = new URL(request.url);
    const rawQ = (searchParams.get('q') || '').trim().slice(0, 120);
    const categorySlug = (searchParams.get('category') || '').trim().toLowerCase();
    const range = (searchParams.get('range') || 'all').trim().toLowerCase();
    const sort = (searchParams.get('sort') || 'latest').trim().toLowerCase();
    const rawLimit = Number.parseInt(searchParams.get('limit') || '24', 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(40, Math.max(1, rawLimit)) : 24;

    let categoryId: string | null = null;
    if (categorySlug && categorySlug !== 'all') {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', categorySlug)
        .is('deleted_at', null)
        .maybeSingle();
      if (!cat?.id) {
        return NextResponse.json({ data: [], total: 0 });
      }
      categoryId = cat.id as string;
    }

    let query = supabase
      .from('articles')
      .select(
        `
        id, title, slug, excerpt, published_at, view_count, reading_time,
        category:categories!category_id (name, slug),
        author:users!author_id (full_name),
        featured_image:media!featured_image_id (url, alt_text)
        `,
        { count: 'exact' }
      )
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null);

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    if (range === 'today' || range === '7d' || range === '30d') {
      const days = range === 'today' ? 1 : range === '7d' ? 7 : 30;
      const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
      query = query.gte('published_at', cutoff);
    }

    if (rawQ) {
      const safe = escapePostgrestFilter(rawQ);
      if (safe) {
        query = query.or(`title.ilike.%${safe}%,excerpt.ilike.%${safe}%,slug.ilike.%${safe}%`);
      }
    }

    if (sort === 'views') {
      query = query
        .order('view_count', { ascending: false })
        .order('published_at', { ascending: false });
    } else {
      query = query.order('published_at', { ascending: false });
    }

    const { data, count, error } = await query.limit(limit);
    if (error) {
      return NextResponse.json({ data: [], total: 0 }, { status: 200 });
    }

    const normalized = ((data || []) as SearchArticleRow[])
      .filter((row) => Boolean(row.slug) && !row.slug.includes(' '))
      .map((row) => {
        const cat = Array.isArray(row.category) ? row.category[0] : row.category;
        const author = Array.isArray(row.author) ? row.author[0] : row.author;
        const img = Array.isArray(row.featured_image) ? row.featured_image[0] : row.featured_image;
        const cSlug = cat?.slug || 'national';
        return {
          id: row.id,
          title: row.title,
          slug: row.slug,
          excerpt: row.excerpt ?? null,
          publishedAt: row.published_at ?? null,
          views: Number(row.view_count ?? 0),
          readingTime: row.reading_time ?? null,
          categorySlug: cSlug,
          categoryName: getCategoryLabel(cSlug, cat?.name),
          authorName: author?.full_name || 'Khabar Cut Desk',
          imageUrl: img?.url || DEFAULT_IMG,
          imageAlt: img?.alt_text || row.title,
        };
      });

    return NextResponse.json(
      { data: normalized, total: count ?? normalized.length },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
        },
      }
    );
  } catch {
    return NextResponse.json({ data: [], total: 0 }, { status: 200 });
  }
}
