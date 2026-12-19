import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, Compass } from 'lucide-react';
import { SidebarAd } from '@/components/ads/google-ad';
import { MarketWidget } from '@/components/widgets/market-widget';
import { LiveTrendingWidget } from '@/components/widgets/live-trending-widget';
import {
  CategoryFeedClient,
  type CategoryFeedItem,
} from '@/components/public/category-feed-client';
import { getCategoryBySlug } from '@/lib/db/categories';
import { getPublishedArticles, getTrendingArticles } from '@/lib/db/articles';
import { getCategoryLabel } from '@/lib/category-labels';
import { getAbsoluteUrl } from '@/utils/url';
import { safeJsonLd } from '@/utils/sanitize';
import { siteConfig } from '@/config/site';

// Cache category feeds on Vercel CDN with ISR revalidation every 60 seconds
export const revalidate = 60;

const DEFAULT_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=720&q=80';

const RELATED_SECTIONS = [
  { slug: 'national', label: 'भारत' },
  { slug: 'world', label: 'विश्व' },
  { slug: 'politics', label: 'राजनीति' },
  { slug: 'jharkhand', label: 'झारखंड' },
  { slug: 'business', label: 'बिज़नेस' },
  { slug: 'economy', label: 'अर्थव्यवस्था' },
  { slug: 'technology', label: 'टेक्नोलॉजी' },
  { slug: 'education', label: 'शिक्षा' },
  { slug: 'sports', label: 'खेल' },
  { slug: 'health', label: 'स्वास्थ्य' },
  { slug: 'science', label: 'विज्ञान' },
  { slug: 'defense', label: 'रक्षा' },
];

interface CategoryPageProps {
  params: Promise<{ category: string }>;
}

interface RawCategoryArticle {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  short_description?: string | null;
  published_at?: string | null;
  publishedAt?: string | null;
  views?: number | null;
  view_count?: number | null;
  reading_time?: number | null;
  author?: { display_name?: string | null; full_name?: string | null; fullName?: string | null } | null;
  category?: { name?: string | null; slug?: string | null } | null;
  featured_image?: { public_url?: string | null; url?: string | null; alt_text?: string | null } | null;
}

export async function generateStaticParams() {
  return [
    { category: 'national' },
    { category: 'politics' },
    { category: 'technology' },
    { category: 'ai' },
    { category: 'business' },
    { category: 'economy' },
    { category: 'market' },
    { category: 'sports' },
    { category: 'world' },
    { category: 'science' },
    { category: 'jharkhand' },
    { category: 'bihar' },
    { category: 'education' },
    { category: 'entertainment' },
    { category: 'defense' },
    { category: 'elections' },
    { category: 'travel' },
    { category: 'automobile' },
    { category: 'infrastructure' },
    { category: 'health' },
    { category: 'agriculture' },
    { category: 'legal' },
    { category: 'crime' },
    { category: 'environment' },
    { category: 'transport' },
    { category: 'schemes' },
  ];
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category: rawCategorySlug } = await params;
  let categorySlug = rawCategorySlug;
  try {
    categorySlug = decodeURIComponent(rawCategorySlug);
  } catch {}

  const isTrendingFeed = categorySlug.toLowerCase() === 'trending';
  const category = await getCategoryBySlug(categorySlug);
  if (!category && !isTrendingFeed) {
    return { title: 'सेक्शन नहीं मिला' };
  }

  const label = getCategoryLabel(categorySlug, category?.name);
  const canonical = getAbsoluteUrl(`/${categorySlug}`);
  const description =
    category?.description ||
    `${label} की ताज़ा हिंदी खबरें, ब्रेकिंग न्यूज़, विश्लेषण और विशेष रिपोर्ट खबर कट पर पढ़ें।`;

  return {
    title: `${label} समाचार`,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      url: canonical,
      title: `${label} समाचार | ${siteConfig.name}`,
      description,
      siteName: siteConfig.name,
      locale: 'hi_IN',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${label} समाचार | ${siteConfig.name}`,
      description,
    },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { category: rawCategorySlug } = await params;
  let categorySlug = rawCategorySlug;
  try {
    categorySlug = decodeURIComponent(rawCategorySlug);
  } catch {}

  const isTrendingFeed = categorySlug.toLowerCase() === 'trending';
  const [category, sbArticles, sbTrending] = await Promise.all([
    getCategoryBySlug(categorySlug),
    isTrendingFeed
      ? getPublishedArticles({ trending: true, limit: 60 })
      : getPublishedArticles({ categorySlug, limit: 60 }),
    getTrendingArticles(8),
  ]);

  if (!category && !isTrendingFeed) {
    notFound();
  }

  const categoryName = getCategoryLabel(categorySlug, category?.name);
  const canonicalUrl = getAbsoluteUrl(`/${categorySlug}`);

  const items: CategoryFeedItem[] = (sbArticles as unknown as RawCategoryArticle[])
    .filter((a) => a && a.slug && !a.slug.includes(' ') && a.title?.trim().length > 3)
    .map((a) => {
      const catSlug = a.category?.slug || categorySlug;
      return {
        id: a.id,
        title: a.title,
        slug: a.slug,
        excerpt: a.short_description ?? a.excerpt ?? null,
        publishedAt: a.published_at ?? a.publishedAt ?? null,
        views: Number(a.views ?? a.view_count ?? 0),
        readingTime: a.reading_time ?? null,
        authorName:
          a.author?.display_name || a.author?.full_name || a.author?.fullName || 'खबर कट डेस्क',
        categorySlug: catSlug,
        categoryName: getCategoryLabel(catSlug, a.category?.name),
        imageUrl: a.featured_image?.public_url || a.featured_image?.url || DEFAULT_IMG,
        imageAlt: a.featured_image?.alt_text || a.title,
      };
    });

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: categoryName, item: canonicalUrl },
    ],
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${categoryName} समाचार`,
    description:
      category?.description || `${categoryName} की ताज़ा हिंदी खबरें और विशेष रिपोर्ट।`,
    url: canonicalUrl,
    inLanguage: 'hi-IN',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: items.length,
      itemListElement: items.slice(0, 10).map((it, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: getAbsoluteUrl(`/${it.categorySlug}/${it.slug}`),
        name: it.title,
      })),
    },
  };

  const trendingWidgetItems = sbTrending.filter(
    (a) => a && a.slug && !a.slug.includes(' ')
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />

      <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6 xl:px-10 py-6 sm:py-8 space-y-6">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs font-semibold text-[#727B89] dark:text-slate-400"
        >
          <Link href="/" prefetch={false} className="hover:text-[#D71920] transition-colors">
            होम
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <span className="text-[#101A2C] dark:text-white font-bold">{categoryName}</span>
        </nav>

        {/* Editorial Section Header */}
        <header className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] border-t-4 border-t-[#D71920] rounded-2xl p-5 sm:p-7 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-[0.16em] text-[#D71920]">
                <Compass className="w-3.5 h-3.5" /> Khabar Cut Section Desk
              </span>
              <h1 className="text-2xl sm:text-3xl xl:text-4xl font-extrabold text-[#101A2C] dark:text-white tracking-tight">
                {categoryName}
              </h1>
              <p className="text-xs sm:text-sm text-[#727B89] dark:text-slate-300 max-w-2xl leading-relaxed">
                {category?.description ||
                  `${categoryName} की सटीक, निष्पक्ष और ताज़ा हिंदी खबरें, ग्राउंड रिपोर्ट और विश्लेषण।`}
              </p>
            </div>
            <span className="text-xs font-bold text-[#101A2C] dark:text-[#DEC285] bg-[#F7F8FA] dark:bg-white/5 border border-[#E2E6ED] dark:border-[#1F2D45] px-3 py-1.5 rounded-lg tabular-nums shrink-0 self-start sm:self-auto">
              {items.length} रिपोर्ट्स
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pt-3 border-t border-[#E2E6ED] dark:border-[#1F2D45] scrollbar-hide">
            {RELATED_SECTIONS.filter((s) => s.slug !== categorySlug.toLowerCase()).map((sec) => (
              <Link
                key={sec.slug}
                href={`/${sec.slug}`}
                prefetch={false}
                className="px-3 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap bg-[#F7F8FA] dark:bg-white/5 text-[#171A21] dark:text-slate-200 border border-[#E2E6ED] dark:border-[#1F2D45] hover:border-[#D71920] hover:text-[#D71920] transition-colors"
              >
                {sec.label}
              </Link>
            ))}
          </div>
        </header>

        {/* Main Content + Sticky Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <div className="lg:col-span-8">
            <CategoryFeedClient items={items} categoryName={categoryName} />
          </div>

          <aside className="lg:col-span-4 lg:sticky lg:top-32 space-y-6">
            <LiveTrendingWidget initialArticles={trendingWidgetItems} />
            <MarketWidget />
            <SidebarAd />
          </aside>
        </div>
      </div>
    </>
  );
}
