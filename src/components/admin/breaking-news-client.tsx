'use client';

import * as React from 'react';
import {
  Zap,
  Plus,
  Trash2,
  Power,
  Clock,
  Edit2,
  ArrowUp,
  ArrowDown,
  Pause,
  Play,
  Loader2,
  X,
  Radio,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Portal } from '@/components/ui/portal';
import {
  AdminPageHeader,
  AdminKpiGrid,
  AdminEmptyState,
  AdminConfirmDialog,
} from '@/components/admin/ui';

export interface BreakingAlertItem {
  id: string;
  article_id: string | null;
  title: string;
  priority: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
  article?: { id: string; title: string; slug: string } | null;
}

export interface PublishedArticleOpt {
  id: string;
  title: string;
  slug: string;
}

interface BreakingNewsClientProps {
  initialAlerts: BreakingAlertItem[];
  publishedArticles: PublishedArticleOpt[];
}

function toDatetimeLocal(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatIst(iso?: string | null): string {
  if (!iso) return 'No expiry';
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

export function BreakingNewsClient({
  initialAlerts,
  publishedArticles,
}: BreakingNewsClientProps) {
  const [alerts, setAlerts] = React.useState<BreakingAlertItem[]>(initialAlerts);
  const [tickerPaused, setTickerPaused] = React.useState(false);
  const [nowMs, setNowMs] = React.useState<number>(() => 0);

  // Create/Edit modal state
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<BreakingAlertItem | null>(null);
  const [formTitle, setFormTitle] = React.useState('');
  const [formArticleId, setFormArticleId] = React.useState('');
  const [formPriority, setFormPriority] = React.useState(5);
  const [formExpiry, setFormExpiry] = React.useState('');
  const [formActive, setFormActive] = React.useState(true);
  const [formSendPush, setFormSendPush] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Confirm delete state
  const [deleteTarget, setDeleteTarget] = React.useState<BreakingAlertItem | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => setNowMs(Date.now()), 0);
    const interval = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
    };
  }, []);

  const isExpired = (alert: BreakingAlertItem) => {
    if (!alert.expires_at || !nowMs) return false;
    const t = new Date(alert.expires_at).getTime();
    return !Number.isNaN(t) && t <= nowMs;
  };

  const refreshFromApi = async () => {
    const res = await fetch('/api/breaking-news?scope=admin', { cache: 'no-store' });
    const json = (await res.json()) as { data?: BreakingAlertItem[] };
    if (Array.isArray(json.data)) {
      setAlerts(json.data);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setFormTitle('');
    setFormArticleId('');
    setFormPriority(5);
    setFormExpiry('');
    setFormActive(true);
    setFormSendPush(false);
    setModalOpen(true);
  };

  const openEdit = (item: BreakingAlertItem) => {
    setEditing(item);
    setFormTitle(item.title);
    setFormArticleId(item.article_id || '');
    setFormPriority(item.priority || 1);
    setFormExpiry(toDatetimeLocal(item.expires_at));
    setFormActive(item.is_active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error('ब्रेकिंग न्यूज़ हेडलाइन लिखें');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...(editing ? { id: editing.id } : {}),
        title: formTitle.trim(),
        article_id: formArticleId || null,
        priority: formPriority,
        is_active: formActive,
        expires_at: formExpiry ? new Date(formExpiry).toISOString() : null,
        ...(!editing && formSendPush ? { send_push: true } : {}),
      };
      const res = await fetch('/api/breaking-news', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        error?: string;
        pushResult?: {
          requested: boolean;
          delivered?: number;
          failed?: number;
          skippedReason?: string;
        };
      };
      if (!res.ok || json.error) throw new Error(json.error || 'Failed to save alert');
      await refreshFromApi();
      setModalOpen(false);
      if (json.pushResult?.requested) {
        if (json.pushResult.skippedReason) {
          toast.warning(`ब्रेकिंग अलर्ट लाइव हो गया, लेकिन Push नहीं गया: ${json.pushResult.skippedReason}`);
        } else {
          toast.success(
            `ब्रेकिंग अलर्ट लाइव! Push भेजा गया: ${json.pushResult.delivered ?? 0} delivered`
          );
        }
      } else {
        toast.success(editing ? 'ब्रेकिंग अलर्ट अपडेट हो गया!' : 'नया ब्रेकिंग अलर्ट लाइव हो गया!');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'सेव करने में समस्या आई');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (item: BreakingAlertItem) => {
    try {
      const res = await fetch('/api/breaking-news', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, is_active: !item.is_active }),
      });
      if (!res.ok) throw new Error('Update failed');
      await refreshFromApi();
      toast.success(!item.is_active ? 'Ticker चालू कर दिया गया' : 'Ticker रोका गया');
    } catch {
      toast.error('स्टेटस अपडेट नहीं हो सका');
    }
  };

  const handlePriorityStep = async (item: BreakingAlertItem, delta: number) => {
    const nextPriority = Math.max(1, Math.min(99, item.priority + delta));
    if (nextPriority === item.priority) return;
    try {
      const res = await fetch('/api/breaking-news', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, priority: nextPriority }),
      });
      if (!res.ok) throw new Error('Reorder failed');
      await refreshFromApi();
    } catch {
      toast.error('Priority अपडेट नहीं हो सकी');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/breaking-news?id=${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      setAlerts((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      toast.success('ब्रेकिंग अलर्ट हटा दिया गया');
      setDeleteTarget(null);
    } catch {
      toast.error('हटाने में समस्या आई');
    } finally {
      setDeleting(false);
    }
  };

  const liveActive = alerts.filter((a) => a.is_active && !isExpired(a));
  const pausedAlerts = alerts.filter((a) => !a.is_active);
  const expiredCount = alerts.filter((a) => isExpired(a)).length;

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="Live Ticker Desk"
        title="Breaking News"
        description="होमपेज की लाल ब्रेकिंग पट्टी (Ticker), प्राथमिकता (Priority) और ऑटो-एक्सपायरी यहाँ से प्रबंधित करें।"
        badge={`${alerts.length} Total`}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Breaking Alert
          </button>
        }
      />

      <AdminKpiGrid
        items={[
          { label: 'Live on Site', value: liveActive.length, tone: 'red', icon: Radio, hint: 'Active & not expired' },
          { label: 'Paused', value: pausedAlerts.length, tone: 'slate', icon: Pause, hint: 'Hidden from ticker' },
          { label: 'Expired', value: expiredCount, tone: 'gold', icon: AlertTriangle, hint: 'Past expiry time' },
          { label: 'Total Alerts', value: alerts.length, tone: 'navy', icon: Zap, hint: 'All time records' },
        ]}
      />

      {/* Live Ticker Preview Strip */}
      {liveActive.length > 0 && (
        <div className="rounded-2xl border border-[#D71920]/30 bg-white dark:bg-[#0D1526] overflow-hidden shadow-sm">
          <div className="flex items-center gap-3 px-4 py-2.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#D71920] text-white text-[10px] font-black uppercase tracking-widest shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              Live Preview
            </span>
            <div className="flex-1 overflow-hidden text-xs sm:text-sm font-bold text-[#101A2C] dark:text-white whitespace-nowrap">
              <div
                className={`inline-flex gap-10 ${tickerPaused ? '' : 'animate-marquee'}`}
              >
                {liveActive.map((a) => (
                  <span key={a.id} className="inline-flex items-center gap-2">
                    <span className="text-[#C8A45D]">•</span> {a.title}
                  </span>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTickerPaused((p) => !p)}
              aria-label={tickerPaused ? 'Play ticker preview' : 'Pause ticker preview'}
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-[#24344F] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#D71920] shrink-0 cursor-pointer"
            >
              {tickerPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* Alerts List */}
      {alerts.length === 0 ? (
        <AdminEmptyState
          icon={Zap}
          title="अभी कोई ब्रेकिंग न्यूज़ अलर्ट नहीं है"
          description="जब कोई बड़ी ख़बर हो तो प्रकाशित लेख में से चुनें या नई हेडलाइन जोड़कर लाइव टिकर शुरू करें।"
          action={
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> पहला अलर्ट जोड़ें
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {alerts.map((alert) => {
            const expired = isExpired(alert);
            return (
              <div
                key={alert.id}
                className={`rounded-2xl border p-5 bg-white dark:bg-[#0D1526] shadow-xs flex flex-col justify-between gap-4 transition-all ${
                  alert.is_active && !expired
                    ? 'border-[#D71920]/30'
                    : 'border-slate-200/80 dark:border-[#1F2D45] opacity-85'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        alert.is_active && !expired
                          ? 'bg-[#D71920] text-white'
                          : expired
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                      }`}
                    >
                      {alert.is_active && !expired ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : expired ? (
                        <AlertTriangle className="w-3 h-3" />
                      ) : (
                        <Pause className="w-3 h-3" />
                      )}
                      {expired ? 'Expired' : alert.is_active ? 'Live' : 'Paused'}
                    </span>

                    <span className="px-2 py-0.5 rounded bg-[#D71920]/8 dark:bg-white/10 text-[10px] font-bold text-[#101A2C] dark:text-[#DEC285] tabular-nums">
                      Priority {alert.priority}
                    </span>

                    <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-slate-400 ml-auto">
                      <Clock className="w-3 h-3" />
                      {formatIst(alert.expires_at)}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-extrabold text-[#101A2C] dark:text-white leading-snug">
                    {alert.title}
                  </h3>

                  {alert.article?.title && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Linked article: <strong className="text-slate-700 dark:text-slate-200">{alert.article.title}</strong>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-[#1F2D45]">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handlePriorityStep(alert, 1)}
                      title="Increase priority"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-slate-500 hover:text-[#101A2C] dark:hover:text-white cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handlePriorityStep(alert, -1)}
                      title="Decrease priority"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-[#24344F] text-slate-500 hover:text-[#101A2C] dark:hover:text-white cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleToggle(alert)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        alert.is_active
                          ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-300'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {alert.is_active ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(alert)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-[#24344F] text-slate-700 dark:text-slate-200 hover:border-[#C8A45D] cursor-pointer"
                    >
                      <Edit2 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(alert)}
                      aria-label="Delete alert"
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <Portal lockScroll onEscape={() => { if (!saving) setModalOpen(false); }}>
          <div
            className="fixed inset-0 z-[9500] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => { if (!saving) setModalOpen(false); }}
          >
            <form
              onSubmit={handleSave}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45] shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 bg-[#D71920] text-white flex items-center justify-between">
                <h2 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#DEC285]" />
                  {editing ? 'Edit Breaking Alert' : 'New Breaking Alert'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-1 rounded-lg text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                {publishedArticles.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                      Quick Pick Published Article (Optional)
                    </label>
                    <select
                      value={formArticleId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setFormArticleId(nextId);
                        const found = publishedArticles.find((a) => a.id === nextId);
                        if (found && !formTitle.trim()) {
                          setFormTitle(found.title);
                        }
                      }}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#101A2C] dark:text-slate-100 outline-none focus:border-[#D71920]"
                    >
                      <option value="">लिंक के लिए लेख चुनें (या नीचे सीधे लिखें)…</option>
                      {publishedArticles.map((art) => (
                        <option key={art.id} value={art.id}>
                          {art.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                    Breaking Headline *
                  </label>
                  <textarea
                    required
                    rows={2}
                    maxLength={220}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="बड़ी खबर: ..."
                    className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-sm font-bold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920] resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                      Priority (1–99)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={formPriority}
                      onChange={(e) => setFormPriority(Number(e.target.value) || 1)}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-xs font-bold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                      Auto-Expire (Optional IST)
                    </label>
                    <input
                      type="datetime-local"
                      value={formExpiry}
                      onChange={(e) => setFormExpiry(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="rounded border-slate-300 text-[#D71920] focus:ring-[#D71920]"
                  />
                  <span className="font-bold text-[#101A2C] dark:text-slate-200">
                    तुरंत लाइव टिकर पर दिखाएं (Active)
                  </span>
                </label>

                {!editing && (
                  <label className="inline-flex items-center gap-2 cursor-pointer pt-0.5 block">
                    <input
                      type="checkbox"
                      checked={formSendPush}
                      onChange={(e) => setFormSendPush(e.target.checked)}
                      className="rounded border-slate-300 text-[#D71920] focus:ring-[#D71920]"
                    />
                    <span className="font-bold text-[#101A2C] dark:text-slate-200">
                      साथ ही Web Push Notification भी भेजें (VAPID आवश्यक)
                    </span>
                  </label>
                )}
              </div>

              <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#090D16] border-t border-slate-100 dark:border-[#1F2D45] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0D1526] text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {editing ? 'Update Alert' : 'Publish Alert'}
                </button>
              </div>
            </form>
          </div>
        </Portal>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="ब्रेकिंग अलर्ट हटाएं?"
        description={`"${deleteTarget?.title || ''}" को टिकर से स्थायी रूप से हटा दिया जाएगा।`}
        confirmLabel="Delete Alert"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
