'use client';

import * as React from 'react';
import {
  Mail,
  Send,
  Users,
  CheckCircle2,
  Download,
  Search,
  Eye,
  Loader2,
  FlaskConical,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AdminPageHeader,
  AdminKpiGrid,
  AdminEmptyState,
  AdminConfirmDialog,
} from '@/components/admin/ui';

interface SubscriberRow {
  id: string;
  email: string;
  name?: string | null;
  status?: string | null;
  source?: string | null;
  created_at?: string | null;
}

function csvCell(raw: unknown): string {
  const s = String(raw ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function NewslettersAdminPage() {
  const [subscribers, setSubscribers] = React.useState<SubscriberRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [query, setQuery] = React.useState('');

  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('');
  const [showPreview, setShowPreview] = React.useState(false);
  const [sending, setSending] = React.useState<'test' | 'all' | null>(null);
  const [confirmBroadcast, setConfirmBroadcast] = React.useState(false);

  React.useEffect(() => {
    fetch('/api/admin/subscriptions/subscribers', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
        setSubscribers(list as SubscriberRow[]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredSubs = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return subscribers;
    return subscribers.filter(
      (s) =>
        s.email.toLowerCase().includes(q) ||
        (s.name || '').toLowerCase().includes(q)
    );
  }, [subscribers, query]);

  const activeCount = subscribers.filter(
    (s) => String(s.status || 'ACTIVE').toUpperCase() === 'ACTIVE'
  ).length;

  const dispatchBroadcast = async (mode: 'test' | 'all') => {
    if (!subject.trim() || !body.trim()) {
      toast.error('Subject और Message दोनों आवश्यक हैं');
      return;
    }
    setSending(mode);
    try {
      const res = await fetch('/api/admin/newsletter/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim(),
          content: body.trim(),
          mode,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        sent?: number;
        failed?: number;
        provider?: string;
        error?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ईमेल भेजने में समस्या आई');
      }
      if (mode === 'test') {
        toast.success(`Test ईमेल आपके इनबॉक्स में भेजा गया (${json.provider})!`);
      } else {
        toast.success(`${json.sent} सब्सक्राइबर्स को ईमेल भेजा गया (${json.failed || 0} विफल)!`);
        setSubject('');
        setBody('');
        setConfirmBroadcast(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Newsletter dispatch failed');
    } finally {
      setSending(null);
    }
  };

  const handleExportCsv = () => {
    if (subscribers.length === 0) {
      toast.info('Export करने के लिए कोई सब्सक्राइबर नहीं है');
      return;
    }
    const header = ['Email', 'Name', 'Status', 'Source', 'Joined'].map(csvCell).join(',');
    const rows = subscribers.map((s) =>
      [s.email, s.name || '', s.status || 'ACTIVE', s.source || '', s.created_at || '']
        .map(csvCell)
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khabar-cut-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${subscribers.length} subscribers CSV में export हुए!`);
  };

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="Audience Broadcast Desk"
        title="Newsletter Center"
        description="सक्रिय पाठकों को असली ब्रांडेड ईमेल डाइजेस्ट भेजें (Gmail SMTP / Resend) और सब्सक्राइबर सूची प्रबंधन करें।"
        badge={`${subscribers.length} Subscribers`}
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-sm text-xs font-bold px-3.5 py-2.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#D71920]" /> Export CSV
          </button>
        }
      />

      <AdminKpiGrid
        columns={3}
        items={[
          { label: 'Total Subscribers', value: subscribers.length, tone: 'navy', icon: Users },
          { label: 'Active Readers', value: activeCount, tone: 'emerald', icon: CheckCircle2 },
          { label: 'Batch Cap', value: '50 / send', tone: 'gold', icon: Mail, hint: 'Safe SMTP rate limit' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Composer */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-[#D71920]" /> Compose Email Broadcast
            </h2>
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-[#C8A45D] cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" /> {showPreview ? 'Edit' : 'Preview'}
            </button>
          </div>

          {showPreview ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#24344F] overflow-hidden bg-[#F7F8FA] p-4">
              <div className="max-w-lg mx-auto rounded-xl overflow-hidden border border-slate-200 bg-white">
                <div className="bg-white px-5 py-4 border-b-4 border-[#D71920]">
                  <p className="text-lg font-black text-white">
                    KHABAR <span className="text-[#D71920]">CUT</span>
                  </p>
                  <p className="text-[9px] font-bold tracking-[0.2em] text-[#D71920]">
                    FAST • FACTUAL • FEARLESS
                  </p>
                </div>
                <div className="p-5 space-y-3 text-slate-800">
                  <h3 className="text-lg font-extrabold text-[#101A2C]">
                    {subject || 'Email Subject Preview'}
                  </h3>
                  <p className="text-sm whitespace-pre-line leading-relaxed text-slate-600">
                    {body || 'यहाँ आपके न्यूज़लेटर का मुख्य संदेश दिखेगा...'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                  Email Subject *
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={180}
                  placeholder="जैसे: आज की टॉप 5 बड़ी खबरें — Khabar Cut"
                  className="w-full text-sm font-semibold bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] rounded-xl px-3.5 py-2.5 text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                  Message Content *
                </label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={8}
                  maxLength={8000}
                  placeholder="पाठकों के लिए आज का संक्षिप्त समाचार डाइजेस्ट लिखें..."
                  className="w-full text-sm leading-relaxed bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] rounded-xl p-3.5 text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-[#1F2D45]">
            <button
              type="button"
              disabled={sending !== null || !subject.trim() || !body.trim()}
              onClick={() => void dispatchBroadcast('test')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0B1220] text-xs font-bold text-[#101A2C] dark:text-slate-200 hover:border-[#C8A45D] disabled:opacity-50 cursor-pointer"
            >
              {sending === 'test' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FlaskConical className="w-3.5 h-3.5 text-[#C8A45D]" />
              )}
              Send Test to Me
            </button>
            <button
              type="button"
              disabled={sending !== null || !subject.trim() || !body.trim() || activeCount === 0}
              onClick={() => setConfirmBroadcast(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer shadow-sm"
            >
              {sending === 'all' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Send Broadcast ({Math.min(activeCount, 50)})
            </button>
          </div>
        </div>

        {/* Subscriber Directory */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 space-y-3 shadow-xs">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-[#C8A45D]" /> Subscribers
          </h2>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ईमेल खोजें…"
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] outline-none focus:border-[#D71920]"
            />
          </div>

          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-[#D71920]" />
            </div>
          ) : filteredSubs.length === 0 ? (
            <AdminEmptyState
              icon={Mail}
              title="कोई सब्सक्राइबर नहीं"
              description="जब पाठक वेबसाइट से सब्सक्राइब करेंगे, वे यहाँ दिखेंगे।"
              className="py-8 border-none bg-transparent"
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1F2D45] max-h-[380px] overflow-y-auto">
              {filteredSubs.map((s) => (
                <li key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[#101A2C] dark:text-white truncate">{s.email}</p>
                    <p className="text-[10.5px] text-slate-400 truncate">
                      {s.name || 'Reader'} {s.source ? `· ${s.source}` : ''}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 shrink-0">
                    {s.status || 'ACTIVE'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <AdminConfirmDialog
        open={confirmBroadcast}
        title="सभी सक्रिय सब्सक्राइबर्स को ईमेल भेजें?"
        description={`"${subject}" को अधिकतम ${Math.min(activeCount, 50)} सक्रिय सब्सक्राइबर्स को भेजा जाएगा। पहले 'Send Test to Me' से जाँच करना बेहतर रहता है।`}
        confirmLabel="Send Broadcast"
        tone="primary"
        busy={sending === 'all'}
        onCancel={() => setConfirmBroadcast(false)}
        onConfirm={() => void dispatchBroadcast('all')}
      />
    </div>
  );
}
