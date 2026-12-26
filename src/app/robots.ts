import type { MetadataRoute } from 'next';

const siteUrl = 'https://khabarcut.in';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Keep only private/non-HTML routes disallowed so utility pages
        // (/search, /login, /register, /profile) can cleanly signal noindex.
        disallow: ['/admin/', '/api/', '/verify-press/'],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: ['/admin/', '/api/', '/verify-press/'],
      },
      {
        userAgent: 'Mediapartners-Google',
        allow: '/',
      },
    ],
    sitemap: [
      `${siteUrl}/sitemap.xml`,
      `${siteUrl}/news-sitemap.xml`,
    ],
    host: siteUrl,
  };
}
