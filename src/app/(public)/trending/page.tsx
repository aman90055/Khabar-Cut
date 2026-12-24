import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Flame, Zap, ChevronRight } from 'lucide-react';
import { getTrendingArticles } from '@/lib/db/articles';
import { getCategoryLabel } from '@/lib/category-labels';
import { MarketWidget } from '@/components/widgets/market-widget';
import { SidebarAd } from '@/components/ads/google-ad';
import {
  TrendingBoardClient,
  type TrendingBoardItem,
} from '@/components/public/trending-board-client';
import { getAbsoluteUrl } from '@/utils/url';
import { safeJsonLd } from '@/utils/sanitize';
import { siteConfig } from '@/config/site';

// Cache at the Edge for 60s for fast TTFB while keeping live views fresh every minute
export const revalidate = 60;

export const metadata: Metadata = {
  title: 'लाइव ट्रेंडिंग खबरें',
  description: 'इस समय भारत और दुनिया में सबसे ज्यादा पढ़ी जा रही लाइव ट्रेंडिंग हिंदी खबरें।',
  alternates: { canonical: getAbsoluteUrl('/trending') },
  openGraph: {
    type: 'website',
    url: getAbsoluteUrl('/trending'),
    title: `लाइव ट्रेंडिंग खबरें | ${siteConfig.name}`,
    description: 'रियल-टाइम पाठकों द्वारा सबसे अधिक पढ़ी जा रही ताज़ा बड़ी खबरें।',
    siteName: siteConfig.name,
    locale: 'hi_IN',
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — लाइव ट्रेंडिंग खबरें' }],
  },
};

const DEFAULT_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=720&q=80';

function getRequestTimestamp(): number {
  return Date.now();
}

export default async function LiveTrendingPage() {
  const serverNowMs = getRequestTimestamp();
  const rawTrending = await getTrendingArticles(60);

  const items: TrendingBoardItem[] = rawTrending
    .filter((a) => Boolean(a.slug) && !a.slug.includes(' ') && a.title?.trim().length > 3)
    .map((art) => {
      const catSlug = art.category?.slug || 'national';
      return {
        id: art.id,
        title: art.title,
        slug: art.slug,
        excerpt: art.excerpt ?? null,
        publishedAt: art.published_at ?? null,
        views: Number(
          (art as unknown as { views?: number; view_count?: number }).views ??
            (art as unknown as { view_count?: number }).view_count ??
            0
        ),
        readingTime: (art as unknown as { reading_time?: number | null }).reading_time ?? null,
        categorySlug: catSlug,
        categoryName: getCategoryLabel(catSlug, art.category?.name),
        imageUrl: art.featured_image?.public_url || DEFAULT_IMG,
      };
    });

  const catMap = new Map<string, string>();
  for (const it of items) {
    if (!catMap.has(it.categorySlug)) catMap.set(it.categorySlug, it.categoryName);
  }
  const categories = Array.from(catMap.entries()).map(([slug, label]) => ({ slug, label }));

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Khabar Cut Live Trending News',
    numberOfItems: Math.min(items.length, 30),
    itemListElement: items.slice(0, 30).map((art, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      url: getAbsoluteUrl(`/${art.categorySlug}/${art.slug}`),
      name: art.title,
    })),
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'ट्रेंडिंग', item: getAbsoluteUrl('/trending') },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6 xl:px-10 py-6 sm:py-8 space-y-6 text-[#171A21] dark:text-[#F1F4F9]">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-semibold text-[#727B89] dark:text-slate-400">
          <Link href="/" prefetch={false} className="hover:text-[#D71920] transition-colors">
            होम
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[#101A2C] dark:text-white font-bold">ट्रेंडिंग</span>
        </nav>

        {/* Live Header Banner */}
        <header className="rounded-2xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] border-t-4 border-t-[#D71920] p-5 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D71920] text-white text-[10px] font-black uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                Live Rankings
              </span>
              <span className="text-xs font-bold text-[#727B89] dark:text-slate-400">
                100% असली पाठक व्यूज़ और ताज़ापन पर आधारित
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5 text-[#101A2C] dark:text-white">
              <Flame className="w-7 h-7 text-[#D71920] fill-[#D71920]" />
              अभी क्या ट्रेंड कर रहा है
            </h1>
          </div>

          <Link
            href="/"
            prefetch={false}
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D71920] text-white hover:bg-[#D71920] text-xs font-extrabold transition-colors self-start sm:self-auto"
          >
            <Zap className="w-3.5 h-3.5 text-[#C8A45D]" />
            होम न्यूज़ डेस्क
          </Link>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-8">
            <TrendingBoardClient
              items={items}
              categories={categories}
              serverNowMs={serverNowMs}
            />
          </div>

          <aside className="lg:col-span-4 lg:sticky lg:top-32 space-y-5">
            <MarketWidget />
            <SidebarAd />
          </aside>
        </div>
      </div>
    </>
  );
}
