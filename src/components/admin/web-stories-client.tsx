'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Plus,
  Search,
  Trash2,
  ExternalLink,
  Copy,
  Check,
  Power,
  Layers,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminKpiGrid,
  AdminEmptyState,
  AdminConfirmDialog,
} from '@/components/admin/ui';

export interface WebStoryAdminItem {
  id: string;
  title: string;
  slug: string;
  coverImageUrl: string;
  status: string;
  slideCount: number;
  createdAt: string;
}

export function WebStoriesClient({
  initialStories,
}: {
  initialStories: WebStoryAdminItem[];
}) {
  const [stories, setStories] = React.useState<WebStoryAdminItem[]>(initialStories);
  const [query, setQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL');
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<WebStoryAdminItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return stories.filter((s) => {
      const st = s.status.toUpperCase() === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT';
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (q && !s.title.toLowerCase().includes(q) && !s.slug.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [stories, query, statusFilter]);

  const publishedCount = stories.filter((s) => s.status.toUpperCase() === 'PUBLISHED').length;
  const draftCount = stories.length - publishedCount;
  const totalSlides = stories.reduce((sum, s) => sum + s.slideCount, 0);

  const handleToggleStatus = async (story: WebStoryAdminItem) => {
    const nextStatus = story.status.toUpperCase() === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      const res = await fetch('/api/web-stories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: story.id, status: nextStatus }),
      });
      if (!res.ok) throw new Error('Update failed');
      setStories((prev) =>
        prev.map((s) => (s.id === story.id ? { ...s, status: nextStatus } : s))
      );
      toast.success(nextStatus === 'PUBLISHED' ? 'Web Story लाइव हो गई!' : 'Web Story Draft में भेजी गई');
    } catch {
      toast.error('स्टेटस अपडेट नहीं हो सका');
    }
  };

  const handleCopyLink = async (story: WebStoryAdminItem) => {
    const url = `https://khabarcut.in/web-stories/${story.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(story.id);
      toast.success('Story लिंक कॉपी हो गया!');
      setTimeout(() => setCopiedId((prev) => (prev === story.id ? null : prev)), 1800);
    } catch {
      toast.error('लिंक कॉपी नहीं हो सका');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/web-stories?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setStories((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      toast.success('Web Story हटा दी गई');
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
        kicker="Visual Stories Studio"
        title="Web Stories"
        description="मोबाइल-फ़र्स्ट 9:16 विज़ुअल न्यूज़ कार्ड्स बनाएं, प्रकाशित करें और Google Discover के लिए तैयार रखें।"
        badge={`${stories.length} Stories`}
        actions={
          <>
            <Link
              href="/web-stories"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-sm text-xs font-bold px-3.5 py-2.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#D71920]" /> View Public
            </Link>
            <Link
              href="/admin/web-stories/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors"
            >
              <Plus className="w-4 h-4" /> Create Story
            </Link>
          </>
        }
      />

      <AdminKpiGrid
        items={[
          { label: 'Total Stories', value: stories.length, tone: 'navy', icon: BookOpen },
          { label: 'Published', value: publishedCount, tone: 'emerald', icon: CheckCircle2 },
          { label: 'Drafts', value: draftCount, tone: 'gold', icon: Clock },
          { label: 'Total Slides', value: totalSlides, tone: 'red', icon: Layers },
        ]}
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Web Story शीर्षक या slug खोजें…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45] self-start">
          {(['ALL', 'PUBLISHED', 'DRAFT'] as const).map((st) => (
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
              {st === 'ALL' ? 'All' : st === 'PUBLISHED' ? 'Live' : 'Draft'}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <AdminEmptyState
          icon={BookOpen}
          title="कोई Web Story नहीं मिली"
          description="अपनी पहली 9:16 विज़ुअल स्टोरी बनाकर पाठकों को आकर्षित करें।"
          action={
            <Link
              href="/admin/web-stories/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D71920] text-white text-xs font-extrabold"
            >
              <Plus className="w-4 h-4" /> Create Story
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((story) => {
            const isLive = story.status.toUpperCase() === 'PUBLISHED';
            return (
              <div
                key={story.id}
                className="group rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] overflow-hidden shadow-xs hover:border-[#C8A45D] transition-all flex flex-col"
              >
                <div className="relative aspect-[9/14] bg-white overflow-hidden">
                  {story.coverImageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={story.coverImageUrl}
                      alt={story.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/30">
                      <BookOpen className="w-10 h-10" />
                    </div>
                  )}
                  <span
                    className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider shadow ${
                      isLive ? 'bg-emerald-600 text-white' : 'bg-[#D71920]/90 text-[#D71920]'
                    }`}
                  >
                    {isLive ? 'Live' : 'Draft'}
                  </span>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/65 text-white text-[9.5px] font-bold">
                    {story.slideCount} Slides
                  </span>
                </div>

                <div className="p-3 space-y-2.5 flex-1 flex flex-col justify-between">
                  <h3 className="text-xs font-extrabold text-[#101A2C] dark:text-white leading-snug line-clamp-2">
                    {story.title}
                  </h3>

                  <div className="flex items-center justify-between gap-1 pt-2 border-t border-slate-100 dark:border-[#1F2D45]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleToggleStatus(story)}
                        title={isLive ? 'Move to Draft' : 'Publish'}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-emerald-600 cursor-pointer"
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyLink(story)}
                        title="Copy link"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                      >
                        {copiedId === story.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(story)}
                      title="Delete story"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Web Story हटाएं?"
        description={`"${deleteTarget?.title || ''}" को soft-delete कर दिया जाएगा।`}
        confirmLabel="Delete Story"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
