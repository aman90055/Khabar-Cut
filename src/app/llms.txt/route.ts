import { getPublicClient } from '@/lib/supabase/server';
import { siteConfig } from '@/config/site';

export const revalidate = 1800;

export async function GET() {
  const supabase = getPublicClient();
  const baseUrl = siteConfig.url.replace(/\/+$/, '');

  const [categoriesRes, articlesRes] = await Promise.all([
    supabase
      .from('categories')
      .select('name, slug')
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('sort_order', { ascending: true })
      .limit(20),
    supabase
      .from('articles')
      .select('title, slug, category:categories!category_id(slug)')
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .order('published_at', { ascending: false })
      .limit(15),
  ]);

  const categories = (categoriesRes.data ?? [])
    .filter((c) => c.slug && !/\s/.test(c.slug))
    .map((c) => `- [${c.name}](${baseUrl}/${c.slug})`)
    .join('\n');

  const latest = (articlesRes.data ?? [])
    .filter((a) => a.slug && !/\s/.test(String(a.slug)))
    .map((a) => {
      const cat = Array.isArray(a.category) ? a.category[0] : a.category;
      return `- [${a.title}](${baseUrl}/${cat?.slug || 'national'}/${a.slug})`;
    })
    .join('\n');

  const body = `# Khabar Cut (${siteConfig.tagline})

> ${siteConfig.description}

## Discovery Feeds
- [Main Sitemap](${baseUrl}/sitemap.xml)
- [Google News Sitemap](${baseUrl}/news-sitemap.xml)
- [RSS Feed](${baseUrl}/rss.xml)
- [Trending News](${baseUrl}/trending)
- [State & District Coverage](${baseUrl}/states)
- [E-Paper](${baseUrl}/epaper)

## Editorial Standards
- [About & Masthead](${baseUrl}/about)
- [Editorial Policy](${baseUrl}/editorial-policy)
- [Correction Policy](${baseUrl}/correction-policy)
- [Grievance Redressal](${baseUrl}/grievance)

## Active Sections
${categories || '- [National](' + baseUrl + '/national)'}

## Latest Published Reports
${latest || '- Check ' + baseUrl + ' for latest updates.'}
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
    },
  });
}
