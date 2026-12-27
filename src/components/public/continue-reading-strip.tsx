'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bookmark, Clock, Trash2, X } from 'lucide-react';
import {
  clearLocalHistory,
  getLocalBookmarks,
  getLocalHistory,
  READER_STORE_EVENT,
  removeLocalBookmark,
  type ReaderArticleItem,
} from '@/lib/reader-store';
import { NewsImage } from '@/components/ui/news-image';
import { getCategoryLabel } from '@/lib/category-labels';

export function ContinueReadingStrip() {
  const [bookmarks, setBookmarks] = React.useState<ReaderArticleItem[]>([]);
  const [history, setHistory] = React.useState<ReaderArticleItem[]>([]);
  const [tab, setTab] = React.useState<'saved' | 'history'>('saved');

  React.useEffect(() => {
    const sync = () => {
      const bm = getLocalBookmarks();
      const hi = getLocalHistory();
      setBookmarks(bm);
      setHistory(hi);
      if (bm.length === 0 && hi.length > 0) setTab('history');
    };
    const t = setTimeout(sync, 0);
    window.addEventListener(READER_STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener(READER_STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (bookmarks.length === 0 && history.length === 0) return null;

  const activeList = tab === 'saved' ? bookmarks : history;

  return (
    <section
      aria-label="Your reading queue"
      className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {bookmarks.length > 0 && (
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                tab === 'saved'
                  ? 'bg-[#D71920] text-white'
                  : 'bg-[#F7F8FA] text-[#64748B] hover:text-[#171A21]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" /> सहेजी गई ({bookmarks.length})
            </button>
          )}
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                tab === 'history'
                  ? 'bg-[#D71920] text-white'
                  : 'bg-[#F7F8FA] text-[#64748B] hover:text-[#171A21]'
              }`}
            >
              <Clock className="w-3.5 h-3.5" /> हाल में पढ़ी ({history.length})
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/saved"
            prefetch={false}
            className="text-[11px] font-bold text-[#D71920] hover:underline"
          >
            सभी देखें →
          </Link>
          {tab === 'history' && history.length > 0 && (
            <button
              type="button"
              onClick={clearLocalHistory}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-[#D71920] cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> साफ़ करें
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
        {activeList.slice(0, 8).map((item) => (
          <div
            key={item.id}
            className="relative group w-[235px] sm:w-[260px] shrink-0 rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] p-2.5 flex gap-2.5 items-start"
          >
            <Link
              href={`/${item.categorySlug || 'national'}/${item.slug}`}
              prefetch={false}
              className="flex gap-2.5 items-start min-w-0 flex-1"
            >
              <div className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-slate-100">
                <NewsImage
                  src={
                    item.imageUrl ||
                    'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=240&q=70'
                  }
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[9.5px] font-extrabold uppercase tracking-wide text-[#D71920] block">
                  {getCategoryLabel(item.categorySlug, item.categoryName || undefined)}
                </span>
                <p className="text-xs font-bold text-[#101A2C] dark:text-slate-100 line-clamp-2 leading-snug mt-0.5 group-hover:text-[#D71920] transition-colors">
                  {item.title}
                </p>
              </div>
            </Link>
            {tab === 'saved' && (
              <button
                type="button"
                onClick={() => removeLocalBookmark(item.id)}
                aria-label="हटाएं"
                className="p-1 rounded-md text-slate-400 hover:text-[#D71920] shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
