import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getPublicClient } from '@/lib/supabase/server';
import { getTrendingArticles } from '@/lib/db/articles';
import { getCategoryLabel } from '@/lib/category-labels';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import SearchContent, { type SearchCategoryChip } from './SearchContent';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'खबरें खोजें — स्मार्ट आर्काइव सर्च',
  description:
    'खबर कट के सभी हिंदी व अंग्रेज़ी समाचार, राजनीति, झारखंड, बिहार, व्यापार, खेल और तकनीक की रिपोर्ट तुरंत खोजें।',
  alternates: { canonical: `${siteConfig.url}/search` },
  robots: { index: false, follow: true },
  openGraph: {
    title: 'खबरें खोजें | Khabar Cut',
    description: 'कैटेगरी, तारीख और लोकप्रियता के अनुसार ताज़ा खबरें खोजें।',
    url: `${siteConfig.url}/search`,
    type: 'website',
  },
};

function extractTrendingChips(titles: string[]): string[] {
  const stopWords = new Set([
    'और', 'का', 'की', 'के', 'में', 'से', 'पर', 'को', 'ने', 'है', 'हैं', 'था', 'थी', 'गया', 'हुआ', 'लिए',
    'भी', 'तो', 'कि', 'यह', 'वह', 'अब', 'तक', 'बाद', 'साथ', 'नहीं', 'क्या', 'क्यों', 'कैसे', 'बड़ा', 'बड़ी',
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'after', 'over', 'into', 'news', 'live',
  ]);

  const counts = new Map<string, number>();
  for (const title of titles) {
    const cleaned = title.replace(/[|,.:;!?()"'""''—–-]/g, ' ');
    const tokens = cleaned.split(/\s+/).filter((t) => t.length >= 3 && t.length <= 18);
    const seen = new Set<string>();
    for (const raw of tokens) {
      const key = raw.toLowerCase();
      if (stopWords.has(key) || /^\d+$/.test(key) || seen.has(key)) continue;
      seen.add(key);
      counts.set(raw, (counts.get(raw) || 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word]) => word);
}

export default async function SearchPage() {
  const supabase = getPublicClient();
  const [catRes, trending] = await Promise.all([
    supabase
      .from('categories')
      .select('slug, name')
      .is('deleted_at', null)
      .order('name', { ascending: true })
      .limit(20),
    getTrendingArticles(16).catch(() => []),
  ]);

  const categories: SearchCategoryChip[] = (Array.isArray(catRes.data) ? catRes.data : [])
    .filter((c: { slug?: string | null }) => Boolean(c.slug))
    .map((c: { slug: string; name?: string | null }) => ({
      slug: c.slug,
      label: getCategoryLabel(c.slug, c.name),
    }));

  const trendingKeywords = extractTrendingChips(trending.map((t) => t.title || ''));

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'खबरें खोजें', item: `${siteConfig.url}/search` },
    ],
  };

  return (
    <main className="min-h-[75vh] bg-[#F7F8FA] dark:bg-transparent">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <Suspense
        fallback={
          <div className="flex items-center justify-center min-h-[50vh] text-[#727B89]">
            <span className="text-sm font-semibold">सर्च पोर्टल लोड हो रहा है...</span>
          </div>
        }
      >
        <SearchContent categories={categories} trendingKeywords={trendingKeywords} />
      </Suspense>
    </main>
  );
}
