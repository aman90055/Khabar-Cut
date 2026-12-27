'use client';

import * as React from 'react';
import Link from 'next/link';
import { Bookmark, Clock, Search, Trash2, X, Newspaper, ArrowRight } from 'lucide-react';
import {
  clearLocalHistory,
  getLocalBookmarks,
  getLocalHistory,
  READER_STORE_EVENT,
  removeLocalBookmark,
  type ReaderArticleItem,
} from '@/lib/reader-store';
import { NewsImage } from '@/components/ui/news-image';
import { QuickShareButton } from '@/components/public/article-actions-mini';
import { getCategoryLabel } from '@/lib/category-labels';
import { formatIstDate } from '@/lib/date';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=480&q=75';

export function SavedArticlesClient() {
  const [bookmarks, setBookmarks] = React.useState<ReaderArticleItem[]>([]);
  const [history, setHistory] = React.useState<ReaderArticleItem[]>([]);
  const [tab, setTab] = React.useState<'saved' | 'history'>('saved');
  const [query, setQuery] = React.useState('');
  const [confirmClear, setConfirmClear] = React.useState(false);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const sync = () => {
      setBookmarks(getLocalBookmarks());
      setHistory(getLocalHistory());
      setReady(true);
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

  const baseList = tab === 'saved' ? bookmarks : history;
  const trimmed = query.trim().toLowerCase();
  const visibleList = React.useMemo(() => {
    if (!trimmed) return baseList;
    return baseList.filter(
      (item) =>
        item.title.toLowerCase().includes(trimmed) ||
        (item.categoryName || '').toLowerCase().includes(trimmed) ||
        (item.categorySlug || '').toLowerCase().includes(trimmed)
    );
  }, [baseList, trimmed]);

  const handleClearHistory = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    clearLocalHistory();
    setConfirmClear(false);
  };

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 py-8 sm:py-10 bg-white min-h-[70vh]">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-[#D71920] pb-4 mb-6">
        <div>
          <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#D71920] mb-0.5">
            Personal Reading Desk
          </span>
          <h1 className="text-2xl sm:text-3xl font-black text-[#171A21] tracking-tight">
            मेरी सहेजी खबरें
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-1">
            आपकी बुकमार्क की गई और हाल में पढ़ी गई सभी खबरें एक जगह
          </p>
        </div>

        <Link
          href="/trending"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D71920] hover:text-[#AE1218] shrink-0"
        >
          ट्रेंडिंग खबरें देखें <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTab('saved');
              setConfirmClear(false);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
              tab === 'saved'
                ? 'bg-[#D71920] text-white shadow-sm'
                : 'bg-[#F7F8FA] text-[#64748B] border border-[#E2E6ED] hover:text-[#171A21]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            सहेजी गई ({bookmarks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
              tab === 'history'
                ? 'bg-[#D71920] text-white shadow-sm'
                : 'bg-[#F7F8FA] text-[#64748B] border border-[#E2E6ED] hover:text-[#171A21]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            हाल में पढ़ी ({history.length})
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="खबर खोजें..."
              aria-label="सहेजी खबरों में खोजें"
              className="w-full h-9 pl-9 pr-8 rounded-full border border-[#E2E6ED] bg-[#F7F8FA] focus:bg-white focus:border-[#D71920] text-xs font-medium text-[#171A21] placeholder:text-[#94A3B8] outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="खोज साफ़ करें"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#D71920] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {tab === 'history' && history.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className={`inline-flex items-center gap-1 h-9 px-3 rounded-full text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                confirmClear
                  ? 'bg-[#D71920] border-[#D71920] text-white'
                  : 'bg-white border-[#E2E6ED] text-[#64748B] hover:border-[#D71920] hover:text-[#D71920]'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmClear ? 'पक्का हटाएं?' : 'साफ़ करें'}
            </button>
          )}
        </div>
      </div>

      {/* Loading skeleton */}
      {!ready ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl skeleton border border-[#E2E6ED]" />
          ))}
        </div>
      ) : visibleList.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E6ED] bg-[#F7F8FA] p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#D71920]/10 text-[#D71920] flex items-center justify-center mx-auto">
            {tab === 'saved' ? <Bookmark className="w-6 h-6" /> : <Newspaper className="w-6 h-6" />}
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-[#171A21]">
              {trimmed
                ? 'खोज से मेल खाने वाली कोई खबर नहीं मिली'
                : tab === 'saved'
                ? 'अभी कोई खबर सहेजी नहीं गई है'
                : 'आपका पठन इतिहास अभी खाली है'}
            </h2>
            <p className="text-xs text-[#64748B] max-w-md mx-auto">
              {tab === 'saved'
                ? 'किसी भी खबर कार्ड पर बुकमार्क आइकन दबाएं — वह तुरंत यहाँ ऑफ़लाइन पढ़ने के लिए सहेजी जाएगी।'
                : 'खबरें पढ़ते ही वे यहाँ अपने आप जुड़ जाएंगी ताकि आप दोबारा आसानी से खोल सकें।'}
            </p>
          </div>
          <Link
            href="/"
            prefetch={false}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition-colors"
          >
            ताज़ा खबरें पढ़ें <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {visibleList.map((item) => {
            const catSlug = item.categorySlug || 'national';
            const catLabel = getCategoryLabel(catSlug, item.categoryName || undefined);
            const href = `/${catSlug}/${item.slug}`;
            return (
              <article
                key={`${tab}-${item.id}`}
                className="group rounded-xl border border-[#E2E6ED] bg-white hover:border-[#D71920]/60 hover:shadow-md transition-all p-3 flex gap-3.5"
              >
                <Link
                  href={href}
                  prefetch={false}
                  className="w-24 sm:w-28 aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 shrink-0 block"
                >
                  <NewsImage
                    src={item.imageUrl || FALLBACK_IMG}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </Link>

                <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                  <Link href={href} prefetch={false} className="block space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D71920] block">
                      {catLabel}
                    </span>
                    <h2 className="text-sm font-bold text-[#171A21] group-hover:text-[#D71920] line-clamp-2 leading-snug transition-colors">
                      {item.title}
                    </h2>
                  </Link>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[#64748B] truncate">
                      {formatIstDate(item.publishedAt || undefined, true)}
                      {item.readingTime ? ` · ${item.readingTime} मि.` : ''}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <QuickShareButton title={item.title} href={href} />
                      {tab === 'saved' && (
                        <button
                          type="button"
                          onClick={() => removeLocalBookmark(item.id)}
                          aria-label="सूची से हटाएं"
                          className="h-7 w-7 inline-flex items-center justify-center rounded-lg border border-[#E2E6ED] bg-white text-[#64748B] hover:border-[#D71920] hover:text-[#D71920] transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
