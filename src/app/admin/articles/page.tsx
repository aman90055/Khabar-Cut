'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Plus,
  Search,
  LayoutGrid,
  List,
  Eye,
  Edit,
  Clock,
  CheckCircle2,
  FileText,
  Loader2,
  Trash2,
  Download,
  Copy,
  ExternalLink,
  X,
  Archive,
  Send,
  Flame,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import { hasPermission } from '@/config/permissions';
import { Portal } from '@/components/ui/portal';
import { sanitizeHtml } from '@/utils/sanitize';
import {
  AdminPageHeader,
  AdminKpiGrid,
  AdminEmptyState,
  AdminConfirmDialog,
} from '@/components/admin/ui';

interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: string;
  published_at: string | null;
  scheduled_at?: string | null;
  created_at: string;
  view_count: number;
  is_featured?: boolean;
  is_breaking?: boolean;
  category?: { id?: string; name: string; slug: string } | null;
  categories?: { id?: string; name: string; slug: string } | null;
  author: { id?: string; full_name?: string; display_name?: string } | null;
  featured_image?: { id?: string; url?: string; alt_text?: string } | null;
}

interface FilterOption {
  id: string;
  name: string;
}

const STATUS_TABS = [
  { label: 'All', value: 'ALL' },
  { label: 'Published', value: 'PUBLISHED' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'In Review', value: 'IN_REVIEW' },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Archived', value: 'ARCHIVED' },
  { label: 'Rejected', value: 'REJECTED' },
];

function StatusBadge({ status, scheduledAt }: { status: string; scheduledAt?: string | null }) {
  const map: Record<string, { label: string; cls: string }> = {
    PUBLISHED: {
      label: 'Published',
      cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    },
    DRAFT: {
      label: 'Draft',
      cls: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
    },
    IN_REVIEW: {
      label: 'In Review',
      cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    },
    APPROVED: {
      label: 'Approved',
      cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
    },
    ARCHIVED: {
      label: 'Archived',
      cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    },
    REJECTED: {
      label: 'Rejected',
      cls: 'bg-red-100 text-[#D71920] dark:bg-red-500/20 dark:text-rose-300',
    },
  };
  const s = map[status] || { label: status, cls: 'bg-slate-100 text-slate-600' };
  const isScheduled = Boolean(scheduledAt && status !== 'PUBLISHED');
  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide ${s.cls}`}
      >
        {s.label}
      </span>
      {isScheduled && (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#C8A45D]/15 text-[#8F6F2C] dark:text-[#DEC285] text-[9.5px] font-bold">
          <Clock className="w-2.5 h-2.5" /> Scheduled
        </span>
      )}
    </span>
  );
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function csvCell(raw: unknown): string {
  const s = String(raw ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function ArticlesContent() {
  const searchParams = useSearchParams();
  const [articles, setArticles] = React.useState<Article[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [view, setView] = React.useState<'card' | 'table'>('card');

  const [statusFilter, setStatusFilter] = React.useState(searchParams.get('status') || 'ALL');
  const [categoryFilter, setCategoryFilter] = React.useState('');
  const [stateFilter, setStateFilter] = React.useState('');
  const [sortBy, setSortBy] = React.useState<'latest' | 'views' | 'scheduled'>('latest');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');

  const [categories, setCategories] = React.useState<FilterOption[]>([]);
  const [states, setStates] = React.useState<FilterOption[]>([]);
  const [sessionUserId, setSessionUserId] = React.useState('');
  const [roleSlug, setRoleSlug] = React.useState('');

  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = React.useState(false);

  // Confirm delete dialog (single or bulk)
  const [deleteTargetIds, setDeleteTargetIds] = React.useState<string[]>([]);
  const [deleting, setDeleting] = React.useState(false);

  // Quick preview drawer
  const [previewArticle, setPreviewArticle] = React.useState<Article | null>(null);
  const [previewHtml, setPreviewHtml] = React.useState('');
  const [previewLoading, setPreviewLoading] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/auth/session').then((r) => (r.ok ? r.json() : { data: null })),
      fetch('/api/categories').then((r) => (r.ok ? r.json() : { data: [] })),
      fetch('/api/admin/geo').then((r) => (r.ok ? r.json() : { states: [] })),
    ])
      .then(([sessionJson, catJson, geoJson]) => {
        if (!active) return;
        if (sessionJson?.data) {
          setSessionUserId(sessionJson.data.id || '');
          setRoleSlug(sessionJson.data.role?.slug || '');
        }
        setCategories(Array.isArray(catJson?.data) ? catJson.data : []);
        setStates(Array.isArray(geoJson?.states) ? geoJson.states : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const canPublish = roleSlug ? hasPermission(roleSlug, 'articles', 'publish') : false;
  const canDelete = roleSlug ? hasPermission(roleSlug, 'articles', 'delete') : false;
  const isPersonalAuthorRole = ['reporter', 'district-reporter', 'contributor', 'ceo'].includes(
    roleSlug
  );
  const canEditArticle = (article: Article) =>
    !isPersonalAuthorRole || !sessionUserId || article.author?.id === sessionUserId;

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const buildParams = React.useCallback(() => {
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (categoryFilter) params.set('category_id', categoryFilter);
    if (stateFilter) params.set('state_id', stateFilter);
    if (sortBy !== 'latest') params.set('sort', sortBy);
    if (debouncedSearch) params.set('search', debouncedSearch);
    params.set('pageSize', '40');
    return params;
  }, [statusFilter, categoryFilter, stateFilter, sortBy, debouncedSearch]);

  const fetchArticles = React.useCallback(async () => {
    try {
      const r = await fetch(`/api/articles?${buildParams()}`, { cache: 'no-store' });
      const data = await r.json();
      setArticles(data.data ?? []);
      setTotal(data.meta?.total ?? 0);
      setSelectedIds([]);
    } catch {
      toast.error('Failed to reload articles');
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/articles?${buildParams()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setArticles(data.data ?? []);
          setTotal(data.meta?.total ?? 0);
          setSelectedIds([]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [buildParams]);

  const handleStatusChange = async (id: string, nextStatus: string, label: string) => {
    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error || 'Failed to update status');
        return;
      }
      toast.success(`Article moved to ${label}`);
      void fetchArticles();
    } catch {
      toast.error('Failed to update article status');
    }
  };

  const handleBulkStatus = async (nextStatus: string, label: string) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const results = await Promise.allSettled(
        selectedIds.map((id) =>
          fetch(`/api/articles/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: nextStatus }),
          }).then(async (r) => {
            if (!r.ok) {
              const j = await r.json().catch(() => ({}));
              throw new Error(j?.error || 'Update failed');
            }
          })
        )
      );
      const okCount = results.filter((r) => r.status === 'fulfilled').length;
      const failCount = results.length - okCount;
      if (okCount > 0) toast.success(`${okCount} आर्टिकल ${label} में भेजे गए!`);
      if (failCount > 0) toast.error(`${failCount} आर्टिकल अपडेट नहीं हो सके`);
      await fetchArticles();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteTargetIds.length === 0) return;
    setDeleting(true);
    try {
      const results = await Promise.allSettled(
        deleteTargetIds.map((id) =>
          fetch(`/api/articles/${encodeURIComponent(id)}`, { method: 'DELETE' }).then((r) => {
            if (!r.ok) throw new Error('Delete failed');
          })
        )
      );
      const okCount = results.filter((r) => r.status === 'fulfilled').length;
      if (okCount > 0) toast.success(`${okCount} आर्टिकल डिलीट हो गए`);
      else toast.error('डिलीट करने में समस्या आई');
      setDeleteTargetIds([]);
      await fetchArticles();
    } finally {
      setDeleting(false);
    }
  };

  const handleDuplicate = async (article: Article) => {
    const tid = toast.loading('Draft कॉपी तैयार हो रही है…');
    try {
      const detailRes = await fetch(`/api/articles/${encodeURIComponent(article.id)}`, {
        cache: 'no-store',
      });
      const detailJson = await detailRes.json();
      const full = detailJson?.data || detailJson;
      if (!detailRes.ok || !full?.title) throw new Error('Could not read article');

      const createRes = await fetch('/api/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `${full.title} (Copy)`,
          excerpt: full.excerpt || null,
          content: full.content || '',
          category_id: full.category_id || null,
          state_id: full.state_id || null,
          district_id: full.district_id || null,
          featured_image_media_id: full.featured_image_id || null,
          status: 'DRAFT',
        }),
      });
      const createJson = await createRes.json();
      if (!createRes.ok || createJson.error) throw new Error(createJson.error || 'Duplicate failed');
      toast.success('नया Draft तैयार हो गया!', { id: tid });
      await fetchArticles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Duplicate नहीं हो सका', { id: tid });
    }
  };

  const openQuickPreview = async (article: Article) => {
    setPreviewArticle(article);
    setPreviewHtml('');
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(article.id)}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      setPreviewHtml(String(json?.data?.content || ''));
    } catch {
      setPreviewHtml('<p>Preview load नहीं हो सका।</p>');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (articles.length === 0) {
      toast.info('Export करने के लिए कोई आर्टिकल नहीं है');
      return;
    }
    const header = ['Title', 'Status', 'Category', 'Author', 'Views', 'Created', 'URL'].map(csvCell).join(',');
    const rows = articles.map((a) => {
      const catSlug = a.category?.slug || a.categories?.slug || 'national';
      return [
        a.title,
        a.status,
        a.category?.name || a.categories?.name || '',
        a.author?.display_name || a.author?.full_name || '',
        a.view_count || 0,
        a.created_at,
        `https://khabarcut.in/${catSlug}/${a.slug}`,
      ]
        .map(csvCell)
        .join(',');
    });
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khabar-cut-articles-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${articles.length} आर्टिकल CSV में export हुए!`);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === articles.length && articles.length > 0) setSelectedIds([]);
    else setSelectedIds(articles.map((a) => a.id));
  };

  const publishedCount = articles.filter((a) => a.status === 'PUBLISHED').length;
  const reviewCount = articles.filter((a) => a.status === 'IN_REVIEW' || a.status === 'DRAFT').length;
  const totalViews = articles.reduce((sum, a) => sum + (Number(a.view_count) || 0), 0);

  return (
    <div className="space-y-5 pb-10">
      <AdminPageHeader
        kicker="Editorial Queue"
        title="Articles"
        description="सभी ड्राफ्ट, समीक्षाधीन और प्रकाशित खबरों को खोजें, फ़िल्टर करें, bulk अपडेट करें और CSV में निर्यात करें।"
        badge={`${total} Total`}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-sm text-xs font-bold px-3.5 py-2.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#D71920]" />
              Export CSV
            </button>
            <Link
              href="/admin/articles/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 transition-all shadow-md"
            >
              <Plus className="h-4 w-4" />
              New Article
            </Link>
          </>
        }
      />

      <AdminKpiGrid
        items={[
          { label: 'Total Matched', value: total, tone: 'navy', icon: FileText, hint: `${articles.length} loaded` },
          { label: 'Published (View)', value: publishedCount, tone: 'emerald', icon: CheckCircle2, hint: 'Live on site' },
          { label: 'Draft / Review', value: reviewCount, tone: 'gold', icon: Clock, hint: 'Needs desk action' },
          { label: 'Views (Loaded)', value: totalViews, tone: 'red', icon: Eye, hint: 'Bot-free real views' },
        ]}
      />

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-3.5 space-y-3 shadow-xs">
        <div className="flex flex-col lg:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="शीर्षक या सारांश से खोजें…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] text-[#101A2C] dark:text-white focus:outline-none focus:border-[#D71920]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            aria-label="Filter by state"
            className="rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
          >
            <option value="">All States</option>
            {states.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'latest' | 'views' | 'scheduled')}
            aria-label="Sort articles"
            className="rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
          >
            <option value="latest">Sort: Latest</option>
            <option value="views">Sort: Most Viewed</option>
            <option value="scheduled">Sort: Scheduled</option>
          </select>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] rounded-xl p-1 self-start">
            <button
              type="button"
              onClick={() => setView('card')}
              aria-label="Card view"
              className={`p-1.5 rounded-lg cursor-pointer ${view === 'card' ? 'bg-[#D71920] text-white' : 'text-slate-400'}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-lg cursor-pointer ${view === 'table' ? 'bg-[#D71920] text-white' : 'text-slate-400'}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-[#1F2D45]">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors shrink-0 cursor-pointer ${
                  statusFilter === tab.value
                    ? 'bg-[#D71920] text-white dark:bg-[#D71920]'
                    : 'text-slate-500 hover:text-[#101A2C] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {articles.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-[11px] font-bold text-[#101A2C] dark:text-[#DEC285] hover:underline cursor-pointer"
            >
              {selectedIds.length === articles.length ? 'Clear selection' : `Select all (${articles.length})`}
            </button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl bg-[#D71920] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-md">
          <span className="text-xs font-bold">{selectedIds.length} selected</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {canPublish && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus('PUBLISHED', 'Published')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3 h-3" /> Publish
              </button>
            )}
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkStatus('IN_REVIEW', 'In Review')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              <Clock className="w-3 h-3" /> Review
            </button>
            {canPublish && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkStatus('ARCHIVED', 'Archived')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                <Archive className="w-3 h-3" /> Archive
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setDeleteTargetIds(selectedIds)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#D71920] hover:bg-[#AE1218] text-[11px] font-bold cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            )}
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-[#D71920]" />
        </div>
      )}

      {/* Empty */}
      {!loading && articles.length === 0 && (
        <AdminEmptyState
          icon={FileText}
          title="कोई आर्टिकल नहीं मिला"
          description="फ़िल्टर साफ़ करें या नई रिपोर्ट लिखना शुरू करें।"
          action={
            <Link
              href="/admin/articles/new"
              className="inline-flex items-center gap-2 bg-[#D71920] text-white rounded-xl px-5 py-2.5 text-xs font-extrabold"
            >
              <Plus className="h-4 w-4" /> Create First Article
            </Link>
          }
        />
      )}

      {/* Card View */}
      {!loading && articles.length > 0 && view === 'card' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {articles.map((article) => {
            const isSelected = selectedIds.includes(article.id);
            const catName = article.category?.name || article.categories?.name;
            const catSlug = article.category?.slug || article.categories?.slug || 'national';
            return (
              <div
                key={article.id}
                className={`group rounded-2xl border bg-white dark:bg-[#0D1526] overflow-hidden flex flex-col shadow-xs transition-all duration-200 ${
                  isSelected
                    ? 'border-[#D71920] ring-2 ring-[#D71920]/20'
                    : 'border-slate-200/80 dark:border-[#1F2D45] hover:border-[#C8A45D] hover:shadow-md'
                }`}
              >
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(article.id)}
                        aria-label={`Select ${article.title}`}
                        className="h-4 w-4 accent-[#D71920] cursor-pointer shrink-0"
                      />
                      <StatusBadge status={article.status} scheduledAt={article.scheduled_at} />
                    </div>
                    <span className="text-[10.5px] font-semibold text-slate-400 shrink-0">
                      {formatDate(article.created_at)}
                    </span>
                  </div>

                  <div className="flex gap-3">
                    {article.featured_image?.url && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={article.featured_image.url}
                        alt=""
                        className="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-[#090D16]"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/admin/articles/${article.id}/edit`}
                        prefetch={false}
                        className="font-extrabold text-[#101A2C] dark:text-white hover:text-[#D71920] transition-colors line-clamp-2 text-sm leading-snug"
                      >
                        {article.title}
                      </Link>
                      {article.excerpt && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {article.excerpt}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[10.5px] text-slate-500 flex-wrap mt-auto">
                    {catName && (
                      <span className="px-2 py-0.5 bg-white/6 dark:bg-white/10 rounded font-bold text-[#101A2C] dark:text-slate-200">
                        {catName}
                      </span>
                    )}
                    {article.is_breaking && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#D71920]/10 text-[#D71920] font-bold">
                        <Flame className="w-2.5 h-2.5" /> Breaking
                      </span>
                    )}
                    {article.is_featured && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#C8A45D]/15 text-[#8F6F2C] dark:text-[#DEC285] font-bold">
                        <Star className="w-2.5 h-2.5" /> Featured
                      </span>
                    )}
                    <span className="truncate ml-auto">
                      {article.author?.display_name || article.author?.full_name || 'Desk'}
                    </span>
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-[#090D16] border-t border-slate-100 dark:border-[#1F2D45] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 tabular-nums">
                    <Eye className="h-3.5 w-3.5 text-[#D71920]" />
                    {(article.view_count || 0).toLocaleString('en-IN')}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void openQuickPreview(article)}
                      title="Quick preview"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDuplicate(article)}
                      title="Duplicate as Draft"
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {article.status === 'PUBLISHED' && (
                      <Link
                        href={`/${catSlug}/${article.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open live article"
                        className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    )}
                    {canEditArticle(article) && (
                      <Link
                        href={`/admin/articles/${article.id}/edit`}
                        prefetch={false}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#101A2C] dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10"
                      >
                        <Edit className="h-3 w-3" /> Edit
                      </Link>
                    )}
                    {article.status !== 'PUBLISHED' && canPublish && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(article.id, 'PUBLISHED', 'Published')}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                      >
                        Publish
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTargetIds([article.id])}
                        title="Delete article"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Compact Table View */}
      {!loading && articles.length > 0 && view === 'table' && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] overflow-x-auto shadow-xs">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-[#1F2D45] bg-slate-50 dark:bg-[#090D16] text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === articles.length && articles.length > 0}
                    onChange={toggleSelectAll}
                    className="accent-[#D71920]"
                  />
                </th>
                <th className="text-left py-3 px-3">Title</th>
                <th className="text-left py-3 px-3 hidden sm:table-cell">Category</th>
                <th className="text-left py-3 px-3">Status</th>
                <th className="text-left py-3 px-3 hidden md:table-cell">Author</th>
                <th className="text-left py-3 px-3 hidden lg:table-cell">Date</th>
                <th className="text-right py-3 px-3 hidden xl:table-cell">Views</th>
                <th className="text-right py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((article) => {
                const isSelected = selectedIds.includes(article.id);
                return (
                  <tr
                    key={article.id}
                    className="border-b border-slate-100 dark:border-[#1F2D45] last:border-0 hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                  >
                    <td className="py-2.5 px-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(article.id)}
                        className="accent-[#D71920]"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <Link
                        href={`/admin/articles/${article.id}/edit`}
                        prefetch={false}
                        className="font-bold text-[#101A2C] dark:text-white hover:text-[#D71920] line-clamp-1 max-w-xs block"
                      >
                        {article.title}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 hidden sm:table-cell">
                      {article.category?.name || article.categories?.name || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={article.status} scheduledAt={article.scheduled_at} />
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 hidden md:table-cell">
                      {article.author?.display_name || article.author?.full_name || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 hidden lg:table-cell whitespace-nowrap">
                      {formatDate(article.created_at)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 hidden xl:table-cell text-right font-mono tabular-nums">
                      {(article.view_count || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void openQuickPreview(article)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          title="Quick preview"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canEditArticle(article) && (
                          <Link
                            href={`/admin/articles/${article.id}/edit`}
                            prefetch={false}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                            title="Edit"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Link>
                        )}
                        {article.status !== 'PUBLISHED' && canPublish && (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(article.id, 'PUBLISHED', 'Published')}
                            className="px-2 py-1 rounded-lg text-[11px] font-bold text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                          >
                            Publish
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTargetIds([article.id])}
                            className="p-1.5 text-slate-400 hover:text-[#D71920] rounded-lg cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Quick Preview Drawer */}
      {previewArticle && (
        <Portal lockScroll onEscape={() => setPreviewArticle(null)}>
          <div
            className="fixed inset-0 z-[9500] bg-black/65 backdrop-blur-xs flex justify-end"
            onClick={() => setPreviewArticle(null)}
          >
            <div
              className="w-full max-w-xl h-full bg-white dark:bg-[#0D1526] border-l border-slate-200 dark:border-[#1F2D45] flex flex-col shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-3.5 bg-[#D71920] text-white flex items-center justify-between gap-2 shrink-0">
                <span className="text-[11px] font-black uppercase tracking-widest text-[#D71920]">
                  Quick Editorial Preview
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewArticle(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-[#D71920] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <StatusBadge status={previewArticle.status} scheduledAt={previewArticle.scheduled_at} />
                <h2 className="text-xl font-black text-[#101A2C] dark:text-white leading-snug">
                  {previewArticle.title}
                </h2>
                {previewArticle.excerpt && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 border-l-4 border-[#C8A45D] pl-3">
                    {previewArticle.excerpt}
                  </p>
                )}
                {previewArticle.featured_image?.url && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={previewArticle.featured_image.url}
                    alt=""
                    className="w-full aspect-video object-cover rounded-xl bg-slate-100 dark:bg-[#090D16]"
                  />
                )}
                {previewLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-[#D71920]" />
                  </div>
                ) : (
                  <div
                    className="prose-kc text-sm leading-relaxed text-[#171A21] dark:text-slate-200 [&>p]:mb-3"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(previewHtml) }}
                  />
                )}
              </div>
              <div className="px-5 py-3 bg-slate-50 dark:bg-[#090D16] border-t border-slate-100 dark:border-[#1F2D45] flex items-center justify-end gap-2 shrink-0">
                <Link
                  href={`/admin/articles/${previewArticle.id}/edit`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] text-white text-xs font-extrabold"
                >
                  <Edit className="w-3.5 h-3.5" /> Open Full Editor
                </Link>
              </div>
            </div>
          </div>
        </Portal>
      )}

      <AdminConfirmDialog
        open={deleteTargetIds.length > 0}
        title={`${deleteTargetIds.length} आर्टिकल डिलीट करें?`}
        description="चुने गए आर्टिकल्स soft-delete होकर लाइव वेबसाइट से हट जाएंगे।"
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setDeleteTargetIds([])}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default function AdminArticlesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-[#D71920]" />
        </div>
      }
    >
      <ArticlesContent />
    </Suspense>
  );
}
