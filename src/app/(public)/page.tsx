import * as React from 'react';
import Link from 'next/link';
import {
  Clock,
  Eye,
  Play,
  ChevronRight,
  Newspaper,
  Compass,
  MessageCircle,
  User,
  MapPin,
  Bookmark,
} from 'lucide-react';
import { MarketWidget } from '@/components/widgets/market-widget';
import { StateSelector } from '@/components/widgets/state-selector';
import { AIRecommendations } from '@/components/widgets/ai-recommendations';
import { LiveTrendingWidget } from '@/components/widgets/live-trending-widget';
import { SidebarAd, HeaderBannerAd, MultiplexAd } from '@/components/ads/google-ad';
import {
  getPublishedArticles,
  getFeaturedArticles,
  getTrendingArticles,
} from '@/lib/db/articles';
import { getPublishedReels } from '@/lib/db/reels';
import { getPublicClient } from '@/lib/supabase/server';
import { HomeReelsSection } from '@/components/reels/home-reels-section';
import { TopTenDrawer } from '@/components/home/top-ten-drawer';
import { HomeNewsletterBanner } from '@/components/home/home-newsletter-banner';
import { WhatsappChannelBanner } from '@/components/public/whatsapp-channel-banner';
import { LatestNewsFeed } from '@/components/home/latest-news-feed';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { AudioBriefingButton } from '@/components/public/audio-briefing-button';
import { ContinueReadingStrip } from '@/components/public/continue-reading-strip';
import { NewsroomTrustStrip } from '@/components/public/newsroom-trust-strip';
import { NewsImage } from '@/components/ui/news-image';
import { formatCompactCount } from '@/lib/reels-utils';
import { formatIstDate } from '@/lib/date';
import { getCategoryLabel } from '@/lib/category-labels';
import { siteConfig } from '@/config/site';

// ISR caching every 60s for fast TTFB and fresh CMS updates
export const revalidate = 60;

interface HomeArticle {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  short_description?: string | null;
  published_at?: string | null;
  views?: number;
  viewCount?: number;
  reading_time?: number | null;
  is_featured?: boolean;
  category?: { name?: string; slug?: string } | null;
  author?: { display_name?: string | null } | null;
  featured_image?: { public_url?: string | null; url?: string | null; alt_text?: string | null } | null;
  featuredImage?: { url?: string | null; altText?: string | null } | null;
}

const DEFAULT_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=800&q=80';

function articleUrl(article?: HomeArticle | null): string {
  if (!article?.slug) return '/';
  return `/${article.category?.slug || 'national'}/${article.slug}`;
}

function imgUrl(article: HomeArticle, width = 760): string {
  const raw =
    article.featured_image?.public_url ||
    article.featured_image?.url ||
    article.featuredImage?.url ||
    DEFAULT_IMG;
  if (raw.includes('images.unsplash.com') && raw.includes('w=')) {
    return raw.replace(/w=\d+/, `w=${width}`);
  }
  return raw;
}

function imgAlt(article: HomeArticle): string {
  return article.featured_image?.alt_text || article.featuredImage?.altText || article.title;
}

function viewCount(article: HomeArticle): number {
  return Number(article.views ?? article.viewCount ?? 0);
}

function catLabel(article: HomeArticle): string {
  return getCategoryLabel(article.category?.slug, article.category?.name);
}

function pickUnique(
  pool: HomeArticle[],
  targetSlugs: string[],
  excludeIds: Set<string>,
  count: number
): HomeArticle[] {
  const slugSet = new Set(targetSlugs);
  const freshMatches = pool.filter(
    (a) => !excludeIds.has(a.id) && slugSet.has((a.category?.slug || '').toLowerCase())
  );
  const picked = freshMatches.slice(0, count);
  if (picked.length < count) {
    const moreMatches = pool.filter(
      (a) =>
        slugSet.has((a.category?.slug || '').toLowerCase()) &&
        !picked.some((p) => p.id === a.id)
    );
    picked.push(...moreMatches.slice(0, count - picked.length));
  }
  picked.forEach((a) => excludeIds.add(a.id));
  return picked;
}

function SectionHeading({
  kicker,
  title,
  href,
  accent = 'navy',
}: {
  kicker: string;
  title: string;
  href: string;
  accent?: 'navy' | 'red' | 'gold';
}) {
  const borderClass =
    accent === 'gold'
      ? 'border-[#C8A45D]'
      : accent === 'red'
      ? 'border-[#D71920]'
      : 'border-[#101A2C] dark:border-[#C8A45D]';
  return (
    <div className={`flex items-end justify-between gap-3 border-b-2 ${borderClass} pb-2.5 mb-5`}>
      <div>
        <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#D71920] mb-0.5">
          {kicker}
        </span>
        <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#101A2C] dark:text-white">
          {title}
        </h2>
      </div>
      <Link
        href={href}
        prefetch={false}
        className="text-xs font-bold text-[#101A2C] dark:text-[#C8A45D] hover:text-[#D71920] transition-colors inline-flex items-center gap-0.5 shrink-0"
      >
        और पढ़ें <ChevronRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}

export default async function HomePage() {
  const [sbArticles, sbFeatured, sbTrending, sbReels, sbWebStoriesRes] = await Promise.all([
    getPublishedArticles({ limit: 100 }),
    getFeaturedArticles(8),
    getTrendingArticles(12),
    getPublishedReels({ limit: 10 }),
    getPublicClient()
      .from('web_stories')
      .select('id, title, slug, cover_image')
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  const filterValid = (list: unknown[]): HomeArticle[] =>
    (list as HomeArticle[]).filter(
      (a) => a && a.slug && !a.slug.includes(' ') && a.title?.trim().length > 3
    );

  const articles = filterValid(sbArticles);
  const featuredPool = filterValid(sbFeatured);
  const trendingArticles = filterValid(sbTrending.length > 0 ? sbTrending : articles.slice(0, 10));

  const webStories = ((sbWebStoriesRes?.data || []) as Array<{
    id: string;
    title: string;
    slug: string;
    cover_image: string | null;
  }>).filter((s) => s.slug && s.title);

  // Deduplicated editorial allocation across broadsheet bands
  const usedIds = new Set<string>();

  // 1. Hero Editorial: 1 Lead Story + 4 Supporting Stories
  const heroLead = articles[0];
  if (heroLead) usedIds.add(heroLead.id);

  const heroSupporting = articles.filter((a) => !usedIds.has(a.id)).slice(0, 4);
  heroSupporting.forEach((a) => usedIds.add(a.id));

  // 2. Editor's Picks (curated real `is_featured` stories from CMS)
  const editorsPicks = featuredPool.filter((a) => !usedIds.has(a.id)).slice(0, 4);
  editorsPicks.forEach((a) => usedIds.add(a.id));

  // 3. Dedicated Broadsheet Hubs (real DB category data only — zero duplication)
  const nationalHub = pickUnique(articles, ['national'], usedIds, 4);
  const worldHub = pickUnique(articles, ['world'], usedIds, 4);
  const politicsHub = pickUnique(articles, ['politics', 'legal'], usedIds, 4);
  const stateHub = pickUnique(articles, ['jharkhand', 'schemes'], usedIds, 4);
  const businessHub = pickUnique(articles, ['business', 'economy'], usedIds, 4);
  const educationHub = pickUnique(articles, ['education'], usedIds, 4);
  const techHub = pickUnique(articles, ['technology', 'science', 'defense'], usedIds, 4);
  const sportsHub = pickUnique(articles, ['sports'], usedIds, 4);
  const moreHub = pickUnique(
    articles,
    ['environment', 'health', 'automobile', 'infrastructure', 'transport', 'agriculture', 'religion', 'security', 'travel'],
    usedIds,
    4
  );

  // 4. Latest News Feed with category filters (full real pool for smooth filtering)
  const feedCategories = [
    { slug: 'national', label: 'भारत' },
    { slug: 'politics', label: 'राजनीति' },
    { slug: 'world', label: 'विश्व' },
    { slug: 'business', label: 'बिज़नेस' },
    { slug: 'economy', label: 'अर्थव्यवस्था' },
    { slug: 'technology', label: 'टेक' },
    { slug: 'sports', label: 'खेल' },
    { slug: 'education', label: 'शिक्षा' },
    { slug: 'jharkhand', label: 'झारखंड' },
  ].filter((cat) => articles.some((a) => (a.category?.slug || '').toLowerCase() === cat.slug));

  const heroIds = new Set<string>([
    ...(heroLead ? [heroLead.id] : []),
    ...heroSupporting.map((a) => a.id),
  ]);

  const latestFeedItems = articles
    .filter((a) => !heroIds.has(a.id))
    .slice(0, 32)
    .map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    excerpt: a.short_description || a.excerpt || null,
    published_at: a.published_at || null,
    views: viewCount(a),
    reading_time: a.reading_time ?? null,
    category: a.category ? { name: a.category.name, slug: a.category.slug } : null,
    author: a.author ? { display_name: a.author.display_name } : null,
    featured_image: a.featured_image
      ? {
          public_url: a.featured_image.public_url || a.featured_image.url || null,
          alt_text: a.featured_image.alt_text || null,
        }
      : null,
  }));

  const tripleHubs = [
    { kicker: 'National', title: 'राष्ट्रीय समाचार', href: '/national', accent: 'navy' as const, items: nationalHub },
    { kicker: 'International', title: 'अंतरराष्ट्रीय', href: '/world', accent: 'red' as const, items: worldHub },
    { kicker: 'Politics & Policy', title: 'राजनीति व सरकार', href: '/politics', accent: 'gold' as const, items: politicsHub },
    { kicker: 'Business & Economy', title: 'बिज़नेस व अर्थव्यवस्था', href: '/business', accent: 'navy' as const, items: businessHub },
    { kicker: 'Education & Jobs', title: 'शिक्षा व रोज़गार', href: '/education', accent: 'red' as const, items: educationHub },
    { kicker: 'Science & Tech', title: 'विज्ञान व टेक्नोलॉजी', href: '/technology', accent: 'gold' as const, items: techHub },
  ].filter((h) => h.items.length > 0);

  return (
    <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6 xl:px-10 pt-5 sm:pt-7 pb-12 space-y-10 sm:space-y-12 text-[#171A21] dark:text-[#F1F4F9]">
      {/* XL Floating Top 10 Drawer */}
      <TopTenDrawer articles={trendingArticles.slice(0, 10)} />

      {/* ── 1. HERO EDITORIAL SECTION (1 Large Lead Story + 4 Supporting Stories) ── */}
      {heroLead && (
        <section aria-label="Lead Stories" className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Lead Story (7 cols) */}
            <article className="lg:col-span-7 group bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl overflow-hidden shadow-sm">
              <Link href={articleUrl(heroLead)} prefetch={false} className="block">
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#ECEFF4] dark:bg-slate-900">
                  <NewsImage
                    src={imgUrl(heroLead, 1080)}
                    alt={imgAlt(heroLead)}
                    priority
                    className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-500"
                  />
                </div>
                <div className="p-5 sm:p-6 pb-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-extrabold uppercase tracking-[0.12em]">
                    <span className="px-2 py-0.5 bg-[#D71920] text-white rounded">
                      {catLabel(heroLead)}
                    </span>
                    <span className="text-[#C8A45D]">मुख्य समाचार</span>
                    {heroLead.reading_time ? (
                      <span className="text-[#727B89] dark:text-slate-400 font-semibold normal-case">
                        · {heroLead.reading_time} मिनट पढ़ें
                      </span>
                    ) : null}
                  </div>

                  <h1 className="text-[22px] sm:text-[28px] xl:text-[32px] font-extrabold leading-[1.28] tracking-tight text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors text-balance">
                    {heroLead.title}
                  </h1>

                  {(heroLead.short_description || heroLead.excerpt) && (
                    <p className="text-sm sm:text-[15px] text-[#727B89] dark:text-slate-300 leading-relaxed line-clamp-3">
                      {heroLead.short_description || heroLead.excerpt}
                    </p>
                  )}
                </div>
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3 border-t border-[#E2E6ED] dark:border-[#1F2D45]">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#727B89] dark:text-slate-400 font-medium">
                  {heroLead.author?.display_name && (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#101A2C] dark:text-slate-200">
                      <User className="w-3.5 h-3.5 text-[#D71920]" /> {heroLead.author.display_name}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {formatIstDate(heroLead.published_at, true)}
                  </span>
                  {viewCount(heroLead) > 0 && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Eye className="w-3.5 h-3.5" /> {formatCompactCount(viewCount(heroLead))} पाठक
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <BookmarkButton
                    showLabel
                    article={{
                      id: heroLead.id,
                      title: heroLead.title,
                      slug: heroLead.slug,
                      categorySlug: heroLead.category?.slug || 'national',
                      categoryName: catLabel(heroLead),
                      imageUrl: imgUrl(heroLead, 560),
                      publishedAt: heroLead.published_at,
                      readingTime: heroLead.reading_time,
                    }}
                  />
                  <QuickShareButton title={heroLead.title} href={articleUrl(heroLead)} showLabel />
                </div>
              </div>
            </article>

            {/* 4 Supporting Stories (5 cols — clean 2x2 broadsheet stack on desktop) */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="flex items-center justify-between border-b-2 border-[#101A2C] dark:border-[#C8A45D] pb-2">
                <h2 className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#101A2C] dark:text-white">
                  प्रमुख सुर्खियाँ
                </h2>
                <Link
                  href="/trending"
                  prefetch={false}
                  className="text-[11px] font-bold text-[#D71920] hover:underline"
                >
                  सभी बड़ी खबरें →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
                {heroSupporting.map((story) => (
                  <article
                    key={story.id}
                    className="group bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-3 hover:border-[#D71920]/40 transition-colors"
                  >
                    <Link href={articleUrl(story)} prefetch={false} className="flex gap-3.5 items-start">
                      <div className="w-28 h-20 sm:w-24 sm:h-20 lg:w-32 lg:h-[86px] rounded-lg overflow-hidden shrink-0 bg-[#ECEFF4] dark:bg-slate-900">
                        <NewsImage
                          src={imgUrl(story, 420)}
                          alt={imgAlt(story)}
                          eager
                          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                        />
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D71920]">
                          {catLabel(story)}
                        </span>
                        <h3 className="text-[13.5px] font-bold leading-snug text-[#101A2C] dark:text-slate-100 group-hover:text-[#D71920] transition-colors line-clamp-2">
                          {story.title}
                        </h3>
                        <div className="flex items-center gap-3 text-[10.5px] text-[#727B89] dark:text-slate-400 font-medium pt-0.5">
                          <span>{formatIstDate(story.published_at, true)}</span>
                          {story.author?.display_name && (
                            <span className="truncate hidden sm:inline">{story.author.display_name}</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </article>
                ))}
              </div>
            </div>
          </div>

          {/* Slim Editorial Utility Strip: Live Studio · E-Paper · Audio Briefing · WhatsApp */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Link
              href="/live"
              prefetch={false}
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#D71920] text-white border border-[#1F2D45] hover:border-[#D71920] transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#D71920] animate-pulse shrink-0" />
                <div className="leading-tight">
                  <span className="block text-xs font-extrabold">खबर कट LIVE TV</span>
                  <span className="block text-[10.5px] text-slate-400">24×7 लाइव प्रसारण</span>
                </div>
              </div>
              <Play className="w-4 h-4 text-[#C8A45D] group-hover:translate-x-0.5 transition-transform" />
            </Link>

            <AudioBriefingButton
              items={[heroLead, ...heroSupporting].map((s, idx) => `खबर ${idx + 1}: ${s.title}`)}
              label="आज की 5 बड़ी खबरें सुनें"
              subtitle="ऑडियो न्यूज़ बुलेटिन"
            />

            <Link
              href="/epaper"
              prefetch={false}
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] hover:border-[#C8A45D] transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <Newspaper className="w-4.5 h-4.5 text-[#D71920] shrink-0" />
                <div className="leading-tight">
                  <span className="block text-xs font-extrabold text-[#101A2C] dark:text-white">आज का ई-पेपर</span>
                  <span className="block text-[10.5px] text-[#727B89] dark:text-slate-400">डिजिटल समाचार संस्करण</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#727B89] group-hover:text-[#D71920]" />
            </Link>

            <a
              href={siteConfig.social.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] hover:border-emerald-600/50 transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <MessageCircle className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                <div className="leading-tight">
                  <span className="block text-xs font-extrabold text-[#101A2C] dark:text-white">व्हाट्सएप चैनल</span>
                  <span className="block text-[10.5px] text-[#727B89] dark:text-slate-400">सीधे मोबाइल पर अलर्ट</span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#727B89] group-hover:text-emerald-600" />
            </a>
          </div>

          {/* Personalized Saved / Recently Read Queue (hidden cleanly when empty) */}
          <ContinueReadingStrip />
        </section>
      )}

      {/* ── 2. EDITOR'S PICKS (Real CMS `is_featured` Curated Stories) ── */}
      {editorsPicks.length > 0 && (
        <section aria-label="Editor's Picks">
          <SectionHeading
            kicker="Curated By Editors"
            title="संपादक की पसंद"
            href="/trending"
            accent="gold"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {editorsPicks.map((item) => (
              <article
                key={item.id}
                className="group flex flex-col bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl overflow-hidden hover:shadow-md transition-shadow"
              >
                <Link href={articleUrl(item)} prefetch={false} className="flex flex-col flex-1">
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#ECEFF4] dark:bg-slate-900">
                    <NewsImage
                      src={imgUrl(item, 560)}
                      alt={imgAlt(item)}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D71920]/90 text-[#C8A45D] text-[10px] font-bold">
                      <Bookmark className="w-2.5 h-2.5" /> विशेष चयन
                    </span>
                  </div>
                  <div className="p-4 pb-2 flex flex-col flex-1 justify-between gap-2">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D71920]">
                        {catLabel(item)}
                      </span>
                      <h3 className="text-sm font-bold leading-snug text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors line-clamp-2">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                </Link>
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-[#E2E6ED] dark:border-[#1F2D45]">
                  <span className="text-[10.5px] text-[#727B89] dark:text-slate-400 font-medium truncate">
                    {formatIstDate(item.published_at, true)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <BookmarkButton
                      article={{
                        id: item.id,
                        title: item.title,
                        slug: item.slug,
                        categorySlug: item.category?.slug || 'national',
                        categoryName: catLabel(item),
                        imageUrl: imgUrl(item, 480),
                        publishedAt: item.published_at,
                        readingTime: item.reading_time,
                      }}
                    />
                    <QuickShareButton title={item.title} href={articleUrl(item)} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ── Responsive Ad Leaderboard (728x90 Desktop / 320x50 Mobile) ── */}
      <div className="flex justify-center">
        <HeaderBannerAd />
      </div>

      {/* ── 3. LATEST NEWS + TRENDING & LIVE INTELLIGENCE SIDEBAR ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          <LatestNewsFeed articles={latestFeedItems} categories={feedCategories} />
        </div>

        <aside className="lg:col-span-4 lg:sticky lg:top-32 space-y-6">
          <LiveTrendingWidget initialArticles={trendingArticles.slice(0, 10)} />
          <AIRecommendations initialItems={trendingArticles.slice(0, 4)} />
          <MarketWidget />
          <StateSelector />
        </aside>
      </section>

      {/* ── 4. BROADSHEET EDITORIAL HUBS (National, World, Politics, Business, Education, Tech) ── */}
      {tripleHubs.length > 0 && (
        <section aria-label="Category Coverage" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {tripleHubs.map((hub) => {
            const lead = hub.items[0];
            const rest = hub.items.slice(1, 4);
            return (
              <div
                key={hub.href}
                className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-5 flex flex-col"
              >
                <SectionHeading kicker={hub.kicker} title={hub.title} href={hub.href} accent={hub.accent} />

                {lead && (
                  <Link href={articleUrl(lead)} prefetch={false} className="group block mb-4">
                    <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#ECEFF4] dark:bg-slate-900 mb-3">
                      <NewsImage
                        src={imgUrl(lead, 600)}
                        alt={imgAlt(lead)}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </div>
                    <h3 className="text-[15px] font-bold leading-snug text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors line-clamp-2">
                      {lead.title}
                    </h3>
                    <p className="text-[11px] text-[#727B89] dark:text-slate-400 mt-1.5 font-medium">
                      {formatIstDate(lead.published_at, true)}
                    </p>
                  </Link>
                )}

                <div className="divide-y divide-[#E2E6ED] dark:divide-[#1F2D45] mt-auto">
                  {rest.map((item) => (
                    <Link
                      key={item.id}
                      href={articleUrl(item)}
                      prefetch={false}
                      className="group flex items-start gap-3 py-3 first:pt-2 last:pb-0"
                    >
                      <div className="w-16 h-12 rounded overflow-hidden shrink-0 bg-[#ECEFF4] dark:bg-slate-900">
                        <NewsImage
                          src={imgUrl(item, 220)}
                          alt={imgAlt(item)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-[13px] font-semibold text-[#171A21] dark:text-slate-200 group-hover:text-[#D71920] line-clamp-2 leading-snug">
                          {item.title}
                        </h4>
                        <span className="text-[10.5px] text-[#727B89] dark:text-slate-400 mt-1 block">
                          {catLabel(item)} · {formatIstDate(item.published_at, true)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* ── 5. SPORTS SECTION (4-Card Editorial Row) ── */}
      {sportsHub.length > 0 && (
        <section aria-label="Sports">
          <SectionHeading kicker="Sports Desk" title="खेल व क्रिकेट" href="/sports" accent="red" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {sportsHub.map((item) => (
              <Link
                key={item.id}
                href={articleUrl(item)}
                prefetch={false}
                className="group bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl overflow-hidden hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#ECEFF4] dark:bg-slate-900">
                  <NewsImage
                    src={imgUrl(item, 520)}
                    alt={imgAlt(item)}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <div className="p-4 flex flex-col flex-1 justify-between gap-2">
                  <h3 className="text-sm font-bold leading-snug text-[#101A2C] dark:text-white group-hover:text-[#D71920] line-clamp-2">
                    {item.title}
                  </h3>
                  <span className="text-[10.5px] text-[#727B89] dark:text-slate-400 font-medium">
                    {formatIstDate(item.published_at, true)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── 6. STATE & DISTRICT DESK ── */}
      {stateHub.length > 0 && (
        <section aria-label="State and District News" className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b-2 border-[#101A2C] dark:border-[#C8A45D] pb-3 mb-5">
            <div>
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#D71920] mb-0.5">
                Regional Bureaus
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#101A2C] dark:text-white">
                राज्य व ज़िला समाचार
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'झारखंड', href: '/jharkhand' },
                { label: 'उत्तर प्रदेश', href: '/states/uttar-pradesh' },
                { label: 'बिहार', href: '/states/bihar' },
                { label: 'मध्य प्रदेश', href: '/states/madhya-pradesh' },
                { label: 'राजस्थान', href: '/states/rajasthan' },
                { label: 'सभी राज्य →', href: '/states' },
              ].map((st) => (
                <Link
                  key={st.href}
                  href={st.href}
                  prefetch={false}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-white/5 text-[11px] font-bold text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] hover:text-[#D71920] transition-colors"
                >
                  {st.href !== '/states' && <MapPin className="w-3 h-3 text-[#D71920]" />}
                  {st.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {stateHub.map((item) => (
              <Link key={item.id} href={articleUrl(item)} prefetch={false} className="group block space-y-2.5">
                <div className="aspect-[16/10] rounded-lg overflow-hidden bg-[#ECEFF4] dark:bg-slate-900">
                  <NewsImage
                    src={imgUrl(item, 480)}
                    alt={imgAlt(item)}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#D71920]">
                  {catLabel(item)}
                </span>
                <h3 className="text-[13.5px] font-bold leading-snug text-[#101A2C] dark:text-white group-hover:text-[#D71920] line-clamp-2">
                  {item.title}
                </h3>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── 7. KHABAR CUT REELS (Real DB Video Reels) ── */}
      <HomeReelsSection reels={sbReels} />

      {/* ── 8. WEB STORIES (Real DB Rows Only) ── */}
      {webStories.length > 0 && (
        <section aria-label="Web Stories" className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-5 sm:p-6">
          <SectionHeading kicker="Visual Journalism" title="वेब स्टोरीज़" href="/web-stories" accent="gold" />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {webStories.map((story) => (
              <Link
                key={story.id}
                href={`/web-stories/${story.slug}`}
                prefetch={false}
                className="group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#D71920] border border-[#E2E6ED] dark:border-[#1F2D45]"
              >
                <NewsImage
                  src={story.cover_image || DEFAULT_IMG}
                  alt={story.title}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#D71920]/90 via-[#D71920]/20 to-transparent" />
                <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded bg-[#C8A45D] text-[#101A2C] text-[9px] font-black uppercase tracking-wider">
                  Story
                </span>
                <h3 className="absolute bottom-3 inset-x-3 text-xs font-bold text-white leading-snug line-clamp-2">
                  {story.title}
                </h3>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── 9. MORE SECTIONS (Environment, Health, Auto, Infrastructure, Legal) ── */}
      {moreHub.length > 0 && (
        <section aria-label="More Coverage">
          <SectionHeading kicker="Across India" title="स्वास्थ्य, पर्यावरण, ऑटो व विशेष रिपोर्ट्स" href="/trending" accent="navy" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {moreHub.map((item) => (
              <Link
                key={item.id}
                href={articleUrl(item)}
                prefetch={false}
                className="group bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl overflow-hidden hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="aspect-[16/10] overflow-hidden bg-[#ECEFF4] dark:bg-slate-900">
                  <NewsImage
                    src={imgUrl(item, 480)}
                    alt={imgAlt(item)}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <div className="p-4 flex flex-col flex-1 justify-between gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D71920]">
                      {catLabel(item)}
                    </span>
                    <h3 className="text-[13.5px] font-bold leading-snug text-[#101A2C] dark:text-white group-hover:text-[#D71920] line-clamp-2">
                      {item.title}
                    </h3>
                  </div>
                  <span className="text-[10.5px] text-[#727B89] dark:text-slate-400">
                    {formatIstDate(item.published_at, true)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Native Sponsored Content Banner (Adsterra 4:1 / AdSense Multiplex) ── */}
      <MultiplexAd />

      {/* ── 10. All Active Sections Directory ── */}
      <section className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-3">
          <h2 className="text-sm font-extrabold uppercase tracking-[0.08em] text-[#101A2C] dark:text-white flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#D71920]" />
            सभी समाचार सेक्शन
          </h2>
          <Link href="/search" prefetch={false} className="text-xs font-bold text-[#D71920] hover:underline">
            आर्काइव खोजें →
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'भारत', href: '/national' },
            { label: 'विश्व', href: '/world' },
            { label: 'राजनीति', href: '/politics' },
            { label: 'झारखंड', href: '/jharkhand' },
            { label: 'उत्तर प्रदेश', href: '/states/uttar-pradesh' },
            { label: 'बिहार', href: '/states/bihar' },
            { label: 'बिज़नेस', href: '/business' },
            { label: 'अर्थव्यवस्था', href: '/economy' },
            { label: 'शिक्षा', href: '/education' },
            { label: 'टेक्नोलॉजी', href: '/technology' },
            { label: 'विज्ञान', href: '/science' },
            { label: 'डिफेंस', href: '/defense' },
            { label: 'खेल', href: '/sports' },
            { label: 'स्वास्थ्य', href: '/health' },
            { label: 'पर्यावरण', href: '/environment' },
            { label: 'ऑटोमोबाइल', href: '/automobile' },
            { label: 'इंफ्रास्ट्रक्चर', href: '/infrastructure' },
            { label: 'रेल व परिवहन', href: '/transport' },
            { label: 'कृषि', href: '/agriculture' },
            { label: 'सरकारी योजनाएं', href: '/schemes' },
            { label: 'कानून व कोर्ट', href: '/legal' },
            { label: 'धर्म व संस्कृति', href: '/religion' },
            { label: 'यात्रा', href: '/travel' },
            { label: 'रील्स', href: '/reels' },
            { label: 'वेब स्टोरीज़', href: '/web-stories' },
            { label: 'ई-पेपर', href: '/epaper' },
            { label: 'लाइव ब्लॉग', href: '/live-blogs' },
          ].map((topic) => (
            <Link
              key={topic.href}
              href={topic.href}
              prefetch={false}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#F7F8FA] dark:bg-white/5 text-[#171A21] dark:text-slate-200 border border-[#E2E6ED] dark:border-[#1F2D45] hover:border-[#D71920] hover:text-[#D71920] transition-colors"
            >
              {topic.label}
            </Link>
          ))}
        </div>
      </section>

      {/* ── 11. NEWSROOM STANDARDS & TRUST STRIP ── */}
      <NewsroomTrustStrip />

      {/* ── 11B. OFFICIAL WHATSAPP CHANNEL BANNER ── */}
      <WhatsappChannelBanner variant="card" />

      {/* ── 12. NEWSLETTER & SPONSOR SLOT ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <HomeNewsletterBanner />
        </div>
        <div className="lg:col-span-4 flex flex-col justify-center">
          <SidebarAd />
        </div>
      </section>
    </div>
  );
}
