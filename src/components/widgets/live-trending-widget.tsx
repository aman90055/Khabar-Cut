'use client';

import * as React from 'react';
import Link from 'next/link';
import { TrendingUp, Eye, RefreshCw } from 'lucide-react';
import { formatCompactCount } from '@/lib/reels-utils';
import { getCategoryLabel } from '@/lib/category-labels';

export interface LiveTrendingArticle {
  id: string;
  title: string;
  slug: string;
  views?: number;
  view_count?: number;
  category?: { name?: string; slug?: string } | null;
}

export function LiveTrendingWidget({
  initialArticles,
}: {
  initialArticles: LiveTrendingArticle[];
}) {
  const [articles, setArticles] = React.useState<LiveTrendingArticle[]>(initialArticles);
  const [mode, setMode] = React.useState<'trending' | 'most-read'>('trending');
  const [refreshing, setRefreshing] = React.useState(false);

  const displayed = React.useMemo(() => {
    if (mode === 'most-read') {
      return [...articles]
        .sort((a, b) => (b.views ?? b.view_count ?? 0) - (a.views ?? a.view_count ?? 0))
        .slice(0, 5);
    }
    return articles.slice(0, 5);
  }, [articles, mode]);

  const fetchLive = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/public/trending?limit=12', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json?.trending) && json.trending.length > 0) {
        setArticles(json.trending);
      }
    } catch {
      // Keep SSR items cleanly on network blip
    } finally {
      setRefreshing(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    const syncQuietly = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetch('/api/public/trending?limit=12', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (active && Array.isArray(json?.trending) && json.trending.length > 0) {
            setArticles(json.trending);
          }
        })
        .catch(() => {});
    };
    // Skip redundant mount fetch when SSR already delivered fresh articles
    const firstTimer = initialArticles.length === 0 ? setTimeout(syncQuietly, 0) : null;
    const interval = setInterval(syncQuietly, 90_000);
    return () => {
      active = false;
      if (firstTimer) clearTimeout(firstTimer);
      clearInterval(interval);
    };
  }, [initialArticles.length]);

  return (
    <div className="rounded-xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] p-5 shadow-sm">
      <div className="flex items-center justify-between border-b-2 border-[#101A2C] dark:border-[#C8A45D] pb-2.5 mb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#D71920]" />
          <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#101A2C] dark:text-white">
            ट्रेंडिंग नाउ
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchLive()}
            disabled={refreshing}
            className="p-1 rounded text-[#727B89] hover:text-[#D71920] cursor-pointer disabled:opacity-50"
            aria-label="ट्रेंडिंग रिफ्रेश करें"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/trending"
            prefetch={false}
            className="text-[11px] font-bold text-[#D71920] hover:underline"
          >
            सभी →
          </Link>
        </div>
      </div>

      {/* Period / Ranking Tabs */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F7F8FA] dark:bg-white/5 mb-3.5 border border-[#E2E6ED] dark:border-[#1F2D45]">
        <button
          type="button"
          onClick={() => setMode('trending')}
          className={`py-1.5 text-[11px] font-bold rounded-md transition-colors cursor-pointer ${
            mode === 'trending'
              ? 'bg-[#D71920] text-white dark:bg-[#D71920]'
              : 'text-[#727B89] dark:text-slate-300 hover:text-[#101A2C] dark:hover:text-white'
          }`}
        >
          ताज़ा ट्रेंडिंग
        </button>
        <button
          type="button"
          onClick={() => setMode('most-read')}
          className={`py-1.5 text-[11px] font-bold rounded-md transition-colors cursor-pointer ${
            mode === 'most-read'
              ? 'bg-[#D71920] text-white dark:bg-[#D71920]'
              : 'text-[#727B89] dark:text-slate-300 hover:text-[#101A2C] dark:hover:text-white'
          }`}
        >
          सर्वाधिक पढ़ी
        </button>
      </div>

      <div className="divide-y divide-[#E2E6ED] dark:divide-[#1F2D45]">
        {displayed.map((art, i) => {
          const catSlug = art.category?.slug || 'national';
          const views = art.views ?? art.view_count ?? 0;
          return (
            <Link
              key={art.id}
              href={`/${catSlug}/${art.slug}`}
              prefetch={false}
              className="group flex items-start gap-3 py-3 first:pt-0 last:pb-0"
            >
              <span className="text-xl font-extrabold text-[#CBD3DE] dark:text-white/20 group-hover:text-[#D71920] tabular-nums leading-none w-6 shrink-0 pt-0.5 transition-colors">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <h4 className="text-[13px] font-bold text-[#171A21] dark:text-slate-100 group-hover:text-[#D71920] line-clamp-2 leading-snug">
                  {art.title}
                </h4>
                <div className="flex items-center justify-between gap-2 mt-1 text-[10.5px] text-[#727B89] dark:text-slate-400 font-medium">
                  <span className="text-[#D71920] font-semibold">
                    {getCategoryLabel(catSlug, art.category?.name)}
                  </span>
                  {views > 0 && (
                    <span className="flex items-center gap-1 tabular-nums">
                      <Eye className="w-3 h-3" /> {formatCompactCount(views)}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
