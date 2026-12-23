import type { MetadataRoute } from 'next';
import { createAdminClient } from '@/lib/supabase/admin';
import { siteConfig } from '@/config/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createAdminClient();
  const baseUrl = siteConfig.url.replace(/\/+$/, '');

  const [articlesRes, categoriesRes, statesRes, districtsRes, authorsRes, storiesRes, liveBlogsRes] =
    await Promise.all([
      supabase
        .from('articles')
        .select('slug, published_at, updated_at, category:categories!category_id(slug)')
        .eq('status', 'PUBLISHED')
        .eq('visibility', 'PUBLIC')
        .is('deleted_at', null)
        .order('published_at', { ascending: false })
        .limit(5000),
      supabase
        .from('categories')
        .select('slug, updated_at')
        .eq('is_active', true)
        .is('deleted_at', null),
      supabase
        .from('states')
        .select('slug, updated_at')
        .eq('is_active', true)
        .is('deleted_at', null),
      supabase
        .from('districts')
        .select('slug, updated_at, state:states!state_id(slug)')
        .eq('is_active', true)
        .is('deleted_at', null)
        .limit(1000),
      supabase
        .from('authors')
        .select('slug, updated_at')
        .is('deleted_at', null)
        .limit(200),
      supabase
        .from('web_stories')
        .select('slug, updated_at, published_at')
        .eq('status', 'PUBLISHED')
        .is('deleted_at', null)
        .order('published_at', { ascending: false })
        .limit(500),
      supabase
        .from('live_blogs')
        .select('slug, updated_at, started_at')
        .in('status', ['ACTIVE', 'ENDED'])
        .is('deleted_at', null)
        .order('updated_at', { ascending: false })
        .limit(200),
    ]);

  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: 'hourly', priority: 1.0 },
    { url: `${baseUrl}/trending`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${baseUrl}/live-blogs`, lastModified: now, changeFrequency: 'hourly', priority: 0.8 },
    { url: `${baseUrl}/states`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/reels`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${baseUrl}/epaper`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/web-stories`, lastModified: now, changeFrequency: 'hourly', priority: 0.8 },
    { url: `${baseUrl}/authors`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/contact`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/advertise`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/editorial-policy`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/correction-policy`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/grievance`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/disclaimer`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/cookie-policy`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
  ];

  const categoryPages: MetadataRoute.Sitemap = (categoriesRes.data ?? [])
    .filter((c) => c.slug && !/\s/.test(c.slug))
    .map((c) => ({
      url: `${baseUrl}/${encodeURIComponent(c.slug)}`,
      lastModified: c.updated_at ? new Date(c.updated_at) : now,
      changeFrequency: 'hourly',
      priority: 0.8,
    }));

  const statePages: MetadataRoute.Sitemap = (statesRes.data ?? [])
    .filter((s) => s.slug && !/\s/.test(s.slug))
    .map((s) => ({
      url: `${baseUrl}/states/${encodeURIComponent(s.slug)}`,
      lastModified: s.updated_at ? new Date(s.updated_at) : now,
      changeFrequency: 'daily',
      priority: 0.8,
    }));

  const districtPages: MetadataRoute.Sitemap = (districtsRes.data ?? [])
    .filter((d) => {
      const st = Array.isArray(d.state) ? d.state[0] : d.state;
      return d.slug && !/\s/.test(d.slug) && st?.slug && !/\s/.test(st.slug);
    })
    .map((d) => {
      const st = Array.isArray(d.state) ? d.state[0] : d.state;
      return {
        url: `${baseUrl}/states/${encodeURIComponent(st!.slug)}/${encodeURIComponent(d.slug)}`,
        lastModified: d.updated_at ? new Date(d.updated_at) : now,
        changeFrequency: 'daily',
        priority: 0.6,
      };
    });

  const authorPages: MetadataRoute.Sitemap = (authorsRes.data ?? [])
    .filter((a) => a.slug && !/\s/.test(String(a.slug)))
    .map((a) => ({
      url: `${baseUrl}/authors/${encodeURIComponent(a.slug)}`,
      lastModified: a.updated_at ? new Date(a.updated_at) : now,
      changeFrequency: 'weekly',
      priority: 0.6,
    }));

  const webStoryPages: MetadataRoute.Sitemap = (storiesRes.data ?? [])
    .filter((s) => s.slug && !/\s/.test(String(s.slug)))
    .map((s) => ({
      url: `${baseUrl}/web-stories/${encodeURIComponent(s.slug)}`,
      lastModified: s.updated_at ? new Date(s.updated_at) : s.published_at ? new Date(s.published_at) : now,
      changeFrequency: 'daily',
      priority: 0.7,
    }));

  const liveBlogPages: MetadataRoute.Sitemap = (liveBlogsRes.data ?? [])
    .filter((b) => b.slug && !/\s/.test(String(b.slug)))
    .map((b) => ({
      url: `${baseUrl}/live-blogs/${encodeURIComponent(b.slug)}`,
      lastModified: b.updated_at ? new Date(b.updated_at) : b.started_at ? new Date(b.started_at) : now,
      changeFrequency: 'hourly',
      priority: 0.8,
    }));

  const articlePages: MetadataRoute.Sitemap = (articlesRes.data ?? [])
    .filter((a) => a.slug && !/\s/.test(String(a.slug)))
    .map((a) => {
      const cat = Array.isArray(a.category) ? a.category[0] : a.category;
      return {
        url: `${baseUrl}/${encodeURIComponent(cat?.slug || 'national')}/${encodeURIComponent(a.slug)}`,
        lastModified: a.updated_at ? new Date(a.updated_at) : new Date(a.published_at),
        changeFrequency: 'weekly',
        priority: 0.9,
      };
    });

  return [
    ...staticPages,
    ...categoryPages,
    ...statePages,
    ...districtPages,
    ...authorPages,
    ...webStoryPages,
    ...liveBlogPages,
    ...articlePages,
  ];
}
