import { getPublicClient } from '@/lib/supabase/server';
import { siteConfig } from '@/config/site';

export const revalidate = 600;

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
  const supabase = getPublicClient();
  const baseUrl = siteConfig.url.replace(/\/+$/, '');

  const { data: articles } = await supabase
    .from('articles')
    .select(
      'title, slug, excerpt, published_at, updated_at, category:categories!category_id(name, slug), author:users!author_id(full_name), featured_image:media!featured_image_id(url)'
    )
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .limit(50);

  const validArticles = (articles ?? []).filter(
    (a) => a.slug && !/\s/.test(String(a.slug))
  );

  const itemsXml = validArticles
    .map((article) => {
      const cat = Array.isArray(article.category) ? article.category[0] : article.category;
      const author = Array.isArray(article.author) ? article.author[0] : article.author;
      const img = Array.isArray(article.featured_image)
        ? article.featured_image[0]
        : article.featured_image;
      const categorySlug = cat?.slug || 'national';
      const link = `${baseUrl}/${encodeURIComponent(categorySlug)}/${encodeURIComponent(article.slug)}`;
      const pubDate = article.published_at
        ? new Date(article.published_at).toUTCString()
        : new Date().toUTCString();
      const description = article.excerpt || article.title;
      const imgUrl = (img as { url?: string | null } | null)?.url || '';
      const mediaXml =
        imgUrl && /^https?:\/\//i.test(imgUrl)
          ? `\n      <media:content url="${escapeXml(imgUrl)}" medium="image" />\n      <media:thumbnail url="${escapeXml(imgUrl)}" />`
          : '';

      return `    <item>
      <title><![CDATA[${safeCdata(article.title)}]]></title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <category><![CDATA[${safeCdata(cat?.name || categorySlug)}]]></category>
      <author><![CDATA[${safeCdata(author?.full_name || 'Khabar Cut Newsroom')}]]></author>
      <description><![CDATA[${safeCdata(description)}]]></description>${mediaXml}
    </item>`;
    })
    .join('\n');

  const lastBuildDate = validArticles[0]?.published_at
    ? new Date(validArticles[0].published_at).toUTCString()
    : new Date().toUTCString();

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title><![CDATA[${safeCdata(siteConfig.name)} — ${safeCdata(siteConfig.tagline)}]]></title>
    <link>${escapeXml(baseUrl)}</link>
    <description><![CDATA[${safeCdata(siteConfig.description)}]]></description>
    <language>hi-IN</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(`${baseUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1200',
    },
  });
}
