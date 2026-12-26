import { NextRequest, NextResponse } from 'next/server';
import { getPublicClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(Math.max(Number(searchParams.get('limit') || 24), 1), 50);
    const page = Math.max(Number(searchParams.get('page') || 1), 1);
    const category = searchParams.get('category')?.trim().toLowerCase() || '';
    const featured = searchParams.get('featured') === 'true';

    const supabase = getPublicClient();
    let categoryId: string | null = null;

    if (category && category !== 'all') {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', category)
        .maybeSingle();

      if (!cat) {
        return NextResponse.json({
          data: [],
          pagination: { page, limit, total: 0, totalPages: 0 },
        });
      }
      categoryId = cat.id;
    }

    let query = supabase
      .from('videos')
      .select(
        `
        id, title, slug, description, video_url, thumbnail_url, duration,
        category_id, author_id, article_id, cta_label, aspect_ratio, media_type,
        sort_order, status, view_count, likes_count, shares_count, is_featured,
        created_at, updated_at,
        category:categories!category_id (id, name, slug),
        author:authors!author_id (id, display_name, slug, avatar_url, is_verified),
        article:articles!article_id (id, title, slug, category:categories!category_id (slug))
      `,
        { count: 'exact' }
      )
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null);

    if (categoryId) query = query.eq('category_id', categoryId);
    if (featured) query = query.eq('is_featured', true);

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, count, error } = await query
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const total = count || 0;
    return NextResponse.json(
      {
        data: data ?? [],
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
        },
      }
    );
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to load reels' }, { status: 500 });
  }
}
