'use client';

import * as React from 'react';
import Link from 'next/link';
import { Flame, X, ArrowUpRight, Eye } from 'lucide-react';
import { formatCompactCount } from '@/lib/reels-utils';
import { Portal } from '@/components/ui/portal';

interface TopTenArticle {
  id: string;
  title: string;
  slug: string;
  views?: number;
  view_count?: number;
  category?: { name?: string; slug?: string } | null;
}

export function TopTenDrawer({ articles: initialArticles }: { articles: TopTenArticle[] }) {
  const [open, setOpen] = React.useState(false);
  const [articles, setArticles] = React.useState<TopTenArticle[]>(initialArticles);

  React.useEffect(() => {
    if (!open) return;
    fetch('/api/public/trending?limit=10', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (Array.isArray(json?.trending) && json.trending.length > 0) {
          setArticles(json.trending);
        }
      })
      .catch(() => {});
  }, [open]);

  if (!articles || articles.length === 0) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Top 10 Trending News"
        className="hidden xl:flex fixed right-0 top-1/2 -translate-y-1/2 z-30 bg-slate-900 hover:bg-[#D90429] text-white flex-col items-center py-4 px-2 rounded-l-xl shadow-2xl border border-slate-700 border-r-0 cursor-pointer transition-colors group"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-red-500 group-hover:bg-white mb-2 animate-pulse" />
        <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-black tracking-widest uppercase">
          TOP 10 NEWS
        </span>
      </button>

      {open && (
        <Portal lockScroll onEscape={() => setOpen(false)}>
          <div
            className="fixed inset-0 z-[9000] bg-black/60 backdrop-blur-sm flex justify-end"
            onClick={() => setOpen(false)}
          >
          <div
            className="w-full max-w-md bg-white dark:bg-slate-950 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-[#D90429] text-white">
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 fill-white" />
                <div>
                  <h3 className="text-base font-black">टॉप 10 ट्रेंडिंग खबरें</h3>
                  <p className="text-[11px] text-rose-100">अभी सबसे ज्यादा पढ़ी जा रही बड़ी खबरें</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {articles.slice(0, 10).map((art, i) => {
                const catSlug = art.category?.slug || 'national';
                const href = `/${catSlug}/${art.slug}`;
                const views = art.views ?? art.view_count ?? 0;

                return (
                  <Link
                    key={art.id}
                    href={href}
                    prefetch={false}
                    onClick={() => setOpen(false)}
                    className="group flex items-start gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-[#D90429]/40 hover:bg-rose-50/40 dark:hover:bg-slate-900 transition-all"
                  >
                    <span className="w-7 h-7 rounded-lg bg-slate-900 dark:bg-slate-800 group-hover:bg-[#D90429] text-white text-xs font-black flex items-center justify-center shrink-0 transition-colors">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#D90429]">
                        <span>{art.category?.name || 'भारत'}</span>
                        {views > 0 && (
                          <span className="text-slate-400 flex items-center gap-0.5">
                            <Eye className="w-3 h-3" /> {formatCompactCount(views)}
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white line-clamp-2 group-hover:text-[#D90429] transition-colors">
                        {art.title}
                      </h4>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#D90429] shrink-0 mt-1" />
                  </Link>
                );
              })}
            </div>
          </div>
          </div>
        </Portal>
      )}
    </>
  );
}
