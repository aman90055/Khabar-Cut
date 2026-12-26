'use client';

import * as React from 'react';
import Link from 'next/link';
import { Clock, Eye, ChevronDown, User, LayoutGrid, List } from 'lucide-react';
import { NewsImage } from '@/components/ui/news-image';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { formatCompactCount } from '@/lib/reels-utils';
import { formatIstDate } from '@/lib/date';
import { getCategoryLabel } from '@/lib/category-labels';
import { SwipeableTabBar, SwipeableTabPanels } from '@/components/ui/swipeable-tabs';

export interface LatestFeedArticle {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  published_at?: string | null;
  views?: number;
  reading_time?: number | null;
  category?: { name?: string; slug?: string } | null;
  author?: { display_name?: string | null } | null;
  featured_image?: { public_url?: string | null; alt_text?: string | null } | null;
}

interface LatestNewsFeedProps {
  articles: LatestFeedArticle[];
  categories: Array<{ slug: string; label: string }>;
}

const DEFAULT_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=640&q=80';

function getImgUrl(article: LatestFeedArticle, width = 480): string {
  const raw = article.featured_image?.public_url || DEFAULT_IMG;
  if (raw.includes('images.unsplash.com') && raw.includes('w=')) {
    return raw.replace(/w=\d+/, `w=${width}`);
  }
  return raw;
}

export function LatestNewsFeed({ articles, categories }: LatestNewsFeedProps) {
  const [activeCategory, setActiveCategory] = React.useState<string>('all');
  const [visibleCount, setVisibleCount] = React.useState<number>(8);
  const [layout, setLayout] = React.useState<'list' | 'grid'>('list');

  const filtered = React.useMemo(() => {
    if (activeCategory === 'all') return articles;
    return articles.filter((a) => (a.category?.slug || '').toLowerCase() === activeCategory);
  }, [articles, activeCategory]);

  const shown = filtered.slice(0, visibleCount);
  const remaining = filtered.length - shown.length;

  const handleFilterChange = (slug: string) => {
    setActiveCategory(slug);
    setVisibleCount(8);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b-2 border-[#D71920] pb-3">
        <div>
          <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#D71920] mb-0.5">
            Latest Newsroom Feed
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#171A21]">
            ताज़ा खबरें
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setLayout('list')}
              aria-label="List view"
              aria-pressed={layout === 'list'}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                layout === 'list'
                  ? 'bg-[#D71920] text-white'
                  : 'text-slate-500 hover:text-[#171A21]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLayout('grid')}
              aria-label="Grid view"
              aria-pressed={layout === 'grid'}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                layout === 'grid'
                  ? 'bg-[#D71920] text-white'
                  : 'text-slate-500 hover:text-[#171A21]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
          <Link
            href={activeCategory === 'all' ? '/national' : `/${activeCategory}`}
            prefetch={false}
            className="text-xs font-bold text-[#D71920] hover:text-[#AE1218] transition-colors shrink-0"
          >
            सेक्शन में सभी पढ़ें →
          </Link>
        </div>
      </div>

      {/* Swipeable Category Filter Pills */}
      <SwipeableTabBar
        items={[
          { key: 'all', label: 'सभी', badge: articles.length },
          ...categories.map((cat) => ({ key: cat.slug, label: cat.label })),
        ]}
        activeKey={activeCategory}
        onChange={handleFilterChange}
        variant="pill"
        ariaLabel="Filter latest news by category"
        listClassName="pb-1"
      />

      {/* Swipeable Feed Cards (List or Grid) */}
      <SwipeableTabPanels
        keys={['all', ...categories.map((cat) => cat.slug)]}
        activeKey={activeCategory}
        onChange={handleFilterChange}
      >
      {layout === 'list' ? (
        <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl divide-y divide-[#E2E6ED] dark:divide-[#1F2D45] overflow-hidden">
          {shown.map((article) => {
            const catSlug = article.category?.slug || 'national';
            const catLabel = getCategoryLabel(catSlug, article.category?.name);
            const href = `/${catSlug}/${article.slug}`;
            const views = Number(article.views ?? 0);
            const image = getImgUrl(article, 480);

            return (
              <article
                key={article.id}
                className="group p-4 hover:bg-[#F7F8FA] dark:hover:bg-white/[0.03] transition-colors flex flex-col sm:flex-row gap-4"
              >
                <Link
                  href={href}
                  prefetch={false}
                  className="relative w-full sm:w-48 aspect-[16/10] sm:aspect-[4/3] lg:aspect-[16/10] rounded-lg overflow-hidden shrink-0 bg-[#ECEFF4] dark:bg-slate-900 block"
                >
                  <NewsImage
                    src={image}
                    alt={article.featured_image?.alt_text || article.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </Link>

                <div className="flex flex-col justify-between min-w-0 flex-1 gap-2">
                  <Link href={href} prefetch={false} className="space-y-1.5 block">
                    <div className="flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-wide">
                      <span className="text-[#D71920]">{catLabel}</span>
                      {article.reading_time ? (
                        <span className="text-[#727B89] dark:text-slate-400 font-semibold normal-case">
                          · {article.reading_time} मिनट पढ़ें
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-[15px] sm:text-[17px] font-bold leading-[1.42] text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors line-clamp-2">
                      {article.title}
                    </h3>
                    {article.excerpt && (
                      <p className="text-xs sm:text-[13px] text-[#727B89] dark:text-slate-300 leading-relaxed line-clamp-2">
                        {article.excerpt}
                      </p>
                    )}
                  </Link>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px] text-[#727B89] dark:text-slate-400 font-medium">
                      {article.author?.display_name && (
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3 h-3" /> {article.author.display_name}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatIstDate(article.published_at, true)}
                      </span>
                      {views > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Eye className="w-3 h-3" /> {formatCompactCount(views)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <BookmarkButton
                        article={{
                          id: article.id,
                          title: article.title,
                          slug: article.slug,
                          categorySlug: catSlug,
                          categoryName: catLabel,
                          imageUrl: image,
                          publishedAt: article.published_at,
                          readingTime: article.reading_time,
                        }}
                      />
                      <QuickShareButton title={article.title} href={href} />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {shown.map((article) => {
            const catSlug = article.category?.slug || 'national';
            const catLabel = getCategoryLabel(catSlug, article.category?.name);
            const href = `/${catSlug}/${article.slug}`;
            const views = Number(article.views ?? 0);
            const image = getImgUrl(article, 560);

            return (
              <article
                key={article.id}
                className="group bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                <Link href={href} prefetch={false} className="block aspect-[16/10] overflow-hidden bg-[#ECEFF4] dark:bg-slate-900">
                  <NewsImage
                    src={image}
                    alt={article.featured_image?.alt_text || article.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </Link>
                <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                  <Link href={href} prefetch={false} className="space-y-1.5 block">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D71920]">
                      {catLabel}
                    </span>
                    <h3 className="text-sm sm:text-[15px] font-bold leading-snug text-[#101A2C] dark:text-white group-hover:text-[#D71920] line-clamp-2 transition-colors">
                      {article.title}
                    </h3>
                  </Link>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E6ED] dark:border-[#1F2D45] text-[10.5px] text-[#727B89] dark:text-slate-400">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="truncate">{formatIstDate(article.published_at, true)}</span>
                      {views > 0 && (
                        <span className="inline-flex items-center gap-0.5 tabular-nums shrink-0">
                          <Eye className="w-3 h-3" /> {formatCompactCount(views)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <BookmarkButton
                        article={{
                          id: article.id,
                          title: article.title,
                          slug: article.slug,
                          categorySlug: catSlug,
                          categoryName: catLabel,
                          imageUrl: image,
                          publishedAt: article.published_at,
                          readingTime: article.reading_time,
                        }}
                      />
                      <QuickShareButton title={article.title} href={href} />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      </SwipeableTabPanels>

      {/* Pagination Load More */}
      {remaining > 0 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + 8)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#D71920] text-[#D71920] bg-white hover:bg-[#D71920] hover:text-white text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
          >
            और खबरें लोड करें ({remaining} शेष)
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
