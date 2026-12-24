'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Eye,
  Users,
  Activity,
  FileText,
  TrendingUp,
  TrendingDown,
  Globe,
  Smartphone,
  Monitor,
  Tablet,
  Compass,
  Download,
  Printer,
  RefreshCw,
  Search,
  ExternalLink,
  Film,
  Heart,
  MessageSquare,
  Bell,
  Award,
  Layers,
  Clock,
  ArrowUpRight,
  Loader2,
  BarChart3,
} from 'lucide-react';
import { toast } from 'sonner';
import { RecalculateTrendingButton } from './recalculate-button';
import {
  ANALYTICS_RANGE_OPTIONS,
  type AnalyticsApiResponse,
  type AnalyticsRangeKey,
  buildAnalyticsCsv,
} from '@/lib/analytics/insights';

const emptySubscribe = () => () => {};

const DEVICE_COLORS = ['#D71920', '#101A2C', '#C8A45D', '#16794F', '#64748B'];

function formatIndian(num: number): string {
  return num.toLocaleString('en-IN');
}

function formatCompact(num: number): string {
  if (num >= 10_000_000) return `${(num / 10_000_000).toFixed(2)} Cr`;
  if (num >= 100_000) return `${(num / 100_000).toFixed(2)} L`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function DeviceIcon({ name }: { name: string }) {
  const n = name.toLowerCase();
  if (n.includes('mob')) return <Smartphone className="w-3.5 h-3.5" />;
  if (n.includes('tab')) return <Tablet className="w-3.5 h-3.5" />;
  return <Monitor className="w-3.5 h-3.5" />;
}

function DeltaBadge({ value }: { value: number | null }) {
  if (value === null) return null;
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
        positive
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
          : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
      }`}
    >
      {positive ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
      {positive ? '+' : ''}
      {value}%
    </span>
  );
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white/95 dark:bg-[#0D1526]/95 backdrop-blur-md shadow-xl px-3.5 py-2.5 text-xs">
      <p className="font-black text-[#101A2C] dark:text-white mb-1.5">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || '#D71920' }}
              />
              {entry.name}
            </span>
            <span className="font-black text-[#101A2C] dark:text-white tabular-nums">
              {typeof entry.value === 'number' ? formatIndian(entry.value) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface AnalyticsClientProps {
  initialScope: 'personal' | 'full';
  roleName: string;
}

export function AnalyticsClient({ initialScope, roleName }: AnalyticsClientProps) {
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [range, setRange] = React.useState<AnalyticsRangeKey>('30d');
  const [data, setData] = React.useState<AnalyticsApiResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [showViews, setShowViews] = React.useState(true);
  const [showUnique, setShowUnique] = React.useState(true);
  const [techTab, setTechTab] = React.useState<'browsers' | 'os'>('browsers');

  const [articleSearch, setArticleSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [sortBy, setSortBy] = React.useState<'views' | 'date'>('views');

  const loadAnalytics = React.useCallback(async (targetRange: AnalyticsRangeKey, isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch(`/api/admin/analytics?range=${targetRange}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        throw new Error(json?.error || 'Analytics डेटा लोड नहीं हो सका');
      }
      setData(json as AnalyticsApiResponse);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analytics डेटा लोड नहीं हो सका');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/admin/analytics?range=${range}`, { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json) throw new Error(json?.error || 'Analytics डेटा लोड नहीं हो सका');
        return json as AnalyticsApiResponse;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Analytics डेटा लोड नहीं हो सका');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const handleRangeChange = (next: AnalyticsRangeKey) => {
    if (next === range) return;
    setLoading(true);
    setRange(next);
  };

  const handleExportCsv = () => {
    if (!data) return;
    const csv = buildAnalyticsCsv(data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `khabar-cut-analytics-${data.scope}-${data.range}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('CSV रिपोर्ट डाउनलोड हो गई');
  };

  const isPersonal = (data?.scope || initialScope) === 'personal';

  const filteredArticles = React.useMemo(() => {
    const list = data?.articles || [];
    const q = articleSearch.trim().toLowerCase();
    const filtered = list.filter((art) => {
      if (statusFilter !== 'ALL' && art.status !== statusFilter) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.categoryName.toLowerCase().includes(q) ||
        art.authorName.toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'date') {
        const da = new Date(a.publishedAt || a.createdAt).getTime();
        const db = new Date(b.publishedAt || b.createdAt).getTime();
        return db - da;
      }
      return b.views - a.views;
    });
  }, [data, articleSearch, statusFilter, sortBy]);

  const activeTechList = techTab === 'browsers' ? data?.browsers || [] : data?.operatingSystems || [];
  const totalStatusCount = Math.max(
    (data?.statusBreakdown || []).reduce((sum, s) => sum + s.count, 0),
    1
  );

  return (
    <div className="space-y-6 pb-10">
      {/* ── Editorial Command Header (Clean White + Red Liquid UI) ── */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 dark:border-[#1F2D45] border-t-2 border-t-[#D71920] bg-white/95 dark:bg-[#0D1526] backdrop-blur-xl text-[#171A21] dark:text-white p-5 sm:p-7 shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-[radial-gradient(circle,rgba(215,25,32,0.08),transparent_70%)]"
        />

        <div className="relative flex flex-col xl:flex-row xl:items-end justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D71920]/8 border border-[#D71920]/20 text-[10px] font-black uppercase tracking-[0.14em] text-[#D71920]">
                <BarChart3 className="w-3 h-3" />
                {isPersonal ? 'Personal Insights' : 'Newsroom Intelligence'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-400/30 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                {data ? `${formatIndian(data.summary.activeNow)} Live (30m)` : 'Real-Time'}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-300/80">{roleName}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#171A21] dark:text-white">
              {isPersonal ? 'मेरे आर्टिकल और व्यूज़ एनालिटिक्स' : 'Analytics & Performance Studio'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {isPersonal
                ? 'यहाँ केवल आपके द्वारा लिखे गए आर्टिकल्स, उन पर आए वास्तविक व्यूज़, डिवाइस और पाठक स्थानों का विश्लेषण है।'
                : 'संपूर्ण वेबसाइट ट्रैफ़िक, पाठक व्यवहार, ट्रैफ़िक स्रोत, कैटेगरी प्रदर्शन और न्यूज़ रूम ग्रोथ का वास्तविक (Real Supabase) डैशबोर्ड।'}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadAnalytics(range, true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 dark:bg-white/10 dark:hover:bg-white/20 dark:border-white/15 text-xs font-bold text-[#171A21] dark:text-white shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!data}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 dark:bg-white/10 dark:hover:bg-white/20 dark:border-white/15 text-xs font-bold text-[#171A21] dark:text-white shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#D71920]" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 dark:bg-white/10 dark:hover:bg-white/20 dark:border-white/15 text-xs font-bold text-[#171A21] dark:text-white shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            {!isPersonal && (
              <div className="[&>button]:bg-[#D71920] [&>button]:border-[#D71920] [&>button]:text-white [&>button:hover]:bg-[#AE1218] [&>button]:rounded-full [&>button]:h-[34px] [&>button]:text-xs [&>button]:font-bold">
                <RecalculateTrendingButton />
              </div>
            )}
          </div>
        </div>

        {/* Time Range Switcher */}
        <div className="no-print relative mt-5 pt-4 border-t border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100/90 dark:bg-black/25 border border-slate-200/80 dark:border-white/10 overflow-x-auto max-w-full">
            {ANALYTICS_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleRangeChange(opt.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  range === opt.key
                    ? 'bg-[#D71920] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#D71920] dark:text-slate-300 dark:hover:text-white hover:bg-white dark:hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {data?.generatedAt && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-300/80 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              अपडेट: {new Date(data.generatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} IST
            </span>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-4 text-sm font-semibold text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadAnalytics(range, true)}
            className="px-3 py-1.5 rounded-lg bg-[#D71920] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            पुनः प्रयास
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !data ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-[#D71920]" />
          <p className="text-sm font-semibold">वास्तविक Analytics लोड हो रहे हैं…</p>
        </div>
      ) : data ? (
        <>
          {/* ── Primary KPI Row ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#D71920] to-rose-400" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                    {isPersonal ? 'मेरी खबरों पर ट्रैक पेजव्यूज़' : 'Tracked Pageviews'}
                  </span>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <p className="text-3xl font-black text-[#101A2C] dark:text-white tabular-nums">
                      {formatIndian(data.summary.pageviews)}
                    </p>
                    <DeltaBadge value={data.summary.deltas.pageviews} />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    All-time article reads: <strong className="text-[#101A2C] dark:text-slate-200">{formatCompact(data.summary.articleViewsTotal)}</strong>
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-[#D71920]/15 text-[#D71920] dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Eye className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-600 to-cyan-400" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                    Unique Visitors
                  </span>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <p className="text-3xl font-black text-[#101A2C] dark:text-white tabular-nums">
                      {formatIndian(data.summary.uniqueVisitors)}
                    </p>
                    <DeltaBadge value={data.summary.deltas.uniqueVisitors} />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Sessions: <strong className="text-[#101A2C] dark:text-slate-200">{formatIndian(data.summary.sessions)}</strong>
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-600 to-teal-400" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                    {isPersonal ? 'मेरी प्रकाशित खबरें' : 'Published Articles'}
                  </span>
                  <p className="text-3xl font-black text-[#101A2C] dark:text-white tabular-nums">
                    {formatIndian(data.summary.publishedArticles)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    कुल {formatIndian(data.summary.totalArticles)} · रिव्यू {data.summary.reviewArticles} · ड्राफ्ट {data.summary.draftArticles}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#C8A45D] to-amber-400" />
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <span className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                    औसत व्यूज़ / खबर
                  </span>
                  <p className="text-3xl font-black text-[#101A2C] dark:text-white tabular-nums">
                    {formatIndian(data.summary.avgViewsPerPublished)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Live (30m): <strong className="text-emerald-600 dark:text-emerald-400">{data.summary.activeNow}</strong> readers
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5" />
                </div>
              </div>
            </div>
          </div>

          {/* ── Full Newsroom Engagement Strip (Hidden in Personal Scope) ── */}
          {!isPersonal && data.summary.newsroom && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                {
                  label: 'Reels & Videos',
                  value: formatIndian(data.summary.newsroom.reelsCount),
                  sub: `${formatCompact(data.summary.newsroom.videoViews)} total views`,
                  icon: Film,
                  color: 'text-[#D71920]',
                },
                {
                  label: 'Reel Likes',
                  value: formatCompact(data.summary.newsroom.videoLikes),
                  sub: 'कुल लाइक्स (Real DB)',
                  icon: Heart,
                  color: 'text-pink-600',
                },
                {
                  label: 'Reader Comments',
                  value: formatIndian(data.summary.newsroom.commentsCount),
                  sub: 'सक्रिय टिप्पणियाँ',
                  icon: MessageSquare,
                  color: 'text-indigo-600',
                },
                {
                  label: 'Newsletter Subs',
                  value: formatIndian(data.summary.newsroom.subscribersCount),
                  sub: 'वेरिफ़ाइड सब्सक्राइबर्स',
                  icon: Bell,
                  color: 'text-emerald-600',
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] px-4 py-3.5 flex items-center gap-3 shadow-sm"
                >
                  <div className={`w-9 h-9 rounded-xl bg-slate-50 dark:bg-white/[0.05] flex items-center justify-center shrink-0 ${item.color}`}>
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                      {item.label}
                    </p>
                    <p className="text-lg font-black text-[#101A2C] dark:text-white tabular-nums leading-tight">
                      {item.value}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{item.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Daily Traffic Trend Chart (Interactive Recharts AreaChart) ── */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-black text-[#101A2C] dark:text-white">
                  {isPersonal ? 'मेरी खबरों का दैनिक ट्रैफ़िक' : 'Daily Traffic & Reach Trend'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  IST समय के अनुसार ट्रैक किए गए पेजव्यूज़ व यूनिक विज़िटर्स।
                </p>
              </div>
              <div className="no-print flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowViews((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    showViews
                      ? 'bg-rose-50 dark:bg-[#D71920]/20 border-[#D71920]/40 text-[#D71920] dark:text-rose-300'
                      : 'border-slate-200 dark:border-white/10 text-slate-400'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#D71920]" /> Pageviews
                </button>
                <button
                  type="button"
                  onClick={() => setShowUnique((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    showUnique
                      ? 'bg-blue-50 dark:bg-blue-500/20 border-blue-500/40 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-white/10 text-slate-400'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-blue-600" /> Unique Visitors
                </button>
              </div>
            </div>

            {data.dailySeries.length === 0 ? (
              <div className="h-[260px] flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
                <BarChart3 className="w-8 h-8 opacity-40" />
                <span>इस समय-सीमा में अभी कोई ट्रैफ़िक इवेंट दर्ज नहीं हुआ है।</span>
              </div>
            ) : (
              <div className="h-[280px] sm:h-[310px] w-full">
                {mounted && (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.dailySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="kcViewsGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#D71920" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#D71920" stopOpacity={0.01} />
                        </linearGradient>
                        <linearGradient id="kcUniqueGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563EB" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        minTickGap={24}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      {showViews && (
                        <Area
                          type="monotone"
                          dataKey="views"
                          name="Pageviews"
                          stroke="#D71920"
                          strokeWidth={2.5}
                          fill="url(#kcViewsGrad)"
                          activeDot={{ r: 5 }}
                        />
                      )}
                      {showUnique && (
                        <Area
                          type="monotone"
                          dataKey="uniqueVisitors"
                          name="Unique Visitors"
                          stroke="#2563EB"
                          strokeWidth={2}
                          fill="url(#kcUniqueGrad)"
                          activeDot={{ r: 4 }}
                        />
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </div>

          {/* ── 3-Column Audience Breakdown: Devices, Traffic Sources, Locations ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Devices Donut */}
            <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm flex flex-col">
              <div className="flex items-center gap-2 mb-4">
                <Smartphone className="w-4 h-4 text-[#D71920]" />
                <h3 className="text-sm font-black text-[#101A2C] dark:text-white">Device Share</h3>
              </div>
              {data.devices.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-12">कोई डिवाइस डेटा नहीं</p>
              ) : (
                <>
                  <div className="h-[190px] w-full">
                    {mounted && (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={data.devices}
                            dataKey="count"
                            nameKey="name"
                            innerRadius={52}
                            outerRadius={78}
                            paddingAngle={3}
                            stroke="none"
                          >
                            {data.devices.map((entry, idx) => (
                              <Cell key={entry.name} fill={DEVICE_COLORS[idx % DEVICE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip content={<ChartTooltip />} />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                  <div className="space-y-2 mt-3">
                    {data.devices.map((d, idx) => (
                      <div key={d.name} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: DEVICE_COLORS[idx % DEVICE_COLORS.length] }}
                          />
                          <DeviceIcon name={d.name} />
                          {d.name}
                        </span>
                        <span className="font-black text-[#101A2C] dark:text-white tabular-nums">
                          {d.pct}% <span className="text-slate-400 font-medium">({formatIndian(d.count)})</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Traffic Sources */}
            <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <Compass className="w-4 h-4 text-[#D71920]" />
                <h3 className="text-sm font-black text-[#101A2C] dark:text-white">Traffic Sources</h3>
              </div>
              {data.referrers.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-12">कोई रेफरर डेटा नहीं</p>
              ) : (
                <div className="space-y-3">
                  {data.referrers.map((r) => (
                    <div key={r.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-bold text-slate-700 dark:text-slate-200 truncate">{r.name}</span>
                        <span className="tabular-nums font-black text-[#101A2C] dark:text-white shrink-0">
                          {formatIndian(r.count)} <span className="text-slate-400 font-medium">({r.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-white to-white"
                          style={{ width: `${Math.max(r.pct, 3)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Locations */}
            <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <Globe className="w-4 h-4 text-[#D71920]" />
                <h3 className="text-sm font-black text-[#101A2C] dark:text-white">Top Locations</h3>
              </div>
              {data.locations.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-12">कोई लोकेशन डेटा नहीं</p>
              ) : (
                <div className="space-y-3">
                  {data.locations.map((loc) => (
                    <div key={`${loc.country}-${loc.region}`} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-bold text-slate-700 dark:text-slate-200 truncate">{loc.label}</span>
                        <span className="tabular-nums font-black text-[#101A2C] dark:text-white shrink-0">
                          {formatIndian(loc.count)} <span className="text-slate-400 font-medium">({loc.pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#C8A45D] to-amber-500"
                          style={{ width: `${Math.max(loc.pct, 3)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ── Category Performance + Editorial Pipeline & Browser/OS ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Category BarChart */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 sm:p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-black text-[#101A2C] dark:text-white">
                    {isPersonal ? 'मेरी कैटेगरी परफॉर्मेंस' : 'Category Performance'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    कुल आर्टिकल रीड्स के अनुसार शीर्ष श्रेणियाँ।
                  </p>
                </div>
                <Layers className="w-4 h-4 text-[#D71920]" />
              </div>

              {data.categories.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-12">कोई कैटेगरी डेटा नहीं</p>
              ) : (
                <div className="h-[260px] w-full">
                  {mounted && (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.categories.slice(0, 8)}
                        layout="vertical"
                        margin={{ top: 0, right: 20, left: 10, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" horizontal={false} />
                        <XAxis
                          type="number"
                          tick={{ fontSize: 10, fill: '#64748B' }}
                          tickFormatter={(v: number) => formatCompact(v)}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={100}
                          tick={{ fontSize: 11, fill: '#475569' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<ChartTooltip />} />
                        <Bar dataKey="views" name="Views" fill="#D71920" radius={[0, 6, 6, 0]} barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </div>

            {/* Right Stack: Editorial Status + Browser/OS */}
            <div className="lg:col-span-5 space-y-5">
              {/* Status Breakdown */}
              <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm">
                <h3 className="text-sm font-black text-[#101A2C] dark:text-white mb-3">
                  Editorial Status Pipeline
                </h3>
                {data.statusBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-400">कोई आर्टिकल नहीं</p>
                ) : (
                  <>
                    <div className="h-3 rounded-full overflow-hidden flex bg-slate-100 dark:bg-white/[0.06] mb-3">
                      {data.statusBreakdown.map((s) => (
                        <div
                          key={s.status}
                          title={`${s.label}: ${s.count}`}
                          style={{
                            width: `${(s.count / totalStatusCount) * 100}%`,
                            backgroundColor: s.color,
                          }}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {data.statusBreakdown.map((s) => (
                        <span
                          key={s.status}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] text-xs font-bold text-slate-700 dark:text-slate-200 tabular-nums"
                        >
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                          {s.label}: {formatIndian(s.count)}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Browser / OS */}
              <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-black text-[#101A2C] dark:text-white">Tech Breakdown</h3>
                  <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setTechTab('browsers')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        techTab === 'browsers'
                          ? 'bg-white dark:bg-[#101A2C] text-[#101A2C] dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      Browsers
                    </button>
                    <button
                      type="button"
                      onClick={() => setTechTab('os')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                        techTab === 'os'
                          ? 'bg-white dark:bg-[#101A2C] text-[#101A2C] dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      OS
                    </button>
                  </div>
                </div>
                {activeTechList.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">कोई तकनीकी डेटा नहीं</p>
                ) : (
                  <div className="space-y-2.5">
                    {activeTechList.map((item) => (
                      <div key={item.name} className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">{item.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="w-24 h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{ width: `${Math.max(item.pct, 4)}%` }}
                            />
                          </div>
                          <span className="font-black text-[#101A2C] dark:text-white tabular-nums w-12 text-right">
                            {item.pct}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Full Scope Extras: Top Pages + Top Authors Leaderboard ── */}
          {!isPersonal && (data.topPages.length > 0 || data.topAuthors.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Top Pages */}
              <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-[#1F2D45] flex items-center gap-2">
                  <ArrowUpRight className="w-4 h-4 text-[#D71920]" />
                  <h3 className="text-sm font-black text-[#101A2C] dark:text-white">Top Tracked Pages</h3>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {data.topPages.map((p) => (
                    <div
                      key={p.name}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                    >
                      <span className="text-xs font-mono text-slate-700 dark:text-slate-200 truncate">
                        {p.name}
                      </span>
                      <span className="text-xs font-black text-[#101A2C] dark:text-white tabular-nums shrink-0">
                        {formatIndian(p.count)} <span className="text-slate-400 font-medium">({p.pct}%)</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Authors */}
              <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-[#1F2D45] flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#C8A45D]" />
                  <h3 className="text-sm font-black text-[#101A2C] dark:text-white">Top Authors Leaderboard</h3>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {data.topAuthors.map((auth, idx) => (
                    <div
                      key={auth.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-md text-[10px] font-black flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-[#D71920] text-white'
                              : idx === 1
                                ? 'bg-[#C8A45D] text-[#101A2C]'
                                : 'bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#101A2C] dark:text-white truncate">{auth.name}</p>
                          <p className="text-[10px] text-slate-400">{auth.articles} articles</p>
                        </div>
                      </div>
                      <span className="text-xs font-black text-[#101A2C] dark:text-white tabular-nums shrink-0">
                        {formatCompact(auth.views)} views
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Searchable & Sortable Articles Performance Table ── */}
          <div className="rounded-3xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] shadow-sm overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-[#1F2D45] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-[#101A2C] dark:text-white">
                  {isPersonal ? 'मेरे सभी आर्टिकल्स व व्यूज़' : 'Top Performing Articles'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {filteredArticles.length} articles दिखाए जा रहे हैं।
                </p>
              </div>

              <div className="no-print flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={articleSearch}
                    onChange={(e) => setArticleSearch(e.target.value)}
                    placeholder="आर्टिकल खोजें…"
                    className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] text-[#101A2C] dark:text-white outline-none focus:border-[#D71920] w-44 sm:w-56"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] text-[#101A2C] dark:text-white outline-none cursor-pointer"
                >
                  <option value="ALL">All Status</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="APPROVED">Approved</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'views' | 'date')}
                  className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] text-[#101A2C] dark:text-white outline-none cursor-pointer"
                >
                  <option value="views">Most Viewed</option>
                  <option value="date">Newest First</option>
                </select>
              </div>
            </div>

            {filteredArticles.length === 0 ? (
              <p className="p-8 text-xs text-slate-400 text-center">कोई मिलान करने वाला आर्टिकल नहीं मिला।</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-[#1F2D45] bg-slate-50/80 dark:bg-white/[0.03] text-slate-500 dark:text-slate-400 font-black uppercase tracking-wider text-[10px]">
                      <th className="text-left py-3 px-5">#</th>
                      <th className="text-left py-3 px-5">Article</th>
                      <th className="text-left py-3 px-4 hidden sm:table-cell">Category</th>
                      {!isPersonal && <th className="text-left py-3 px-4 hidden md:table-cell">Author</th>}
                      <th className="text-left py-3 px-4">Status</th>
                      <th className="text-right py-3 px-5">Views</th>
                      <th className="no-print text-right py-3 px-5">Open</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {filteredArticles.slice(0, 40).map((art, idx) => (
                      <tr key={art.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                        <td className="py-3 px-5 font-black text-[#D71920] tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-5 max-w-[320px]">
                          <Link
                            href={`/admin/articles/${art.id}/edit`}
                            className="font-bold text-[#101A2C] dark:text-slate-100 hover:text-[#D71920] line-clamp-2"
                          >
                            {art.title}
                          </Link>
                        </td>
                        <td className="py-3 px-4 hidden sm:table-cell text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {art.categoryName}
                        </td>
                        {!isPersonal && (
                          <td className="py-3 px-4 hidden md:table-cell text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {art.authorName}
                          </td>
                        )}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              art.status === 'PUBLISHED'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                : art.status === 'IN_REVIEW'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                            }`}
                          >
                            {art.status}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right font-black text-[#101A2C] dark:text-white tabular-nums whitespace-nowrap">
                          {formatIndian(art.views)}
                        </td>
                        <td className="no-print py-3 px-5 text-right whitespace-nowrap">
                          {art.status === 'PUBLISHED' && (
                            <Link
                              href={`/${art.categorySlug}/${art.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-[#D71920] hover:text-white text-slate-600 dark:text-slate-300 transition-colors"
                              title="लाइव आर्टिकल देखें"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
