import { createAdminClient } from '@/lib/supabase/admin';
import { siteConfig } from '@/config/site';

export const revalidate = 300; // 5 minutes

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeCdata(value: string): string {
  return String(value ?? '').replace(/\]\]>/g, ']]]]><![CDATA[>');
}

export async function GET() {
  const supabase = createAdminClient();
  const baseUrl = siteConfig.url.replace(/\/+$/, '');
  const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

  let { data: articles } = await supabase
    .from('articles')
    .select('id, title, slug, published_at, category:categories!category_id(name, slug)')
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .is('deleted_at', null)
    .gte('published_at', twoDaysAgo)
    .order('published_at', { ascending: false })
    .limit(1000);

  if (!articles || articles.length === 0) {
    const { data: latest } = await supabase
      .from('articles')
      .select('id, title, slug, published_at, category:categories!category_id(name, slug)')
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .order('published_at', { ascending: false })
      .limit(50);
    articles = latest;
  }

  let urls = (articles ?? [])
    .filter((a) => a.slug && !/\s/.test(String(a.slug)))
    .map((article) => {
      const cat = Array.isArray(article.category) ? article.category[0] : article.category;
      const categorySlug = cat?.slug || 'national';
      const articleUrl = `${baseUrl}/${encodeURIComponent(categorySlug)}/${encodeURIComponent(article.slug)}`;
      const pubDate = article.published_at
        ? new Date(article.published_at).toISOString()
        : new Date().toISOString();

      return `
  <url>
    <loc>${escapeXml(articleUrl)}</loc>
    <news:news>
      <news:publication>
        <news:name>Khabar Cut</news:name>
        <news:language>hi</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(pubDate)}</news:publication_date>
      <news:title><![CDATA[${safeCdata(article.title)}]]></news:title>
    </news:news>
    <lastmod>${escapeXml(pubDate)}</lastmod>
  </url>`;
    })
    .join('');

  if (!urls) {
    const nowIso = new Date().toISOString();
    urls = `
  <url>
    <loc>${escapeXml(baseUrl)}</loc>
    <news:news>
      <news:publication>
        <news:name>Khabar Cut</news:name>
        <news:language>hi</news:language>
      </news:publication>
      <news:publication_date>${nowIso}</news:publication_date>
      <news:title><![CDATA[Khabar Cut - Latest News]]></news:title>
    </news:news>
    <lastmod>${nowIso}</lastmod>
  </url>`;
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
