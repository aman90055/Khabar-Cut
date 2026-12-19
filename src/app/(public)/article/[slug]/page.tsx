import { redirect } from 'next/navigation';
import { getPublicClient } from '@/lib/supabase/server';

interface ArticleRedirectProps {
  params: Promise<{ slug: string }>;
}

export default async function ArticleRedirectPage({ params }: ArticleRedirectProps) {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}

  const supabase = getPublicClient();

  let article: any = null;

  // 1. Try exact slug match
  const res1 = await supabase
    .from('articles')
    .select('id, slug, category:categories!category_id(slug)')
    .eq('slug', slug)
    .eq('status', 'PUBLISHED')
    .maybeSingle();
  article = res1.data;

  // 2. Try raw slug
  if (!article && slug !== rawSlug) {
    const res = await supabase
      .from('articles')
      .select('id, slug, category:categories!category_id(slug)')
      .eq('slug', rawSlug)
      .eq('status', 'PUBLISHED')
      .maybeSingle();
    article = res.data;
  }

  // 3. Try UUID match
  if (!article && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug)) {
    const res = await supabase
      .from('articles')
      .select('id, slug, category:categories!category_id(slug)')
      .eq('id', slug)
      .eq('status', 'PUBLISHED')
      .maybeSingle();
    article = res.data;
  }

  // 4. Try partial slug match
  if (!article && slug.length > 5) {
    const prefix = slug.slice(0, 30);
    const res = await supabase
      .from('articles')
      .select('id, slug, category:categories!category_id(slug)')
      .ilike('slug', `%${prefix}%`)
      .eq('status', 'PUBLISHED')
      .limit(1)
      .maybeSingle();
    article = res.data;
  }

  // 5. If slug is numeric (mock IDs like /article/1, /article/2), fetch recent article
  if (!article) {
    const num = parseInt(slug, 10);
    const offset = isNaN(num) ? 0 : Math.max(0, num - 1);
    const res = await supabase
      .from('articles')
      .select('id, slug, category:categories!category_id(slug)')
      .eq('status', 'PUBLISHED')
      .order('published_at', { ascending: false })
      .range(offset, offset)
      .maybeSingle();
    article = res.data;
  }

  if (article && article.slug) {
    const cat = (article.category as any)?.slug || 'national';
    redirect(`/${cat}/${encodeURIComponent(article.slug)}`);
  }

  // Fallback if completely unfound: redirect to home
  redirect('/');
}
