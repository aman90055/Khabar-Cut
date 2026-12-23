import { redirect } from 'next/navigation';
import { getPublicClient } from '@/lib/supabase/server';

interface ArticleRedirectProps {
  params: Promise<{ slug: string }>;
}

interface RedirectArticleRow {
  id: string;
  slug: string;
  category?: { slug?: string | null } | Array<{ slug?: string | null }> | null;
}

export default async function ArticleRedirectPage({ params }: ArticleRedirectProps) {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}

  const supabase = getPublicClient();

  let article: RedirectArticleRow | null = null;

  // 1. Try exact slug match (active, published, public only)
  const res1 = await supabase
    .from('articles')
    .select('id, slug, category:categories!category_id(slug)')
    .eq('slug', slug)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .is('deleted_at', null)
    .maybeSingle();
  article = res1.data as RedirectArticleRow | null;

  // 2. Try raw slug
  if (!article && slug !== rawSlug) {
    const res = await supabase
      .from('articles')
      .select('id, slug, category:categories!category_id(slug)')
      .eq('slug', rawSlug)
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .maybeSingle();
    article = res.data as RedirectArticleRow | null;
  }

  // 3. Try UUID match
  if (!article && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug)) {
    const res = await supabase
      .from('articles')
      .select('id, slug, category:categories!category_id(slug)')
      .eq('id', slug)
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .maybeSingle();
    article = res.data as RedirectArticleRow | null;
  }

  // 4. Try partial slug match
  if (!article && slug.length > 5) {
    const prefix = slug.slice(0, 30);
    const res = await supabase
      .from('articles')
      .select('id, slug, category:categories!category_id(slug)')
      .ilike('slug', `%${prefix}%`)
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .limit(1)
      .maybeSingle();
    article = res.data as RedirectArticleRow | null;
  }

  // 5. Numeric legacy fallback (active published only)
  if (!article && /^\d+$/.test(slug)) {
    const num = parseInt(slug, 10);
    const offset = Math.max(0, num - 1);
    const res = await supabase
      .from('articles')
      .select('id, slug, category:categories!category_id(slug)')
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .order('published_at', { ascending: false })
      .range(offset, offset)
      .maybeSingle();
    article = res.data as RedirectArticleRow | null;
  }

  if (article && article.slug) {
    const catObj = Array.isArray(article.category) ? article.category[0] : article.category;
    const cat = catObj?.slug || 'national';
    redirect(`/${cat}/${encodeURIComponent(article.slug)}`);
  }

  // Fallback if completely unfound: redirect to home
  redirect('/');
}
