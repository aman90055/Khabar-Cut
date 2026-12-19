'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Bookmark,
  History,
  Settings,
  Trash2,
  Clock,
  ArrowRight,
  MapPin,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  clearLocalHistory,
  getLocalBookmarks,
  getLocalHistory,
  getReaderPrefs,
  READER_STORE_EVENT,
  removeLocalBookmark,
  saveReaderPrefs,
  type ReaderArticleItem,
  type ReaderPrefs,
} from '@/lib/reader-store';
import { formatIstDate } from '@/lib/date';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';

interface StateOption {
  slug: string;
  name: string;
}

type HubTab = 'bookmarks' | 'history' | 'prefs';

const FONT_LABELS = ['छोटा (15px)', 'सामान्य (17px)', 'बड़ा (19px)', 'अतिरिक्त बड़ा (21px)'];

export function ReaderHubPanel({ states = [] }: { states?: StateOption[] }) {
  const [tab, setTab] = React.useState<HubTab>('bookmarks');
  const [bookmarks, setBookmarks] = React.useState<ReaderArticleItem[]>([]);
  const [history, setHistory] = React.useState<ReaderArticleItem[]>([]);
  const [prefs, setPrefs] = React.useState<ReaderPrefs>({});

  const syncAll = React.useCallback(() => {
    setBookmarks(getLocalBookmarks());
    setHistory(getLocalHistory());
    setPrefs(getReaderPrefs());
  }, []);

  React.useEffect(() => {
    const t = setTimeout(syncAll, 0);
    window.addEventListener(READER_STORE_EVENT, syncAll);
    window.addEventListener('storage', syncAll);
    return () => {
      clearTimeout(t);
      window.removeEventListener(READER_STORE_EVENT, syncAll);
      window.removeEventListener('storage', syncAll);
    };
  }, [syncAll]);

  const handleRemoveBookmark = (id: string) => {
    setBookmarks(removeLocalBookmark(id));
    toast.success('सहेजी खबर हटाई गई');
  };

  const handleClearHistory = () => {
    clearLocalHistory();
    setHistory([]);
    toast.success('रीडिंग हिस्ट्री साफ़ हो गई');
  };

  const handlePrefChange = (patch: Partial<ReaderPrefs>) => {
    const next = saveReaderPrefs(patch);
    setPrefs(next);
    toast.success('प्राथमिकता सहेजी गई');
  };

  const tabs: Array<{ key: HubTab; label: string; icon: typeof Bookmark; count?: number }> = [
    { key: 'bookmarks', label: 'सहेजी खबरें', icon: Bookmark, count: bookmarks.length },
    { key: 'history', label: 'पढ़ी हुई खबरें', icon: History, count: history.length },
    { key: 'prefs', label: 'रीडर प्राथमिकताएं', icon: Settings },
  ];

  return (
    <section
      aria-label="पाठक लाइब्रेरी"
      className="mt-8 rounded-3xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-5 sm:p-7 shadow-sm space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-4">
        <div>
          <p className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[#D71920]">
            Personal Reader Hub
          </p>
          <h2 className="text-xl font-black text-[#101A2C] dark:text-white mt-0.5">
            मेरी पाठक लाइब्रेरी
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="रीडर लाइब्रेरी टैब्स">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#101A2C] text-white border-[#101A2C] dark:bg-[#D71920] dark:border-[#D71920]'
                    : 'border-[#E2E6ED] dark:border-[#1F2D45] text-[#555E6C] dark:text-slate-300 hover:border-[#D71920]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[#F7F8FA] dark:bg-white/10 text-[#727B89]'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved Bookmarks Tab */}
      {tab === 'bookmarks' && (
        bookmarks.length === 0 ? (
          <EmptyStatePanel
            icon={Bookmark}
            title="इस डिवाइस पर अभी कोई खबर सहेजी नहीं गई है"
            description="किसी भी खबर कार्ड या लेख पर बने बुकमार्क बटन को दबाकर उसे बाद में पढ़ने के लिए सहेजें।"
            primaryAction={{ label: 'ट्रेंडिंग खबरें देखें', href: '/trending' }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bookmarks.map((item) => (
              <article
                key={item.id}
                className="flex gap-3 p-3.5 rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] hover:border-[#D71920] transition-colors"
              >
                {item.imageUrl && (
                  <Link href={`/${item.categorySlug}/${item.slug}`} prefetch={false} className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-24 h-20 object-cover rounded-xl bg-slate-200 dark:bg-slate-900"
                    />
                  </Link>
                )}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-extrabold text-[#D71920] uppercase tracking-wider">
                      {item.categoryName || item.categorySlug}
                    </span>
                    <Link href={`/${item.categorySlug}/${item.slug}`} prefetch={false}>
                      <h3 className="text-sm font-bold text-[#101A2C] dark:text-white line-clamp-2 hover:text-[#D71920] leading-snug mt-0.5">
                        {item.title}
                      </h3>
                    </Link>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 text-[11px] text-[#727B89]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatIstDate(item.publishedAt, true)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveBookmark(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#727B89] hover:text-[#D71920] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> हटाएं
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {/* Reading History Tab */}
      {tab === 'history' && (
        history.length === 0 ? (
          <EmptyStatePanel
            icon={History}
            title="रीडिंग हिस्ट्री अभी खाली है"
            description="जो खबरें आप पढ़ेंगे, वे तुरंत वापसी के लिए यहाँ सुरक्षित दिखेंगी।"
            primaryAction={{ label: 'ताज़ा खबरें पढ़ें', href: '/' }}
          />
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClearHistory}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] text-xs font-bold text-[#727B89] hover:text-[#D71920] hover:border-[#D71920] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> पूरी हिस्ट्री साफ़ करें
              </button>
            </div>
            <div className="divide-y divide-[#E2E6ED] dark:divide-[#1F2D45] rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] overflow-hidden">
              {history.map((item) => (
                <Link
                  key={item.id}
                  href={`/${item.categorySlug}/${item.slug}`}
                  prefetch={false}
                  className="flex items-center justify-between gap-4 p-4 bg-[#F7F8FA] dark:bg-[#0B1220] hover:bg-white dark:hover:bg-[#142238] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold text-[#D71920] uppercase tracking-wider">
                      {item.categoryName || item.categorySlug}
                    </p>
                    <h3 className="text-sm font-bold text-[#101A2C] dark:text-white line-clamp-1 mt-0.5">
                      {item.title}
                    </h3>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#727B89] shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        )
      )}

      {/* Reader Preferences Tab */}
      {tab === 'prefs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] p-5 space-y-3">
            <label className="text-xs font-extrabold text-[#101A2C] dark:text-white flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#D71920]" /> पसंदीदा राज्य (Preferred State)
            </label>
            <select
              value={prefs.preferredState || ''}
              onChange={(e) => handlePrefChange({ preferredState: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] text-sm text-[#101A2C] dark:text-white focus:outline-none focus:border-[#D71920]"
            >
              <option value="">राज्य चुनें...</option>
              {states.map((st) => (
                <option key={st.slug} value={st.slug}>
                  {st.name}
                </option>
              ))}
            </select>
            {prefs.preferredState && (
              <Link
                href={`/states/${encodeURIComponent(prefs.preferredState)}`}
                prefetch={false}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#D71920] hover:underline"
              >
                मेरे राज्य की खबरें खोलें <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <div className="rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] p-5 space-y-3">
            <p className="text-xs font-extrabold text-[#101A2C] dark:text-white">
              आर्टिकल पढ़ने का पसंदीदा फ़ॉन्ट साइज़
            </p>
            <div className="grid grid-cols-2 gap-2">
              {FONT_LABELS.map((label, idx) => {
                const active = (prefs.fontSizeStep ?? 1) === idx;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handlePrefChange({ fontSizeStep: idx })}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#101A2C] text-white border-[#101A2C] dark:bg-[#D71920] dark:border-[#D71920]'
                        : 'bg-white dark:bg-[#101A2C] border-[#E2E6ED] dark:border-[#1F2D45] text-[#555E6C] dark:text-slate-300 hover:border-[#D71920]'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    {label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#727B89]">
              यह सेटिंग आपके इसी ब्राउज़र में सुरक्षित सहेजी जाती है।
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
