'use client';

import * as React from 'react';
import Link from 'next/link';
import { Clock, Eye, Flame } from 'lucide-react';
import { NewsImage } from '@/components/ui/news-image';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';
import { formatIstDate } from '@/lib/date';
import { formatCompactCount } from '@/lib/reels-utils';
import { SwipeableTabBar, SwipeableTabPanels } from '@/components/ui/swipeable-tabs';

export interface TrendingBoardItem {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  publishedAt?: string | null;
  views: number;
  readingTime?: number | null;
  categorySlug: string;
  categoryName: string;
  imageUrl: string;
}

interface TrendingBoardClientProps {
  items: TrendingBoardItem[];
  categories: Array<{ slug: string; label: string }>;
  serverNowMs: number;
}

type RangeKey = 'today' | '7d' | '30d' | 'all';

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string; ms: number | null }> = [
  { key: 'today', label: 'आज', ms: 24 * 60 * 60 * 1000 },
  { key: '7d', label: '7 दिन', ms: 7 * 24 * 60 * 60 * 1000 },
  { key: '30d', label: '30 दिन', ms: 30 * 24 * 60 * 60 * 1000 },
  { key: 'all', label: 'सभी', ms: null },
];
const RANGE_KEYS: RangeKey[] = RANGE_OPTIONS.map((r) => r.key);

export function TrendingBoardClient({
  items,
  categories,
  serverNowMs,
}: TrendingBoardClientProps) {
  const [range, setRange] = React.useState<RangeKey>('all');
  const [category, setCategory] = React.useState<string>('all');

  const categoryTabItems = React.useMemo(
    () => [
      { key: 'all', label: 'सभी सेक्शन' },
      ...categories.map((cat) => ({ key: cat.slug, label: cat.label })),
    ],
    [categories]
  );

  const filtered = React.useMemo(() => {
    const windowMs = RANGE_OPTIONS.find((r) => r.key === range)?.ms ?? null;
    return items.filter((item) => {
      if (category !== 'all' && item.categorySlug !== category) return false;
      if (windowMs !== null) {
        const ts = item.publishedAt ? new Date(item.publishedAt).getTime() : 0;
        if (!ts || serverNowMs - ts > windowMs) return false;
      }
      return true;
    });
  }, [items, range, category, serverNowMs]);

  const podium = filtered.slice(0, 3);
  const rest = filtered.slice(3, 30);

  return (
    <div className="space-y-6">
      {/* Controls: Swipeable Timeframe + Category Tabs (Clean White + Red Liquid UI) */}
      <div className="space-y-3 rounded-2xl bg-white border border-slate-200 p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <SwipeableTabBar<RangeKey>
            variant="pill"
            ariaLabel="ट्रेंडिंग समयसीमा"
            activeKey={range}
            onChange={setRange}
            items={RANGE_OPTIONS.map((opt) => ({ key: opt.key, label: opt.label }))}
            className="sm:w-auto"
          />
          <span className="text-[11px] font-bold text-slate-500 tabular-nums shrink-0">
            {filtered.length} लाइव ट्रेंडिंग खबरें
          </span>
        </div>

        <SwipeableTabBar<string>
          variant="compact"
          ariaLabel="ट्रेंडिंग श्रेणी फ़िल्टर"
          activeKey={category}
          onChange={setCategory}
          items={categoryTabItems}
        />
      </div>

      <SwipeableTabPanels<RangeKey>
        keys={RANGE_KEYS}
        activeKey={range}
        onChange={setRange}
        className="space-y-6"
      >
      {filtered.length === 0 ? (
        <EmptyStatePanel
          icon={Flame}
          title="इस समयसीमा में कोई ट्रेंडिंग खबर नहीं"
          description="पिछले 7 दिन या 'सभी' चुनकर ताज़ा रैंकिंग देखें।"
          primaryAction={{ label: 'होम न्यूज़ डेस्क', href: '/' }}
        />
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {podium.map((art, idx) => {
              const href = `/${art.categorySlug}/${art.slug}`;
              const rankBadge =
                idx === 0
                  ? 'bg-[#D71920] text-white'
                  : idx === 1
                    ? 'bg-white text-[#D71920] border border-red-200'
                    : 'bg-red-50 text-[#D71920] border border-red-200';
              return (
                <article
                  key={art.id}
                  className="group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:shadow-lg transition-shadow"
                >
                  <Link href={href} prefetch={false} className="relative block aspect-[16/10] bg-slate-100 overflow-hidden">
                    <NewsImage
                      src={art.imageUrl}
                      alt={art.title}
                      eager
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                    <span className={`absolute top-3 left-3 px-2.5 py-1 rounded-lg text-xs font-black shadow ${rankBadge}`}>
                      #{idx + 1} TRENDING
                    </span>
                  </Link>
                  <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                    <Link href={href} prefetch={false} className="space-y-1.5 block">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D71920]">
                        {art.categoryName}
                      </span>
                      <h2 className="text-sm sm:text-[15.5px] font-extrabold leading-snug text-[#171A21] group-hover:text-[#D71920] line-clamp-3">
                        {art.title}
                      </h2>
                    </Link>
                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1 text-[#D71920] tabular-nums">
                        <Eye className="w-3.5 h-3.5" /> {formatCompactCount(art.views)} व्यूज़
                      </span>
                      <div className="flex items-center gap-1">
                        <BookmarkButton
                          article={{
                            id: art.id,
                            title: art.title,
                            slug: art.slug,
                            categorySlug: art.categorySlug,
                            categoryName: art.categoryName,
                            imageUrl: art.imageUrl,
                            publishedAt: art.publishedAt,
                            readingTime: art.readingTime,
                          }}
                        />
                        <QuickShareButton title={art.title} href={href} />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Ranked List #4–#30 */}
          {rest.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-200 overflow-hidden">
              {rest.map((art, idx) => {
                const rank = idx + 4;
                const href = `/${art.categorySlug}/${art.slug}`;
                return (
                  <article
                    key={art.id}
                    className="group p-4 flex flex-col sm:flex-row gap-4 hover:bg-[#F7F8FA] transition-colors"
                  >
                    <Link
                      href={href}
                      prefetch={false}
                      className="relative w-full sm:w-44 aspect-[16/10] rounded-xl overflow-hidden shrink-0 bg-slate-100 block"
                    >
                      <NewsImage
                        src={art.imageUrl}
                        alt={art.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#D71920]/90 text-white text-[11px] font-black tabular-nums">
                        #{String(rank).padStart(2, '0')}
                      </span>
                    </Link>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <Link href={href} prefetch={false} className="space-y-1 block">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D71920]">
                          {art.categoryName}
                        </span>
                        <h3 className="text-[15px] sm:text-base font-extrabold leading-snug text-[#171A21] group-hover:text-[#D71920] line-clamp-2">
                          {art.title}
                        </h3>
                        {art.excerpt && (
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {art.excerpt}
                          </p>
                        )}
                      </Link>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-semibold">
                        <div className="flex items-center gap-3 text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {formatIstDate(art.publishedAt, true) || 'ताज़ा'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#D71920] tabular-nums font-bold">
                            <Eye className="w-3 h-3" /> {formatCompactCount(art.views)} व्यूज़
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <BookmarkButton
                            article={{
                              id: art.id,
                              title: art.title,
                              slug: art.slug,
                              categorySlug: art.categorySlug,
                              categoryName: art.categoryName,
                              imageUrl: art.imageUrl,
                              publishedAt: art.publishedAt,
                              readingTime: art.readingTime,
                            }}
                          />
                          <QuickShareButton title={art.title} href={href} />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
      </SwipeableTabPanels>
    </div>
  );
}
