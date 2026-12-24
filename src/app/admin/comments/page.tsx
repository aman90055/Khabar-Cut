'use client';

import * as React from 'react';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Check,
  X,
  ShieldAlert,
  MessageSquare,
  Trash2,
  Search,
  Loader2,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminKpiGrid,
  AdminEmptyState,
  AdminConfirmDialog,
} from '@/components/admin/ui';

interface CommentItem {
  id: string;
  body: string;
  status: string;
  created_at: string;
  author_name: string;
  author_email: string;
  article?: { title: string; slug: string } | null;
}

interface TabCounts {
  pending: number;
  approved: number;
  rejected: number;
  spam: number;
}

function formatIst(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function CommentsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const status = (searchParams.get('status') || 'pending').toLowerCase();

  const [comments, setComments] = React.useState<CommentItem[]>([]);
  const [counts, setCounts] = React.useState<TabCounts>({
    pending: 0,
    approved: 0,
    rejected: 0,
    spam: 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [query, setQuery] = React.useState('');
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [deleteIds, setDeleteIds] = React.useState<string[]>([]);

  const fetchComments = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/comments?status=${encodeURIComponent(status)}`, {
        cache: 'no-store',
      });
      const data = (await res.json()) as {
        data?: CommentItem[];
        counts?: TabCounts;
      };
      setComments(Array.isArray(data.data) ? data.data : []);
      if (data.counts) setCounts(data.counts);
      setSelectedIds([]);
    } catch {
      toast.error('टिप्पणियाँ लोड नहीं हो सकीं');
    } finally {
      setLoading(false);
    }
  }, [status]);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/comments?status=${encodeURIComponent(status)}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data: { data?: CommentItem[]; counts?: TabCounts }) => {
        if (cancelled) return;
        setComments(Array.isArray(data.data) ? data.data : []);
        if (data.counts) setCounts(data.counts);
        setSelectedIds([]);
      })
      .catch(() => {
        if (!cancelled) toast.error('टिप्पणियाँ लोड नहीं हो सकीं');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [status]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return comments;
    return comments.filter(
      (c) =>
        c.body.toLowerCase().includes(q) ||
        c.author_name.toLowerCase().includes(q) ||
        (c.article?.title || '').toLowerCase().includes(q)
    );
  }, [comments, query]);

  const handleBulkStatus = async (ids: string[], nextStatus: string, label: string) => {
    if (ids.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, status: nextStatus }),
      });
      if (!res.ok) throw new Error('Update failed');
      toast.success(`${ids.length} टिप्पणी ${label} की गईं!`);
      await fetchComments();
    } catch {
      toast.error('अपडेट करने में समस्या आई');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteIds.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch('/api/admin/comments', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: deleteIds }),
      });
      if (!res.ok) throw new Error('Delete failed');
      toast.success(`${deleteIds.length} टिप्पणी हटाई गईं`);
      setDeleteIds([]);
      await fetchComments();
    } catch {
      toast.error('हटाने में समस्या आई');
    } finally {
      setBusy(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const tabs: Array<{ key: keyof TabCounts; label: string }> = [
    { key: 'pending', label: 'Pending' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'spam', label: 'Spam' },
  ];

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="Community Moderation"
        title="Comments Moderation"
        description="पाठकों की टिप्पणियों के असली counts, Bulk Approve/Reject/Spam और सुरक्षित मॉडरेशन।"
        badge={`${counts.pending + counts.approved + counts.rejected + counts.spam} Total`}
      />

      <AdminKpiGrid
        items={[
          { label: 'Pending', value: counts.pending, tone: 'gold', icon: Clock },
          { label: 'Approved', value: counts.approved, tone: 'emerald', icon: CheckCircle2 },
          { label: 'Rejected', value: counts.rejected, tone: 'slate', icon: XCircle },
          { label: 'Spam', value: counts.spam, tone: 'red', icon: ShieldAlert },
        ]}
      />

      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45] overflow-x-auto">
          {tabs.map((tab) => {
            const active = status === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => router.push(`/admin/comments?status=${tab.key}`)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#D71920] text-white dark:bg-[#D71920]'
                    : 'text-slate-500 hover:text-[#101A2C] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-white/10'
                  }`}
                >
                  {counts[tab.key]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 max-w-sm md:ml-auto">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="टिप्पणी या पाठक खोजें…"
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] text-xs font-semibold outline-none focus:border-[#D71920]"
          />
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="rounded-xl bg-[#D71920] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-md">
          <span className="text-xs font-bold">{selectedIds.length} selected</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBulkStatus(selectedIds, 'APPROVED', 'Approved')}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-bold cursor-pointer"
            >
              Approve All
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBulkStatus(selectedIds, 'REJECTED', 'Rejected')}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold cursor-pointer"
            >
              Reject All
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBulkStatus(selectedIds, 'SPAM', 'Marked Spam')}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-[11px] font-bold cursor-pointer"
            >
              Spam
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setDeleteIds(selectedIds)}
              className="px-3 py-1.5 rounded-lg bg-[#D71920] hover:bg-[#AE1218] text-[11px] font-bold cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-[#D71920]" />
        </div>
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          icon={MessageSquare}
          title={`कोई ${status} टिप्पणी नहीं है`}
          description="जब पाठक खबरों पर टिप्पणी करेंगे तो वे यहाँ मॉडरेशन के लिए दिखेंगी।"
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const selected = selectedIds.includes(c.id);
            return (
              <div
                key={c.id}
                className={`rounded-2xl border p-5 bg-white dark:bg-[#0D1526] shadow-xs flex flex-col sm:flex-row gap-4 transition-colors ${
                  selected ? 'border-[#D71920] ring-2 ring-[#D71920]/15' : 'border-slate-200/80 dark:border-[#1F2D45]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => toggleSelect(c.id)}
                  className="h-4 w-4 accent-[#D71920] mt-1 shrink-0 cursor-pointer"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <strong className="text-[#101A2C] dark:text-white">{c.author_name}</strong>
                    {c.author_email && <span className="text-slate-400">({c.author_email})</span>}
                    <span className="text-[10.5px] text-slate-400 ml-auto">{formatIst(c.created_at)}</span>
                  </div>
                  <p className="text-sm text-[#171A21] dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {c.body}
                  </p>
                  {c.article?.title && (
                    <Link
                      href={`/article/${c.article.slug}`}
                      target="_blank"
                      className="text-[11px] font-semibold text-[#D71920] hover:underline inline-block truncate max-w-lg"
                    >
                      Article: {c.article.title}
                    </Link>
                  )}
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-end gap-1.5 shrink-0">
                  {status !== 'approved' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleBulkStatus([c.id], 'APPROVED', 'Approved')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                  {status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleBulkStatus([c.id], 'REJECTED', 'Rejected')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200 text-[11px] font-bold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleteIds([c.id])}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] hover:bg-red-50 cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminConfirmDialog
        open={deleteIds.length > 0}
        title={`${deleteIds.length} टिप्पणी स्थायी रूप से हटाएं?`}
        description="यह कार्रवाई वापस नहीं ली जा सकती।"
        confirmLabel="Delete"
        busy={busy}
        onCancel={() => setDeleteIds([])}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export default function CommentsAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-[#D71920]" />
        </div>
      }
    >
      <CommentsContent />
    </Suspense>
  );
}
