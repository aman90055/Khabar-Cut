'use client';

import * as React from 'react';
import Link from 'next/link';
import { Clock, Eye, LayoutGrid, List, Search, ChevronDown, Newspaper, User } from 'lucide-react';
import { NewsImage } from '@/components/ui/news-image';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';
import { formatIstDate } from '@/lib/date';
import { formatCompactCount } from '@/lib/reels-utils';

export interface CategoryFeedItem {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  publishedAt?: string | null;
  views: number;
  readingTime?: number | null;
  authorName: string;
  categorySlug: string;
  categoryName: string;
  imageUrl: string;
  imageAlt: string;
}

interface CategoryFeedClientProps {
  items: CategoryFeedItem[];
  categoryName: string;
}

type SortMode = 'latest' | 'popular' | 'long';

export function CategoryFeedClient({ items, categoryName }: CategoryFeedClientProps) {
  const [sort, setSort] = React.useState<SortMode>('latest');
  const [layout, setLayout] = React.useState<'grid' | 'list'>('grid');
  const [query, setQuery] = React.useState('');
  const [visibleCount, setVisibleCount] = React.useState(12);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter((a) =>
          `${a.title} ${a.excerpt || ''} ${a.authorName}`.toLowerCase().includes(q)
        )
      : items;

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sort === 'popular') {
        return b.views - a.views || new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime();
      }
      if (sort === 'long') {
        return (b.readingTime || 0) - (a.readingTime || 0) || b.views - a.views;
      }
      return new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime();
    });
    return sorted;
  }, [items, query, sort]);

  if (items.length === 0) {
    return (
      <EmptyStatePanel
        icon={Newspaper}
        kicker="Category Desk"
        title={`${categoryName} में अभी कोई प्रकाशित खबर नहीं`}
        description="हमारी संपादकीय टीम इस सेक्शन की ताज़ा रिपोर्ट तैयार कर रही है। तब तक ट्रेंडिंग या मुख्य खबरें पढ़ें।"
        primaryAction={{ label: 'ट्रेंडिंग खबरें देखें', href: '/trending' }}
        secondaryAction={{ label: 'होमपेज पर जाएँ', href: '/' }}
      />
    );
  }

  const isDefaultView = sort === 'latest' && !query.trim();
  const lead = isDefaultView ? filtered[0] : null;
  const rest = isDefaultView ? filtered.slice(1) : filtered;
  const shown = rest.slice(0, visibleCount);
  const remaining = rest.length - shown.length;

  return (
    <div className="space-y-6">
      {/* Lead Editorial Story */}
      {lead && (
        <article className="group bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-2xl overflow-hidden shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
            <Link
              href={`/${lead.categorySlug}/${lead.slug}`}
              prefetch={false}
              className="md:col-span-7 block aspect-[16/10] md:aspect-auto md:min-h-[260px] overflow-hidden bg-[#ECEFF4] dark:bg-slate-900"
            >
              <NewsImage
                src={lead.imageUrl}
                alt={lead.imageAlt}
                priority
                className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-500"
              />
            </Link>
            <div className="md:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-4">
              <Link href={`/${lead.categorySlug}/${lead.slug}`} prefetch={false} className="space-y-2.5 block">
                <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.12em]">
                  <span className="px-2 py-0.5 rounded bg-[#D71920] text-white">प्रमुख रिपोर्ट</span>
                  {lead.readingTime ? (
                    <span className="text-[#727B89] dark:text-slate-400 normal-case font-semibold">
                      {lead.readingTime} मिनट पढ़ें
                    </span>
                  ) : null}
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold leading-[1.3] text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors text-balance">
                  {lead.title}
                </h2>
                {lead.excerpt && (
                  <p className="text-xs sm:text-sm text-[#727B89] dark:text-slate-300 leading-relaxed line-clamp-3">
                    {lead.excerpt}
                  </p>
                )}
              </Link>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E2E6ED] dark:border-[#1F2D45]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#727B89] dark:text-slate-400 font-medium">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#101A2C] dark:text-slate-200">
                    <User className="w-3 h-3 text-[#D71920]" /> {lead.authorName}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {formatIstDate(lead.publishedAt, true)}
                  </span>
                  {lead.views > 0 && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Eye className="w-3 h-3" /> {formatCompactCount(lead.views)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <BookmarkButton
                    article={{
                      id: lead.id,
                      title: lead.title,
                      slug: lead.slug,
                      categorySlug: lead.categorySlug,
                      categoryName: lead.categoryName,
                      imageUrl: lead.imageUrl,
                      publishedAt: lead.publishedAt,
                      readingTime: lead.readingTime,
                    }}
                  />
                  <QuickShareButton title={lead.title} href={`/${lead.categorySlug}/${lead.slug}`} />
                </div>
              </div>
            </div>
          </div>
        </article>
      )}

      {/* Filter & Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] p-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(12);
            }}
            placeholder={`${categoryName} में खोजें…`}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E2E6ED] dark:border-[#24344F] text-[#101A2C] dark:text-slate-100 focus:outline-none focus:border-[#D71920]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-[#F7F8FA] dark:bg-[#0B1220] p-0.5 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45]">
            {(
              [
                { id: 'latest', label: 'ताज़ा' },
                { id: 'popular', label: 'लोकप्रिय' },
                { id: 'long', label: 'विस्तृत' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSort(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  sort === opt.id
                    ? 'bg-[#101A2C] text-white dark:bg-[#D71920]'
                    : 'text-[#727B89] dark:text-slate-300 hover:text-[#101A2C] dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] p-0.5">
            <button
              type="button"
              onClick={() => setLayout('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-md cursor-pointer ${
                layout === 'grid'
                  ? 'bg-[#101A2C] text-white dark:bg-[#D71920]'
                  : 'text-[#727B89]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLayout('list')}
              aria-label="List view"
              className={`p-1.5 rounded-md cursor-pointer ${
                layout === 'list'
                  ? 'bg-[#101A2C] text-white dark:bg-[#D71920]'
                  : 'text-[#727B89]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Articles Feed */}
      {shown.length === 0 ? (
        <EmptyStatePanel
          icon={Search}
          title="इस खोज से कोई खबर नहीं मिली"
          description="कोई अन्य शब्द आज़माएं या फ़िल्टर हटाकर सभी खबरें देखें।"
        />
      ) : layout === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {shown.map((article) => {
            const href = `/${article.categorySlug}/${article.slug}`;
            return (
              <article
                key={article.id}
                className="group bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                <Link
                  href={href}
                  prefetch={false}
                  className="block aspect-[16/10] bg-[#ECEFF4] dark:bg-slate-900 overflow-hidden"
                >
                  <NewsImage
                    src={article.imageUrl}
                    alt={article.imageAlt}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </Link>
                <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                  <Link href={href} prefetch={false} className="space-y-1.5 block">
                    <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider">
                      <span className="text-[#D71920]">{article.categoryName}</span>
                      {article.readingTime ? (
                        <span className="text-[#727B89] dark:text-slate-400 normal-case font-semibold">
                          · {article.readingTime} मि.
                        </span>
                      ) : null}
                    </div>
                    <h3 className="text-[15px] font-bold leading-snug text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors line-clamp-2">
                      {article.title}
                    </h3>
                    {article.excerpt && (
                      <p className="text-xs text-[#727B89] dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {article.excerpt}
                      </p>
                    )}
                  </Link>
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#E2E6ED] dark:border-[#1F2D45] text-[10.5px] text-[#727B89] dark:text-slate-400 font-medium">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="truncate">{formatIstDate(article.publishedAt, true)}</span>
                      {article.views > 0 && (
                        <span className="inline-flex items-center gap-0.5 tabular-nums shrink-0">
                          <Eye className="w-3 h-3" /> {formatCompactCount(article.views)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <BookmarkButton
                        article={{
                          id: article.id,
                          title: article.title,
                          slug: article.slug,
                          categorySlug: article.categorySlug,
                          categoryName: article.categoryName,
                          imageUrl: article.imageUrl,
                          publishedAt: article.publishedAt,
                          readingTime: article.readingTime,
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
        <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl divide-y divide-[#E2E6ED] dark:divide-[#1F2D45] overflow-hidden">
          {shown.map((article) => {
            const href = `/${article.categorySlug}/${article.slug}`;
            return (
              <article
                key={article.id}
                className="group p-4 flex flex-col sm:flex-row gap-4 hover:bg-[#F7F8FA] dark:hover:bg-white/[0.03] transition-colors"
              >
                <Link
                  href={href}
                  prefetch={false}
                  className="w-full sm:w-44 aspect-[16/10] rounded-lg overflow-hidden shrink-0 bg-[#ECEFF4] dark:bg-slate-900 block"
                >
                  <NewsImage
                    src={article.imageUrl}
                    alt={article.imageAlt}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </Link>
                <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                  <Link href={href} prefetch={false} className="space-y-1 block">
                    <h3 className="text-[15px] sm:text-base font-bold text-[#101A2C] dark:text-white group-hover:text-[#D71920] line-clamp-2 leading-snug">
                      {article.title}
                    </h3>
                    {article.excerpt && (
                      <p className="text-xs text-[#727B89] dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {article.excerpt}
                      </p>
                    )}
                  </Link>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#727B89] dark:text-slate-400">
                    <div className="flex items-center gap-3">
                      <span>{article.authorName}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {formatIstDate(article.publishedAt, true)}
                      </span>
                      {article.views > 0 && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Eye className="w-3 h-3" /> {formatCompactCount(article.views)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <BookmarkButton
                        article={{
                          id: article.id,
                          title: article.title,
                          slug: article.slug,
                          categorySlug: article.categorySlug,
                          categoryName: article.categoryName,
                          imageUrl: article.imageUrl,
                          publishedAt: article.publishedAt,
                          readingTime: article.readingTime,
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

      {remaining > 0 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleCount((n) => n + 12)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-[#101A2C] dark:border-[#C8A45D] text-[#101A2C] dark:text-[#C8A45D] hover:bg-[#101A2C] hover:text-white dark:hover:bg-[#C8A45D] dark:hover:text-[#101A2C] text-xs font-extrabold transition-colors cursor-pointer"
          >
            और खबरें देखें ({remaining} शेष) <ChevronDown className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
