'use client';

import * as React from 'react';
import Link from 'next/link';
import { Brain, Cpu, RefreshCw, ChevronRight, Eye } from 'lucide-react';
import { formatIstDate, formatRelativeIst } from '@/lib/date';
import { formatCompactCount } from '@/lib/reels-utils';
import { getCategoryLabel } from '@/lib/category-labels';

export interface RecommendedArticle {
  id: string;
  title: string;
  slug: string;
  published_at?: string | Date | null;
  views?: number;
  category?: { name?: string; slug?: string } | null;
}

export function AIRecommendations({
  initialItems = [],
}: {
  initialItems?: RecommendedArticle[];
}) {
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [loading, setLoading] = React.useState(false);
  const [items, setItems] = React.useState<RecommendedArticle[]>(initialItems);
  const [rotated, setRotated] = React.useState(0);

  const applyRecommendations = React.useCallback((pool: RecommendedArticle[], shuffle: boolean) => {
    if (pool.length === 0) return;
    if (shuffle) {
      setRotated((prev) => {
        const nextOffset = (prev + 3) % pool.length;
        const picked: RecommendedArticle[] = [];
        for (let i = 0; i < Math.min(3, pool.length); i++) {
          picked.push(pool[(nextOffset + i) % pool.length]);
        }
        setItems(picked);
        return nextOffset;
      });
    } else {
      setItems(pool.slice(0, 3));
    }
  }, []);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/public/trending?limit=15', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      const pool: RecommendedArticle[] =
        Array.isArray(json?.recommended) && json.recommended.length > 0
          ? json.recommended
          : Array.isArray(json?.trending)
          ? json.trending
          : [];
      applyRecommendations(pool, true);
    } catch {
      // keep existing items on transient network glitch
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    let active = true;
    fetch('/api/public/trending?limit=15', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json) return;
        const pool: RecommendedArticle[] =
          Array.isArray(json?.recommended) && json.recommended.length > 0
            ? json.recommended
            : Array.isArray(json?.trending)
            ? json.trending
            : [];
        applyRecommendations(pool, false);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyRecommendations]);

  return (
    <div className="w-full bg-[#D71920] text-white rounded-xl p-5 shadow-sm border border-[#1F2D45]">
      <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-[#C8A45D]" />
          <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-white">
            संपादकीय चयन व सुझाव
          </span>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={loading}
          className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
          title="नई खबरें लोड करें"
          aria-label="रिकमेंडेशन रिफ्रेश करें"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="space-y-3">
        {items.slice(0, 3).map((item) => {
          const catSlug = item.category?.slug || 'national';
          const href = `/${catSlug}/${item.slug}`;
          const views = Number(item.views ?? 0);
          const timeLabel = mounted
            ? formatRelativeIst(item.published_at) || formatIstDate(item.published_at, true)
            : formatIstDate(item.published_at, true);
          return (
            <div
              key={`${item.id}-${rotated}`}
              className="p-3 rounded-lg bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] transition-colors group"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-extrabold uppercase text-[#C8A45D] tracking-wide">
                  {getCategoryLabel(catSlug, item.category?.name)}
                </span>
                {views > 0 && (
                  <span className="text-[10px] font-semibold text-slate-300 flex items-center gap-1 tabular-nums">
                    <Eye className="w-2.5 h-2.5" /> {formatCompactCount(views)}
                  </span>
                )}
              </div>
              <Link
                href={href}
                prefetch={false}
                className="text-xs font-bold leading-snug text-white group-hover:text-[#C8A45D] transition-colors line-clamp-2 block"
              >
                {item.title}
              </Link>
              <p className="text-[10px] text-slate-400 font-medium mt-1">
                {timeLabel || 'ताज़ा अपडेट'}
              </p>
            </div>
          );
        })}
      </div>

      <div className="border-t border-white/10 mt-4 pt-3 flex items-center justify-between text-[10px] font-semibold text-slate-400">
        <span className="flex items-center gap-1">
          <Cpu className="w-3.5 h-3.5 text-[#C8A45D]" />
          Live Feed Engine
        </span>
        <Link
          href="/trending"
          prefetch={false}
          className="text-[#C8A45D] hover:underline flex items-center gap-0.5"
        >
          लाइव ट्रेंडिंग <ChevronRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
