'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Plus, Search, LayoutGrid, List, Eye,
  Edit, Clock, CheckCircle2, FileText, Loader2, Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { hasPermission } from '@/config/permissions';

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
  category?: { name: string; slug: string } | null;
  categories?: { name: string; slug: string } | null;
  author: { id?: string; full_name?: string; display_name?: string } | null;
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
    PUBLISHED: { label: 'Published', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
    DRAFT: { label: 'Draft', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
    IN_REVIEW: { label: 'In Review', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' },
    APPROVED: { label: 'Approved', cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300' },
    ARCHIVED: { label: 'Archived', cls: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' },
    REJECTED: { label: 'Rejected', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  };
  const s = map[status] || { label: status, cls: 'bg-zinc-100 text-zinc-600' };
  const isScheduled = Boolean(scheduledAt && status !== 'PUBLISHED');
  return (
    <span className="inline-flex items-center gap-1.5 flex-wrap">
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${s.cls}`}>
        {s.label}
      </span>
      {isScheduled && (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#C8A45D]/15 text-[#8F6F2C] dark:text-[#C8A45D] text-[9.5px] font-bold">
          <Clock className="w-2.5 h-2.5" /> Scheduled
        </span>
      )}
    </span>
  );
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function ArticlesContent() {
  const searchParams = useSearchParams();
  const [articles, setArticles] = React.useState<Article[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [view, setView] = React.useState<'card' | 'table'>('card');
  const [statusFilter, setStatusFilter] = React.useState(searchParams.get('status') || 'ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [sessionUserId, setSessionUserId] = React.useState<string>('');
  const [roleSlug, setRoleSlug] = React.useState<string>('');

  React.useEffect(() => {
    let active = true;
    fetch('/api/auth/session')
      .then((r) => (r.ok ? r.json() : { data: null }))
      .then((json) => {
        if (!active || !json?.data) return;
        setSessionUserId(json.data.id || '');
        setRoleSlug(json.data.role?.slug || '');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const canPublish = roleSlug ? hasPermission(roleSlug, 'articles', 'publish') : false;
  const canDelete = roleSlug ? hasPermission(roleSlug, 'articles', 'delete') : false;
  const isPersonalAuthorRole = ['reporter', 'district-reporter', 'contributor', 'ceo'].includes(roleSlug);
  const canEditArticle = (article: Article) =>
    !isPersonalAuthorRole || !sessionUserId || article.author?.id === sessionUserId;

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchArticles = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (debouncedSearch) params.set('search', debouncedSearch);
    params.set('pageSize', '30');

    try {
      const r = await fetch(`/api/articles?${params}`);
      const data = await r.json();
      setArticles(data.data ?? []);
      setTotal(data.meta?.total ?? 0);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [statusFilter, debouncedSearch]);

  React.useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (debouncedSearch) params.set('search', debouncedSearch);
    params.set('pageSize', '30');

    fetch(`/api/articles?${params}`)
      .then(r => r.json())
      .then(data => {
        if (!cancelled) {
          setArticles(data.data ?? []);
          setTotal(data.meta?.total ?? 0);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [statusFilter, debouncedSearch]);

  const handleStatusChange = async (id: string, nextStatus: string, label: string) => {
    try {
      const res = await fetch(`/api/articles/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error || 'Failed to update article status');
        return;
      }
      toast.success(`Article moved to ${label}`);
      fetchArticles();
    } catch {
      toast.error('Failed to update article status');
    }
  };

  const handlePublish = (id: string) => handleStatusChange(id, 'PUBLISHED', 'Published');

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/articles/${id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error || 'Failed to delete article');
        return;
      }
      toast.success('Article deleted');
      fetchArticles();
    } catch {
      toast.error('Failed to delete article');
    }
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-50">Articles</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {total} article{total !== 1 ? 's' : ''} total
          </p>
        </div>
        <Link
          href="/admin/articles/new"
          className="inline-flex items-center gap-2 rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-sm font-bold px-5 py-2.5 transition-all shadow-md hover:shadow-lg self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New Article
        </Link>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search articles..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#0D1320] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#D90429]/25 focus:border-[#D90429] transition-all shadow-sm"
          />
        </div>

        {/* Status tabs */}
        <div className="flex items-center gap-1 bg-white dark:bg-[#0D1320] border border-slate-200/80 dark:border-white/10 rounded-xl p-1 shadow-sm overflow-x-auto">
          {STATUS_TABS.map(tab => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                statusFilter === tab.value
                  ? 'bg-[#D90429] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-1 bg-white dark:bg-[#0D1320] border border-slate-200/80 dark:border-white/10 rounded-xl p-1 shadow-sm self-start">
          <button
            onClick={() => setView('card')}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${view === 'card' ? 'bg-[#D90429] text-white shadow-sm' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView('table')}
            className={`p-1.5 rounded-lg transition-all cursor-pointer ${view === 'table' ? 'bg-[#D90429] text-white shadow-sm' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'}`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-[#D90429]" />
        </div>
      )}

      {/* Empty */}
      {!loading && articles.length === 0 && (
        <div className="text-center py-16 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800">
          <FileText className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500 dark:text-zinc-400 font-medium mb-3">No articles found</p>
          <Link
            href="/admin/articles/new"
            className="inline-flex items-center gap-2 bg-[#D90429] text-white rounded-xl px-5 py-2.5 text-sm font-bold hover:bg-red-700 transition-all"
          >
            <Plus className="h-4 w-4" />
            Create First Article
          </Link>
        </div>
      )}

      {/* Card View */}
      {!loading && articles.length > 0 && view === 'card' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {articles.map(article => (
            <div
              key={article.id}
              className="group rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1320] p-5 flex flex-col gap-3 shadow-sm hover:shadow-lg hover:border-[#D90429]/30 hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="flex items-start justify-between gap-2">
                <StatusBadge status={article.status} scheduledAt={article.scheduled_at} />
                <span className="text-[11px] text-zinc-400">
                  {formatDate(article.created_at)}
                </span>
              </div>

              <div>
                <Link
                  href={`/admin/articles/${article.id}/edit`}
                  prefetch={false}
                  className="font-bold text-zinc-900 dark:text-zinc-50 hover:text-[#D90429] transition-colors line-clamp-2 text-base leading-snug"
                >
                  {article.title}
                </Link>
                {article.excerpt && (
                  <p className="text-xs text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                    {article.excerpt}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-zinc-400 flex-wrap">
                {(article.category?.name || article.categories?.name) && (
                  <span className="px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-full font-medium text-zinc-600 dark:text-zinc-400">
                    {article.category?.name || article.categories?.name}
                  </span>
                )}
                {(article.author?.display_name || article.author?.full_name) && (
                  <span>by {article.author?.display_name || article.author?.full_name}</span>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center gap-1 text-xs text-zinc-400">
                  <Eye className="h-3 w-3" />
                  {(article.view_count || 0).toLocaleString()} views
                </div>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {canEditArticle(article) && (
                    <Link
                      href={`/admin/articles/${article.id}/edit`}
                      prefetch={false}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-50 transition-all"
                    >
                      <Edit className="h-3 w-3" /> Edit
                    </Link>
                  )}
                  {article.status === 'DRAFT' && canEditArticle(article) && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(article.id, 'IN_REVIEW', 'In Review')}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-all cursor-pointer"
                    >
                      Review
                    </button>
                  )}
                  {article.status === 'IN_REVIEW' && canPublish && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(article.id, 'APPROVED', 'Approved')}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition-all cursor-pointer"
                    >
                      Approve
                    </button>
                  )}
                  {article.status !== 'PUBLISHED' && canPublish && (
                    <button
                      type="button"
                      onClick={() => void handlePublish(article.id)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-all cursor-pointer"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Publish
                    </button>
                  )}
                  {article.status === 'IN_REVIEW' && !canPublish && roleSlug && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30">
                      <Clock className="h-3 w-3" /> एडिटर रिव्यू लंबित
                    </span>
                  )}
                  {article.status === 'PUBLISHED' && canPublish && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(article.id, 'ARCHIVED', 'Archived')}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-all cursor-pointer"
                    >
                      Archive
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(article.id)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all cursor-pointer"
                      title="Delete article"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Table View */}
      {!loading && articles.length > 0 && view === 'table' && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                  <th className="text-left py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-400">Title</th>
                  <th className="text-left py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-400 hidden sm:table-cell">Category</th>
                  <th className="text-left py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-400">Status</th>
                  <th className="text-left py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-400 hidden md:table-cell">Author</th>
                  <th className="text-left py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-400 hidden lg:table-cell">Date</th>
                  <th className="text-right py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-400 hidden xl:table-cell">Views</th>
                  <th className="text-right py-3 px-4 font-semibold text-zinc-600 dark:text-zinc-400">Actions</th>
                </tr>
              </thead>
              <tbody>
                {articles.map(article => (
                  <tr key={article.id} className="border-b border-zinc-100 dark:border-zinc-800 last:border-0 hover:bg-zinc-50 dark:hover:bg-zinc-900/60 transition-colors">
                    <td className="py-3 px-4">
                      <Link href={`/admin/articles/${article.id}/edit`} prefetch={false} className="font-medium text-zinc-900 dark:text-zinc-50 hover:text-[#D90429] line-clamp-1 max-w-xs block transition-colors">
                        {article.title}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-zinc-500 hidden sm:table-cell">{article.category?.name || article.categories?.name || '—'}</td>
                    <td className="py-3 px-4"><StatusBadge status={article.status} scheduledAt={article.scheduled_at} /></td>
                    <td className="py-3 px-4 text-zinc-500 hidden md:table-cell">{article.author?.display_name || article.author?.full_name || '—'}</td>
                    <td className="py-3 px-4 text-zinc-500 hidden lg:table-cell whitespace-nowrap">{formatDate(article.created_at)}</td>
                    <td className="py-3 px-4 text-zinc-500 hidden xl:table-cell text-right font-mono text-xs">{(article.view_count || 0).toLocaleString()}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canEditArticle(article) && (
                          <Link href={`/admin/articles/${article.id}/edit`} prefetch={false} className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-50 transition-colors px-2 py-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800">
                            <Edit className="h-3 w-3" /> Edit
                          </Link>
                        )}
                        {article.status === 'IN_REVIEW' && canPublish && (
                          <button type="button" onClick={() => void handleStatusChange(article.id, 'APPROVED', 'Approved')} className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer">
                            Approve
                          </button>
                        )}
                        {article.status !== 'PUBLISHED' && canPublish && (
                          <button type="button" onClick={() => void handlePublish(article.id)} className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:bg-emerald-50 px-2 py-1 rounded-lg transition-colors cursor-pointer">
                            <CheckCircle2 className="h-3 w-3" /> Publish
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(article.id)}
                            className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer"
                            title="Delete article"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminArticlesPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center py-16"><div className="h-8 w-8 animate-spin rounded-full border-4 border-[#D90429] border-t-transparent" /></div>}>
      <ArticlesContent />
    </Suspense>
  );
}
