'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Radio,
  Users,
  Zap,
  Send,
  Loader2,
  Clock,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminPageHeader, AdminKpiGrid, AdminEmptyState } from '@/components/admin/ui';

export interface CommandAlert {
  id: string;
  title: string;
  priority: number;
  is_active: boolean;
  created_at: string;
}

export interface CommandMember {
  id: string;
  fullName: string;
  roleName: string;
}

export interface CommandArticle {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  publishedAt: string | null;
}

interface CommandCenterClientProps {
  initialAlerts: CommandAlert[];
  teamMembers: CommandMember[];
  recentPublished: CommandArticle[];
}

function formatIst(iso?: string | null): string {
  if (!iso) return '—';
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

export function CommandCenterClient({
  initialAlerts,
  teamMembers,
  recentPublished,
}: CommandCenterClientProps) {
  const [alerts, setAlerts] = React.useState<CommandAlert[]>(initialAlerts);
  const [headline, setHeadline] = React.useState('');
  const [priority, setPriority] = React.useState(8);
  const [sending, setSending] = React.useState(false);

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!headline.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/breaking-news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: headline.trim(),
          priority,
          is_active: true,
        }),
      });
      const json = (await res.json()) as { data?: CommandAlert; error?: string };
      if (!res.ok || !json.data) throw new Error(json.error || 'Dispatch failed');
      setAlerts((prev) => [json.data as CommandAlert, ...prev]);
      setHeadline('');
      toast.success('ब्रेकिंग अलर्ट असली लाइव टिकर पर प्रकाशित हो गया!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'अलर्ट भेजने में समस्या आई');
    } finally {
      setSending(false);
    }
  };

  const activeAlerts = alerts.filter((a) => a.is_active).length;

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="Real-Time Operations"
        title="Live News Command Center"
        description="असली Supabase डेटा से जुड़ा कंट्रोल डेस्क — लाइव ब्रेकिंग टिकर, सक्रिय न्यूज़रूम टीम और नवीनतम प्रकाशित खबरें।"
        badge={`${activeAlerts} Live Tickers`}
        actions={
          <Link
            href="/admin/breaking-news"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-sm text-xs font-bold px-3.5 py-2.5"
          >
            Manage All Tickers
          </Link>
        }
      />

      <AdminKpiGrid
        columns={3}
        items={[
          { label: 'Active Breaking Alerts', value: activeAlerts, tone: 'red', icon: Zap },
          { label: 'Active Newsroom Team', value: teamMembers.length, tone: 'navy', icon: Users },
          { label: 'Recent Live Reports', value: recentPublished.length, tone: 'emerald', icon: FileText },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real Breaking News Dispatcher */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-2">
            <Radio className="w-4 h-4 text-[#D71920]" /> Quick Breaking Ticker
          </h2>
          <form onSubmit={handleDispatch} className="space-y-3">
            <textarea
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              rows={3}
              maxLength={220}
              required
              placeholder="बड़ी खबर की हेडलाइन लिखें (यह तुरंत होमपेज टिकर पर दिखेगी)…"
              className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] p-3 text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-500">
                Priority
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value) || 5)}
                  className="w-16 rounded-lg border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-2 py-1 text-xs font-bold text-[#101A2C] dark:text-white"
                />
              </label>
              <button
                type="submit"
                disabled={sending || !headline.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Publish Live
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-slate-100 dark:border-[#1F2D45] space-y-2">
            <p className="text-[10.5px] font-black uppercase tracking-wider text-slate-400">
              Latest Active Tickers
            </p>
            {alerts.length === 0 ? (
              <p className="text-xs text-slate-400">अभी कोई सक्रिय ब्रेकिंग अलर्ट नहीं है।</p>
            ) : (
              <ul className="space-y-2">
                {alerts.slice(0, 6).map((a) => (
                  <li
                    key={a.id}
                    className="rounded-xl border border-slate-100 dark:border-[#1F2D45] bg-slate-50/80 dark:bg-[#0B1220] p-2.5 text-xs space-y-1"
                  >
                    <p className="font-bold text-[#101A2C] dark:text-white line-clamp-2">{a.title}</p>
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Priority {a.priority}</span>
                      <span>{formatIst(a.created_at)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Real Active Team */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#C8A45D]" /> Active Newsroom Team
            </h2>
            <Link href="/admin/users" className="text-[11px] font-bold text-[#D71920] hover:underline">
              Manage
            </Link>
          </div>
          {teamMembers.length === 0 ? (
            <AdminEmptyState icon={Users} title="कोई सक्रिय सदस्य नहीं" className="py-8 border-none bg-transparent" />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1F2D45]">
              {teamMembers.map((m) => (
                <li key={m.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#101A2C] dark:text-white truncate">{m.fullName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/8 dark:bg-white/10 text-[10px] font-bold text-[#101A2C] dark:text-[#DEC285] shrink-0">
                    {m.roleName}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Real Latest Published Reports */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-xs space-y-3">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-600" /> Latest Published Wire
          </h2>
          {recentPublished.length === 0 ? (
            <AdminEmptyState icon={FileText} title="कोई प्रकाशित रिपोर्ट नहीं" className="py-8 border-none bg-transparent" />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1F2D45]">
              {recentPublished.map((art) => (
                <li key={art.id} className="py-2.5 space-y-1">
                  <Link
                    href={`/${art.categorySlug}/${art.slug}`}
                    target="_blank"
                    className="text-xs font-bold text-[#101A2C] dark:text-white hover:text-[#D71920] line-clamp-2 inline-flex items-start gap-1"
                  >
                    <span>{art.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 mt-0.5 opacity-60" />
                  </Link>
                  <p className="text-[10.5px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {formatIst(art.publishedAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
