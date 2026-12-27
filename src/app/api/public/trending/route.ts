import { NextResponse } from 'next/server';
import { getPublicClient } from '@/lib/supabase/server';
import { parseDbDate } from '@/lib/date';

export const dynamic = 'force-dynamic';

interface RawTrendingRow {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  published_at?: string | null;
  view_count?: number | null;
  reading_time?: number | null;
  is_breaking?: boolean | null;
  is_featured?: boolean | null;
  category?: { name?: string; slug?: string } | Array<{ name?: string; slug?: string }> | null;
  featured_image?:
    | { public_url?: string | null; url?: string | null; alt_text?: string | null }
    | Array<{ url?: string | null; alt_text?: string | null }>
    | null;
}

function normalizeRow(row: RawTrendingRow, nowMs: number) {
  const cat = Array.isArray(row.category) ? row.category[0] : row.category;
  const img = Array.isArray(row.featured_image) ? row.featured_image[0] : row.featured_image;
  const views = Math.max(0, Number(row.view_count ?? 0));
  const parsed = parseDbDate(row.published_at);
  const ageHours = parsed ? Math.max(1, (nowMs - parsed.getTime()) / 3_600_000) : 240;

  // Balanced proportional velocity: real reader views lead while fresh breaking stories gain a fair boost
  const freshnessFactor = ageHours <= 24 ? 1.35 : ageHours <= 72 ? 1.15 : 1.0;
  const breakingFactor = row.is_breaking ? 1.25 : 1.0;
  const recencyTieBreak = ageHours < 72 ? Math.max(0, Math.round((72 - ageHours) / 12)) : 0;
  const liveScore = Math.round(views * freshnessFactor * breakingFactor * 10) / 10 + recencyTieBreak;

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt || '',
    published_at: row.published_at || null,
    views,
    view_count: views,
    reading_time: row.reading_time || 3,
    is_breaking: Boolean(row.is_breaking),
    liveScore,
    category: cat ? { name: cat.name, slug: cat.slug } : { name: 'भारत', slug: 'national' },
    featured_image: img
      ? {
          public_url: img.url || (img as { public_url?: string | null }).public_url,
          alt_text: img.alt_text,
        }
      : null,
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = Math.min(30, Math.max(5, parseInt(searchParams.get('limit') || '12', 10) || 12));
    const supabase = getPublicClient();

    const { data, error } = await supabase
      .from('articles')
      .select(
        `
        id, title, slug, excerpt, published_at, view_count, reading_time,
        is_breaking, is_featured,
        category:categories!category_id (name, slug),
        featured_image:media!featured_image_id (url, alt_text)
        `
      )
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .order('view_count', { ascending: false })
      .order('published_at', { ascending: false })
      .limit(50);

    if (error) {
      return NextResponse.json({ trending: [], recommended: [], updatedAt: Date.now() }, { status: 200 });
    }

    const nowMs = Date.now();
    const valid = ((data || []) as RawTrendingRow[])
      .filter((r) => Boolean(r.slug) && !r.slug.includes(' ') && r.title?.trim().length > 3)
      .map((r) => normalizeRow(r, nowMs));

    const trending = [...valid]
      .sort((a, b) => b.liveScore - a.liveScore || b.views - a.views)
      .slice(0, limit);

    const seenCats = new Set<string>();
    const recommended: typeof valid = [];
    const byRecency = [...valid].sort((a, b) => {
      const da = parseDbDate(a.published_at)?.getTime() ?? 0;
      const db = parseDbDate(b.published_at)?.getTime() ?? 0;
      return db - da;
    });
    for (const item of byRecency) {
      const c = item.category?.slug || 'national';
      if (!seenCats.has(c)) {
        seenCats.add(c);
        recommended.push(item);
      }
      if (recommended.length >= 6) break;
    }

    return NextResponse.json(
      {
        trending,
        recommended,
        serverNow: nowMs,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
        },
      }
    );
  } catch {
    return NextResponse.json({ trending: [], recommended: [], serverNow: Date.now() }, { status: 200 });
  }
}
