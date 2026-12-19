'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  SearchCheck,
  RefreshCw,
  Send,
  Download,
  Loader2,
  Search,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Edit3,
  Globe,
  FileWarning,
  ImageOff,
  Tag,
  ArrowUpDown,
} from 'lucide-react';
import { toast } from 'sonner';

interface SeoAuditItem {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  authorName: string;
  status: string;
  views: number;
  publishedAt: string | null;
  score: number;
  grade: 'good' | 'fair' | 'poor';
  passedCount: number;
  totalCount: number;
  wordCount: number;
  tagCount: number;
  hasMetaTitle: boolean;
  hasMetaDesc: boolean;
  hasFocusKeyword: boolean;
  focusKeyword: string | null;
  hasHindiSlug: boolean;
  hasLongSlug: boolean;
  hasImage: boolean;
  isThin: boolean;
  failingIssues: string[];
}

interface SeoSummary {
  total: number;
  avgScore: number;
  goodCount: number;
  fairCount: number;
  poorCount: number;
  missingMetaTitle: number;
  missingMetaDesc: number;
  missingFocusKeyword: number;
  hindiSlugCount: number;
  missingImageCount: number;
  thinContentCount: number;
}

type FilterKey =
  | 'all'
  | 'poor'
  | 'fair'
  | 'good'
  | 'hindi_slug'
  | 'no_meta_desc'
  | 'no_keyword'
  | 'thin'
  | 'no_image';

type SortKey = 'score_asc' | 'score_desc' | 'views_desc' | 'date_desc' | 'words_asc';

function ScoreBadge({ score }: { score: number }) {
  const cls =
    score >= 80
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
      : score >= 50
        ? 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
        : 'bg-red-100 text-red-800 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30';

  return (
    <span
      className={`inline-flex items-center justify-center min-w-[54px] px-2.5 py-1 rounded-full text-xs font-black tabular-nums border ${cls}`}
    >
      {score}/100
    </span>
  );
}

export default function SeoRankMathDashboard() {
  const [loading, setLoading] = React.useState(true);
  const [pinging, setPinging] = React.useState(false);
  const [scope, setScope] = React.useState<'full' | 'personal'>('full');
  const [canPingIndexNow, setCanPingIndexNow] = React.useState(false);
  const [summary, setSummary] = React.useState<SeoSummary | null>(null);
  const [items, setItems] = React.useState<SeoAuditItem[]>([]);
  const [search, setSearch] = React.useState('');
  const [filter, setFilter] = React.useState<FilterKey>('all');
  const [sort, setSort] = React.useState<SortKey>('score_asc');
  const [visibleLimit, setVisibleLimit] = React.useState(50);

  const loadAudit = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/seo/audit', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.summary) {
        toast.error(json?.error || 'SEO ऑडिट लोड नहीं हो सका');
        return;
      }
      setScope(json.scope || 'full');
      setCanPingIndexNow(Boolean(json.canPingIndexNow));
      setSummary(json.summary);
      setItems(Array.isArray(json.items) ? json.items : []);
    } catch {
      toast.error('नेटवर्क त्रुटि — दोबारा प्रयास करें');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadAudit();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAudit]);

  const handleIndexNowPing = async () => {
    setPinging(true);
    try {
      const res = await fetch('/api/admin/seo/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(json?.error || 'IndexNow पिंग असफल');
        return;
      }
      if (json?.ok) {
        toast.success(`IndexNow Accepted (${json.status}) — ${json.submitted} URLs Bing/Yandex को भेजे गए!`);
      } else {
        toast.error(`IndexNow स्टेटस: ${json?.status || 0} (${json?.skippedReason || 'Retry later'})`);
      }
    } catch {
      toast.error('IndexNow कनेक्शन त्रुटि');
    } finally {
      setPinging(false);
    }
  };

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = items.filter((item) => {
      if (q) {
        const hay = `${item.title} ${item.slug} ${item.categoryName} ${item.focusKeyword || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      switch (filter) {
        case 'poor':
          return item.grade === 'poor';
        case 'fair':
          return item.grade === 'fair';
        case 'good':
          return item.grade === 'good';
        case 'hindi_slug':
          return item.hasHindiSlug;
        case 'no_meta_desc':
          return !item.hasMetaDesc;
        case 'no_keyword':
          return !item.hasFocusKeyword;
        case 'thin':
          return item.isThin;
        case 'no_image':
          return !item.hasImage;
        default:
          return true;
      }
    });

    const sorted = [...out];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'score_desc':
          return b.score - a.score || b.views - a.views;
        case 'views_desc':
          return b.views - a.views || a.score - b.score;
        case 'date_desc':
          return new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime();
        case 'words_asc':
          return a.wordCount - b.wordCount || a.score - b.score;
        default:
          return a.score - b.score || b.views - a.views;
      }
    });
    return sorted;
  }, [items, search, filter, sort]);

  const handleExportCsv = () => {
    const headers = [
      'Score',
      'Grade',
      'Title',
      'Category',
      'Slug',
      'Hindi Slug',
      'Words',
      'Focus Keyword',
      'Has Meta Title',
      'Has Meta Desc',
      'Has Image',
      'Views',
      'Top Missing Issues',
    ];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filtered.map((i) =>
      [
        i.score,
        i.grade,
        i.title,
        i.categoryName,
        i.slug,
        i.hasHindiSlug ? 'YES' : 'NO',
        i.wordCount,
        i.focusKeyword || '',
        i.hasMetaTitle ? 'YES' : 'NO',
        i.hasMetaDesc ? 'YES' : 'NO',
        i.hasImage ? 'YES' : 'NO',
        i.views,
        i.failingIssues.slice(0, 4).join(' | '),
      ]
        .map(escape)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escape).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khabarcut-seo-rank-math-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const avgTone =
    (summary?.avgScore ?? 0) >= 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : (summary?.avgScore ?? 0) >= 50
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-red-600 dark:text-red-400';

  const filterChips: Array<{ key: FilterKey; label: string; count: number }> = summary
    ? [
        { key: 'all', label: 'सभी खबरें', count: summary.total },
        { key: 'poor', label: 'Weak (<50)', count: summary.poorCount },
        { key: 'fair', label: 'Needs Work (50–79)', count: summary.fairCount },
        { key: 'good', label: 'Strong (80+)', count: summary.goodCount },
        { key: 'hindi_slug', label: 'Hindi URL', count: summary.hindiSlugCount },
        { key: 'no_meta_desc', label: 'No Meta Desc', count: summary.missingMetaDesc },
        { key: 'no_keyword', label: 'No Keyword', count: summary.missingFocusKeyword },
        { key: 'thin', label: 'Thin (<300w)', count: summary.thinContentCount },
        { key: 'no_image', label: 'No Image', count: summary.missingImageCount },
      ]
    : [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#101A2C] dark:text-white flex items-center gap-2.5 tracking-tight">
            <span className="w-9 h-9 rounded-xl bg-[#D71920] text-white flex items-center justify-center shrink-0">
              <SearchCheck className="w-5 h-5" />
            </span>
            SEO Rank Math Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {scope === 'personal'
              ? 'आपके आर्टिकल्स की रीयल-टाइम 0–100 SEO रैंकिंग जांच।'
              : 'सभी प्रकाशित खबरों की रीयल-टाइम 0–100 SEO स्कोरिंग और सुधार सूची।'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canPingIndexNow && (
            <button
              type="button"
              onClick={() => void handleIndexNowPing()}
              disabled={pinging}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#101A2C] hover:bg-[#1b2a44] text-[#DEC285] text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              {pinging ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Ping IndexNow (Top 20)
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0D1526] text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#D71920] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => void loadAudit()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0D1526] text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#D71920] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      {loading && !summary ? (
        <div className="flex items-center justify-center py-20 rounded-2xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526]">
          <Loader2 className="w-7 h-7 animate-spin text-[#D71920]" />
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-4 sm:p-5">
              <p className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500">
                Average SEO Score
              </p>
              <p className={`text-3xl font-black tabular-nums mt-1.5 ${avgTone}`}>
                {summary.avgScore}
                <span className="text-sm text-slate-400 font-bold">/100</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">{summary.total} कुल आर्टिकल जाँचे गए</p>
            </div>

            <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-500/25 bg-emerald-50/50 dark:bg-emerald-500/5 p-4 sm:p-5">
              <p className="text-[10.5px] font-black uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Strong (80–100)
              </p>
              <p className="text-3xl font-black tabular-nums text-emerald-700 dark:text-emerald-300 mt-1.5">
                {summary.goodCount}
              </p>
              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-1">
                Google रैंकिंग के लिए तैयार
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200/70 dark:border-amber-500/25 bg-amber-50/50 dark:bg-amber-500/5 p-4 sm:p-5">
              <p className="text-[10.5px] font-black uppercase tracking-[0.12em] text-amber-700 dark:text-amber-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Needs Work (50–79)
              </p>
              <p className="text-3xl font-black tabular-nums text-amber-700 dark:text-amber-300 mt-1.5">
                {summary.fairCount}
              </p>
              <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-1">
                थोड़े सुधार से 80+ पहुँचेंगी
              </p>
            </div>

            <div className="rounded-2xl border border-red-200/70 dark:border-red-500/25 bg-red-50/50 dark:bg-red-500/5 p-4 sm:p-5">
              <p className="text-[10.5px] font-black uppercase tracking-[0.12em] text-red-700 dark:text-red-400 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" /> Weak (&lt;50)
              </p>
              <p className="text-3xl font-black tabular-nums text-red-700 dark:text-red-300 mt-1.5">
                {summary.poorCount}
              </p>
              <p className="text-[11px] text-red-700/80 dark:text-red-400/80 mt-1">
                तुरंत AI Optimize करें
              </p>
            </div>
          </div>

          {/* Quick Issue Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setFilter('hindi_slug')}
              className="text-left rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-3.5 hover:border-[#D71920] transition-colors cursor-pointer"
            >
              <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
                <Globe className="w-3 h-3 text-amber-500" /> Hindi / Non-ASCII URL
              </span>
              <p className="text-xl font-black tabular-nums text-[#101A2C] dark:text-white mt-1">
                {summary.hindiSlugCount}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFilter('no_keyword')}
              className="text-left rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-3.5 hover:border-[#D71920] transition-colors cursor-pointer"
            >
              <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
                <Tag className="w-3 h-3 text-blue-500" /> Missing Focus Keyword
              </span>
              <p className="text-xl font-black tabular-nums text-[#101A2C] dark:text-white mt-1">
                {summary.missingFocusKeyword}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFilter('thin')}
              className="text-left rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-3.5 hover:border-[#D71920] transition-colors cursor-pointer"
            >
              <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
                <FileWarning className="w-3 h-3 text-red-500" /> Thin Content (&lt;300w)
              </span>
              <p className="text-xl font-black tabular-nums text-[#101A2C] dark:text-white mt-1">
                {summary.thinContentCount}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFilter('no_image')}
              className="text-left rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-3.5 hover:border-[#D71920] transition-colors cursor-pointer"
            >
              <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
                <ImageOff className="w-3 h-3 text-rose-500" /> Missing Featured Image
              </span>
              <p className="text-xl font-black tabular-nums text-[#101A2C] dark:text-white mt-1">
                {summary.missingImageCount}
              </p>
            </button>
          </div>

          {/* Search, Sort & Filter Chips */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 dark:border-[#1F2D45] space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setVisibleLimit(50);
                    }}
                    placeholder="शीर्षक, स्लग, कैटेगरी या Focus Keyword खोजें…"
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 focus:outline-none focus:border-[#D71920]"
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <ArrowUpDown className="w-4 h-4 text-slate-400" />
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                    className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 focus:outline-none focus:border-[#D71920] cursor-pointer"
                  >
                    <option value="score_asc">स्कोर: सबसे कम पहले</option>
                    <option value="score_desc">स्कोर: सबसे ज़्यादा पहले</option>
                    <option value="views_desc">असली व्यूज़: ज़्यादा पहले</option>
                    <option value="date_desc">तारीख: ताज़ा पहले</option>
                    <option value="words_asc">शब्द: सबसे कम पहले</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {filterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => {
                      setFilter(chip.key);
                      setVisibleLimit(50);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                      filter === chip.key
                        ? 'bg-[#D71920] text-white'
                        : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    {chip.label} ({chip.count})
                  </button>
                ))}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 dark:bg-[#0B1220] border-b border-slate-200 dark:border-[#1F2D45] text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Score</th>
                    <th className="py-3 px-4">Article &amp; URL</th>
                    <th className="py-3 px-3 hidden md:table-cell">Words</th>
                    <th className="py-3 px-3 hidden lg:table-cell">Views</th>
                    <th className="py-3 px-3 hidden sm:table-cell">मुख्य कमी</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1F2D45] text-xs">
                  {filtered.slice(0, visibleLimit).map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="py-3 px-4 align-top">
                        <ScoreBadge score={item.score} />
                        <p className="text-[10px] text-slate-400 font-semibold mt-1 tabular-nums">
                          {item.passedCount}/{item.totalCount} pass
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top max-w-[380px]">
                        <p className="font-bold text-[#101A2C] dark:text-slate-100 line-clamp-2 leading-snug">
                          {item.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] text-[9.5px] font-bold text-slate-600 dark:text-slate-300">
                            {item.categoryName}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-black ${
                              item.hasHindiSlug
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                            }`}
                          >
                            {item.hasHindiSlug ? 'HI URL' : 'EN URL'}
                          </span>
                          {item.focusKeyword && (
                            <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold truncate max-w-[160px]">
                              KW: {item.focusKeyword}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 align-top hidden md:table-cell tabular-nums font-bold text-slate-600 dark:text-slate-300">
                        {item.wordCount}
                      </td>
                      <td className="py-3 px-3 align-top hidden lg:table-cell tabular-nums font-bold text-slate-600 dark:text-slate-300">
                        {item.views}
                      </td>
                      <td className="py-3 px-3 align-top hidden sm:table-cell max-w-[240px]">
                        <div className="flex flex-wrap gap-1">
                          {item.failingIssues.slice(0, 3).map((issue) => (
                            <span
                              key={issue}
                              className="px-1.5 py-0.5 rounded bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 text-[10px] font-semibold"
                            >
                              {issue}
                            </span>
                          ))}
                          {item.failingIssues.length > 3 && (
                            <span className="text-[10px] font-bold text-slate-400">
                              +{item.failingIssues.length - 3} more
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/admin/articles/${item.id}/edit`}
                            prefetch={false}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D71920] hover:bg-red-700 text-white text-[11px] font-bold transition-colors"
                          >
                            <Edit3 className="w-3 h-3" /> Fix
                          </Link>
                          <Link
                            href={`/${item.categorySlug}/${item.slug}`}
                            target="_blank"
                            prefetch={false}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-slate-500 hover:text-[#101A2C] dark:hover:text-white transition-colors"
                            aria-label="Open live article"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 font-semibold">
                        इस फ़िल्टर से कोई आर्टिकल नहीं मिला।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {filtered.length > visibleLimit && (
              <div className="p-4 text-center border-t border-slate-100 dark:border-[#1F2D45]">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 50)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] text-xs font-bold text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] transition-colors cursor-pointer"
                >
                  और दिखाएं ({filtered.length - visibleLimit} बाकी)
                </button>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
