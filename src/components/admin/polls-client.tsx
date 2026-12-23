'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  BarChart2,
  Plus,
  Trash2,
  Power,
  Users,
  CheckCircle2,
  PauseCircle,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminKpiGrid,
  AdminEmptyState,
  AdminConfirmDialog,
} from '@/components/admin/ui';

export interface PollOption {
  text: string;
  votes: number;
}

export interface PollAdminItem {
  id: string;
  key: string;
  question: string;
  options: PollOption[];
  isActive: boolean;
  totalVotes: number;
}

export function PollsClient({
  initialPolls,
}: {
  initialPolls: PollAdminItem[];
}) {
  const [polls, setPolls] = React.useState<PollAdminItem[]>(initialPolls);
  const [query, setQuery] = React.useState('');
  const [deleteTarget, setDeleteTarget] = React.useState<PollAdminItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return polls;
    return polls.filter((p) => p.question.toLowerCase().includes(q));
  }, [polls, query]);

  const activeCount = polls.filter((p) => p.isActive).length;
  const totalVotes = polls.reduce((sum, p) => sum + p.totalVotes, 0);

  const handleToggle = async (poll: PollAdminItem) => {
    try {
      const res = await fetch('/api/admin/polls', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: poll.key, isActive: !poll.isActive }),
      });
      if (!res.ok) throw new Error('Update failed');
      setPolls((prev) =>
        prev.map((p) => (p.key === poll.key ? { ...p, isActive: !poll.isActive } : p))
      );
      toast.success(!poll.isActive ? 'Poll चालू हो गया!' : 'Poll बंद किया गया');
    } catch {
      toast.error('स्टेटस अपडेट नहीं हो सका');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/polls?key=${encodeURIComponent(deleteTarget.key)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setPolls((prev) => prev.filter((p) => p.key !== deleteTarget.key));
      toast.success('Poll हटा दिया गया');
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
        kicker="Reader Engagement Desk"
        title="Polls & Opinions"
        description="पाठक जनमत पोल बनाएं, लाइव वोट प्रतिशत देखें और एक क्लिक में चालू/बंद करें।"
        badge={`${polls.length} Polls`}
        actions={
          <Link
            href="/admin/polls/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors"
          >
            <Plus className="w-4 h-4" /> Create Poll
          </Link>
        }
      />

      <AdminKpiGrid
        items={[
          { label: 'Total Polls', value: polls.length, tone: 'navy', icon: BarChart2 },
          { label: 'Active Now', value: activeCount, tone: 'emerald', icon: CheckCircle2 },
          { label: 'Closed', value: polls.length - activeCount, tone: 'slate', icon: PauseCircle },
          { label: 'Total Votes', value: totalVotes, tone: 'gold', icon: Users },
        ]}
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="पोल सवाल खोजें…"
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] text-xs font-semibold outline-none focus:border-[#D71920]"
        />
      </div>

      {filtered.length === 0 ? (
        <AdminEmptyState
          icon={BarChart2}
          title="कोई Poll नहीं मिला"
          description="पाठकों की राय जानने के लिए अपना पहला जनमत पोल बनाएं।"
          action={
            <Link
              href="/admin/polls/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D71920] text-white text-xs font-extrabold"
            >
              <Plus className="w-4 h-4" /> Create Poll
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((poll) => (
            <div
              key={poll.id}
              className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-xs space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-extrabold text-[#101A2C] dark:text-white leading-snug">
                    {poll.question}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase shrink-0 ${
                      poll.isActive
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300'
                    }`}
                  >
                    {poll.isActive ? 'Active' : 'Closed'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {poll.options.map((opt, idx) => {
                    const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 1000) / 10 : 0;
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                          <span className="truncate pr-2">{opt.text}</span>
                          <span className="tabular-nums shrink-0 text-[11px] text-slate-500">
                            {opt.votes} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-[#0B1220] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#D71920] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#1F2D45]">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 tabular-nums">
                  <Users className="w-3.5 h-3.5 text-[#C8A45D]" /> {poll.totalVotes.toLocaleString('en-IN')} votes
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleToggle(poll)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#C8A45D] cursor-pointer"
                  >
                    <Power className="w-3 h-3" /> {poll.isActive ? 'Close' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(poll)}
                    aria-label="Delete poll"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Poll हटाएं?"
        description={`"${deleteTarget?.question || ''}" को स्थायी रूप से हटा दिया जाएगा।`}
        confirmLabel="Delete Poll"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
