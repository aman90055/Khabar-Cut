'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  X,
  Loader2,
  Clock,
  Flame,
  History,
  Trash2,
  SlidersHorizontal,
  Eye,
  ChevronRight,
} from 'lucide-react';
import { useDebounce } from '@/hooks/use-debounce';
import { formatIstDate } from '@/lib/date';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';

export interface SearchCategoryChip {
  slug: string;
  label: string;
}

interface SearchResultItem {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  publishedAt?: string | null;
  views: number;
  readingTime?: number | null;
  categorySlug: string;
  categoryName: string;
  authorName: string;
  imageUrl: string;
  imageAlt: string;
}

type DateRange = 'all' | 'today' | '7d' | '30d';
type SortMode = 'latest' | 'views';

const RECENT_KEY = 'kc_recent_searches_v1';
const MAX_RECENT = 8;

const DATE_RANGES: Array<{ value: DateRange; label: string }> = [
  { value: 'all', label: 'सभी समय' },
  { value: 'today', label: 'आज' },
  { value: '7d', label: '7 दिन' },
  { value: '30d', label: '30 दिन' },
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q || q.length < 2) return <>{text}</>;
  const regex = new RegExp(`(${escapeRegExp(q)})`, 'ig');
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            className="bg-[#C8A45D]/35 text-[#101A2C] dark:bg-[#C8A45D]/30 dark:text-[#FDE68A] rounded px-0.5 font-extrabold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

export default function SearchContent({
  categories = [],
  trendingKeywords = [],
}: {
  categories?: SearchCategoryChip[];
  trendingKeywords?: string[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [query, setQuery] = React.useState(searchParams.get('q') || '');
  const [category, setCategory] = React.useState(searchParams.get('category') || 'all');
  const [range, setRange] = React.useState<DateRange>(() => {
    const r = searchParams.get('range');
    return r === 'today' || r === '7d' || r === '30d' ? r : 'all';
  });
  const [sort, setSort] = React.useState<SortMode>(() =>
    searchParams.get('sort') === 'views' ? 'views' : 'latest'
  );

  const [results, setResults] = React.useState<SearchResultItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [isLoading, setIsLoading] = React.useState(false);
  const [hasSearched, setHasSearched] = React.useState(false);

  const [recent, setRecent] = React.useState<string[]>([]);
  const [suggestions, setSuggestions] = React.useState<SearchResultItem[]>([]);
  const [showSuggest, setShowSuggest] = React.useState(false);

  const debouncedQuery = useDebounce(query, 320);
  const searchBoxRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const t = setTimeout(() => setRecent(readRecentSearches()), 0);
    return () => clearTimeout(t);
  }, []);

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSuggest(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  const saveRecent = React.useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2 || typeof window === 'undefined') return;
    setRecent((prev) => {
      const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT);
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const clearRecent = () => {
    setRecent([]);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(RECENT_KEY);
      } catch {}
    }
  };

  const hasActiveFilter = Boolean(debouncedQuery.trim()) || category !== 'all' || range !== 'all';

  // Sync URL + fetch filtered results (derive empty state when no filter is active)
  React.useEffect(() => {
    if (!hasActiveFilter) {
      router.replace('/search', { scroll: false });
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim());
    if (category !== 'all') params.set('category', category);
    if (range !== 'all') params.set('range', range);
    if (sort !== 'latest') params.set('sort', sort);
    router.replace(`/search?${params.toString()}`, { scroll: false });

    const run = async () => {
      setIsLoading(true);
      setHasSearched(true);
      try {
        params.set('limit', '24');
        const res = await fetch(`/api/public/search?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('search failed');
        const json = (await res.json()) as { data?: SearchResultItem[]; total?: number };
        const rows = Array.isArray(json.data) ? json.data : [];
        setResults(rows);
        setTotal(typeof json.total === 'number' ? json.total : rows.length);
        setSuggestions(debouncedQuery.trim() ? rows.slice(0, 5) : []);
        if (debouncedQuery.trim().length >= 2) {
          saveRecent(debouncedQuery.trim());
        }
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setResults([]);
          setTotal(0);
        }
      } finally {
        setIsLoading(false);
      }
    };

    void run();
    return () => controller.abort();
  }, [debouncedQuery, category, range, sort, hasActiveFilter, router, saveRecent]);

  const visibleResults = hasActiveFilter ? results : [];
  const visibleTotal = hasActiveFilter ? total : 0;
  const visibleHasSearched = hasActiveFilter && hasSearched;
  const visibleSuggestions = hasActiveFilter && debouncedQuery.trim() ? suggestions : [];
  const visibleLoading = hasActiveFilter && isLoading;

  const applyKeyword = (word: string) => {
    setQuery(word);
    setShowSuggest(false);
    saveRecent(word);
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 xl:px-10 py-8 space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89]">
        <Link href="/" className="hover:text-[#D71920]">
          होम
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#101A2C] dark:text-white">खबरें खोजें</span>
      </nav>

      {/* Header */}
      <header className="space-y-1.5">
        <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#D71920]">
          Smart Archive Search
        </p>
        <h1 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white tracking-tight">
          खबरें खोजें
        </h1>
        <p className="text-xs sm:text-sm text-[#727B89] dark:text-slate-400">
          विषय, व्यक्ति, शहर, कैटेगरी या समय सीमा के हिसाब से असली प्रकाशित खबरें तुरंत खोजें।
        </p>
      </header>

      {/* Search Box with Live Suggestions */}
      <div ref={searchBoxRef} className="relative z-20">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#727B89] pointer-events-none" />
        <input
          type="search"
          value={query}
          onFocus={() => setShowSuggest(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowSuggest(true);
          }}
          placeholder="खबर, विषय, शहर या नेता का नाम खोजें (जैसे: मोदी, झारखंड, क्रिकेट)..."
          aria-label="खबरें खोजें"
          className="w-full rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] pl-12 pr-12 py-4 text-sm sm:text-base text-[#101A2C] dark:text-white placeholder:text-[#727B89] focus:border-[#D71920] focus:outline-none focus:ring-2 focus:ring-[#D71920]/15 shadow-sm transition-all"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setShowSuggest(false);
            }}
            aria-label="खोज साफ़ करें"
            className="absolute right-4 top-1/2 -translate-y-1/2 text-[#727B89] hover:text-[#D71920] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        {/* Instant Dropdown Suggestions */}
        {showSuggest && query.trim().length >= 2 && visibleSuggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-[calc(100%+6px)] rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] shadow-xl overflow-hidden divide-y divide-[#E2E6ED] dark:divide-[#1F2D45]">
            <p className="px-4 py-2 text-[10px] font-black uppercase tracking-wider text-[#727B89] bg-[#F7F8FA] dark:bg-[#101A2C]">
              त्वरित सुझाव (Top Matches)
            </p>
            {visibleSuggestions.map((item) => (
              <Link
                key={item.id}
                href={`/${item.categorySlug}/${item.slug}`}
                prefetch={false}
                onClick={() => setShowSuggest(false)}
                className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[#F7F8FA] dark:hover:bg-white/5 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-[13px] font-bold text-[#101A2C] dark:text-white line-clamp-1">
                    <HighlightedText text={item.title} query={query} />
                  </p>
                  <p className="text-[10.5px] text-[#727B89] mt-0.5">
                    {item.categoryName} · {formatIstDate(item.publishedAt, true)}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#727B89] shrink-0" />
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#727B89] mr-1">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#D71920]" /> समय:
            </span>
            {DATE_RANGES.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRange(opt.value)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                  range === opt.value
                    ? 'bg-[#101A2C] text-white border-[#101A2C] dark:bg-[#D71920] dark:border-[#D71920]'
                    : 'bg-transparent text-[#171A21] dark:text-slate-300 border-[#E2E6ED] dark:border-[#1F2D45] hover:border-[#D71920]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-extrabold text-[#727B89]">क्रम:</span>
            <button
              type="button"
              onClick={() => setSort('latest')}
              className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                sort === 'latest'
                  ? 'bg-[#D71920] text-white border-[#D71920]'
                  : 'border-[#E2E6ED] dark:border-[#1F2D45] text-[#171A21] dark:text-slate-300 hover:border-[#D71920]'
              }`}
            >
              ताज़ा
            </button>
            <button
              type="button"
              onClick={() => setSort('views')}
              className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                sort === 'views'
                  ? 'bg-[#D71920] text-white border-[#D71920]'
                  : 'border-[#E2E6ED] dark:border-[#1F2D45] text-[#171A21] dark:text-slate-300 hover:border-[#D71920]'
              }`}
            >
              लोकप्रिय
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pt-1 border-t border-[#E2E6ED] dark:border-[#1F2D45]">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`px-3 py-1 rounded-lg text-[11.5px] font-bold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                category === 'all'
                  ? 'bg-[#C8A45D] text-[#101A2C] border-[#C8A45D]'
                  : 'border-[#E2E6ED] dark:border-[#1F2D45] text-[#727B89] dark:text-slate-300 hover:border-[#D71920]'
              }`}
            >
              सभी कैटेगरी
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => setCategory(cat.slug)}
                className={`px-3 py-1 rounded-lg text-[11.5px] font-bold whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                  category === cat.slug
                    ? 'bg-[#C8A45D] text-[#101A2C] border-[#C8A45D]'
                    : 'border-[#E2E6ED] dark:border-[#1F2D45] text-[#727B89] dark:text-slate-300 hover:border-[#D71920]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Recent Searches & Trending Keywords (when idle or quick switching) */}
      {!visibleHasSearched && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recent.length > 0 && (
            <section className="rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#C8A45D]" /> हाल की खोजें
                </h2>
                <button
                  type="button"
                  onClick={clearRecent}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#727B89] hover:text-[#D71920] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> साफ़ करें
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recent.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => applyKeyword(term)}
                    className="px-3 py-1.5 rounded-full bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E2E6ED] dark:border-[#1F2D45] text-xs font-semibold text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] hover:text-[#D71920] cursor-pointer transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>
          )}

          {trendingKeywords.length > 0 && (
            <section
              className={`rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-5 space-y-3 ${
                recent.length === 0 ? 'md:col-span-2' : ''
              }`}
            >
              <h2 className="text-xs font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#D71920]" /> ट्रेंडिंग विषय (लाइव सुर्खियों से)
              </h2>
              <div className="flex flex-wrap gap-2">
                {trendingKeywords.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => applyKeyword(kw)}
                    className="px-3 py-1.5 rounded-full bg-[#D71920]/5 dark:bg-[#D71920]/15 border border-[#D71920]/20 text-xs font-bold text-[#D71920] dark:text-rose-300 hover:bg-[#D71920] hover:text-white cursor-pointer transition-colors"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Loading */}
      {visibleLoading && (
        <div className="flex items-center justify-center py-16 gap-2 text-[#727B89]">
          <Loader2 className="h-5 w-5 animate-spin text-[#D71920]" />
          <span className="text-sm font-semibold">खबरें खोजी जा रही हैं...</span>
        </div>
      )}

      {/* Results */}
      {!visibleLoading && visibleHasSearched && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[#101A2C] dark:text-white">
              {visibleTotal > 0 ? (
                <>
                  <span className="text-[#D71920] tabular-nums">{visibleTotal}</span> खबरें मिलीं
                  {debouncedQuery.trim() ? ` — “${debouncedQuery.trim()}”` : ''}
                </>
              ) : (
                `कोई खबर नहीं मिली${debouncedQuery.trim() ? ` — “${debouncedQuery.trim()}”` : ''}`
              )}
            </p>
            {(category !== 'all' || range !== 'all' || query) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                  setRange('all');
                  setSort('latest');
                }}
                className="text-xs font-bold text-[#D71920] hover:underline cursor-pointer"
              >
                सभी फ़िल्टर हटाएं
              </button>
            )}
          </div>

          {visibleResults.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleResults.map((item) => {
                const href = `/${item.categorySlug}/${item.slug}`;
                return (
                  <article
                    key={item.id}
                    className="group rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] overflow-hidden flex flex-col hover:border-[#D71920] hover:shadow-md transition-all"
                  >
                    <Link href={href} prefetch={false} className="block">
                      <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-900 overflow-hidden relative">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.imageAlt}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#D71920] text-white text-[10px] font-bold">
                          {item.categoryName}
                        </span>
                      </div>
                    </Link>

                    <div className="p-4 flex flex-col flex-1 gap-2">
                      <Link href={href} prefetch={false}>
                        <h2 className="text-[15px] font-extrabold text-[#101A2C] dark:text-white leading-snug line-clamp-2 group-hover:text-[#D71920] transition-colors">
                          <HighlightedText text={item.title} query={debouncedQuery} />
                        </h2>
                      </Link>
                      {item.excerpt && (
                        <p className="text-xs text-[#727B89] dark:text-slate-400 line-clamp-2">
                          <HighlightedText text={item.excerpt} query={debouncedQuery} />
                        </p>
                      )}
                      <div className="mt-auto pt-2.5 border-t border-[#E2E6ED] dark:border-[#1F2D45] flex items-center justify-between gap-2 text-[11px] text-[#727B89]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Clock className="w-3 h-3" />
                            {formatIstDate(item.publishedAt, true)}
                          </span>
                          {item.views > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
                              <Eye className="w-3 h-3" />
                              {item.views}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <BookmarkButton
                            article={{
                              id: item.id,
                              title: item.title,
                              slug: item.slug,
                              categorySlug: item.categorySlug,
                              categoryName: item.categoryName,
                              imageUrl: item.imageUrl,
                              publishedAt: item.publishedAt ?? null,
                              readingTime: item.readingTime ?? null,
                            }}
                          />
                          <QuickShareButton title={item.title} href={href} />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyStatePanel
              icon={Search}
              kicker="No Matches"
              title="इस खोज के लिए कोई खबर नहीं मिली"
              description="कृपया वर्तनी जांचें, समय सीमा 'सभी समय' चुनें, या नीचे से ट्रेंडिंग खबरें देखें।"
              primaryAction={{ label: 'ट्रेंडिंग खबरें देखें', href: '/trending' }}
              secondaryAction={{ label: 'होम पेज', href: '/' }}
            />
          )}
        </div>
      )}
    </div>
  );
}
