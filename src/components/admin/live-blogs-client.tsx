'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Radio,
  Plus,
  Search,
  Trash2,
  PauseCircle,
  PlayCircle,
  StopCircle,
  MessageSquare,
  Clock,
  ExternalLink,
  Edit2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminKpiGrid,
  AdminEmptyState,
  AdminConfirmDialog,
} from '@/components/admin/ui';

export interface LiveBlogAdminItem {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: string;
  createdAt: string;
  authorName: string;
  entriesCount: number;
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

export function LiveBlogsClient({
  initialBlogs,
}: {
  initialBlogs: LiveBlogAdminItem[];
}) {
  const [blogs, setBlogs] = React.useState<LiveBlogAdminItem[]>(initialBlogs);
  const [query, setQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | 'ACTIVE' | 'PAUSED' | 'ENDED'>('ALL');
  const [deleteTarget, setDeleteTarget] = React.useState<LiveBlogAdminItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return blogs.filter((b) => {
      if (statusFilter !== 'ALL' && b.status.toUpperCase() !== statusFilter) return false;
      if (q && !b.title.toLowerCase().includes(q) && !(b.description || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [blogs, query, statusFilter]);

  const activeCount = blogs.filter((b) => b.status.toUpperCase() === 'ACTIVE').length;
  const pausedCount = blogs.filter((b) => b.status.toUpperCase() === 'PAUSED').length;
  const endedCount = blogs.filter((b) => b.status.toUpperCase() === 'ENDED').length;
  const totalUpdates = blogs.reduce((sum, b) => sum + b.entriesCount, 0);

  const handleStatusChange = async (blog: LiveBlogAdminItem, nextStatus: 'ACTIVE' | 'PAUSED' | 'ENDED') => {
    try {
      const res = await fetch(`/api/admin/live-blogs/${encodeURIComponent(blog.id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error('Status update failed');
      setBlogs((prev) => prev.map((b) => (b.id === blog.id ? { ...b, status: nextStatus } : b)));
      toast.success(
        nextStatus === 'ACTIVE'
          ? 'Live Blog शुरू हो गया!'
          : nextStatus === 'PAUSED'
            ? 'Live Blog रोका गया'
            : 'Live Blog समाप्त किया गया'
      );
    } catch {
      toast.error('स्टेटस अपडेट नहीं हो सका');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/live-blogs/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setBlogs((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      toast.success('Live Blog हटा दिया गया');
      setDeleteTarget(null);
    } catch {
      toast.error('हटाने में समस्या आई');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="Real-Time Coverage Desk"
        title="Live Blogs"
        description="चुनाव, मैच, बजट और बड़ी घटनाओं की मिनट-दर-मिनट लाइव कमेंट्री यहाँ से चलाएं और नियंत्रित करें।"
        badge={`${blogs.length} Blogs`}
        actions={
          <>
            <Link
              href="/live-blogs"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-sm text-xs font-bold px-3.5 py-2.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#D71920]" /> View Public
            </Link>
            <Link
              href="/admin/live-blogs/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors"
            >
              <Plus className="w-4 h-4" /> Start Live Blog
            </Link>
          </>
        }
      />

      <AdminKpiGrid
        items={[
          { label: 'Live Now', value: activeCount, tone: 'red', icon: Radio },
          { label: 'Paused', value: pausedCount, tone: 'gold', icon: PauseCircle },
          { label: 'Ended', value: endedCount, tone: 'slate', icon: StopCircle },
          { label: 'Total Updates', value: totalUpdates, tone: 'navy', icon: MessageSquare },
        ]}
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Live Blog शीर्षक खोजें…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45] self-start">
          {(['ALL', 'ACTIVE', 'PAUSED', 'ENDED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#D71920] text-white dark:bg-[#D71920]'
                  : 'text-slate-500 hover:text-[#101A2C] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {st === 'ALL' ? 'All' : st === 'ACTIVE' ? 'Live' : st === 'PAUSED' ? 'Paused' : 'Ended'}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <AdminEmptyState
          icon={Radio}
          title="कोई Live Blog नहीं मिला"
          description="किसी बड़े इवेंट या मैच की लाइव अपडेट्स शुरू करने के लिए Start Live Blog पर क्लिक करें।"
          action={
            <Link
              href="/admin/live-blogs/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D71920] text-white text-xs font-extrabold"
            >
              <Plus className="w-4 h-4" /> Start Live Blog
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((blog) => {
            const st = blog.status.toUpperCase();
            return (
              <div
                key={blog.id}
                className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-xs hover:border-[#C8A45D] transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        st === 'ACTIVE'
                          ? 'bg-[#D71920] text-white'
                          : st === 'PAUSED'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                      }`}
                    >
                      {st === 'ACTIVE' && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
                      {st === 'ACTIVE' ? 'Live' : st}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <MessageSquare className="w-3 h-3 text-[#C8A45D]" /> {blog.entriesCount} Updates
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="w-3 h-3" /> {formatIst(blog.createdAt)}
                    </span>
                  </div>
                  <Link
                    href={`/admin/live-blogs/${blog.id}`}
                    className="text-base font-extrabold text-[#101A2C] dark:text-white hover:text-[#D71920] transition-colors block truncate"
                  >
                    {blog.title}
                  </Link>
                  {blog.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      {blog.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/admin/live-blogs/${blog.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#D71920] hover:bg-[#1a2942] text-white text-xs font-bold"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-[#D71920]" /> Manage Updates
                  </Link>
                  {st === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(blog, 'PAUSED')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-bold cursor-pointer"
                    >
                      <PauseCircle className="w-3.5 h-3.5" /> Pause
                    </button>
                  )}
                  {st === 'PAUSED' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(blog, 'ACTIVE')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold cursor-pointer"
                    >
                      <PlayCircle className="w-3.5 h-3.5" /> Resume
                    </button>
                  )}
                  {st !== 'ENDED' && (
                    <button
                      type="button"
                      onClick={() => void handleStatusChange(blog, 'ENDED')}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] text-slate-600 dark:text-slate-300 hover:border-[#D71920] text-xs font-bold cursor-pointer"
                    >
                      <StopCircle className="w-3.5 h-3.5" /> End
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(blog)}
                    aria-label="Delete live blog"
                    className="p-2 rounded-xl text-slate-400 hover:text-[#D71920] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Live Blog हटाएं?"
        description={`"${deleteTarget?.title || ''}" को soft-delete कर दिया जाएगा।`}
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
