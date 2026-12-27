'use client';

import { useEffect, useState, useCallback } from 'react';
import { Portal } from '@/components/ui/portal';
import {
  Bell,
  Plus,
  Send,
  CheckCircle2,
  Users,
  BarChart2,
  AlertTriangle,
  Trash2,
  Loader2,
  Mail,
} from 'lucide-react';
import { toast } from 'sonner';
import { PushBellButton } from '@/components/notifications/push-bell';

interface PushCampaign {
  id: string;
  title: string;
  body: string;
  iconUrl?: string;
  imageUrl?: string;
  clickUrl?: string;
  targetAudience: string;
  status: string;
  scheduledAt?: string;
  sentAt?: string;
  totalSent: number;
  totalDelivered: number;
  totalClicked: number;
  createdAt: string;
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  DRAFT: { label: 'Draft', color: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400' },
  SCHEDULED: { label: 'Scheduled', color: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' },
  SENDING: { label: 'Sending', color: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' },
  SENT: { label: 'Sent', color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' },
  FAILED: { label: 'Failed', color: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
};

export default function PushNotificationsPage() {
  const [campaigns, setCampaigns] = useState<PushCampaign[]>([]);
  const [total, setTotal] = useState(0);
  const [totalSubscribers, setTotalSubscribers] = useState(0);
  const [emailSubscribers, setEmailSubscribers] = useState(0);
  const [webPushConfigured, setWebPushConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPastSchedule, setIsPastSchedule] = useState(false);
  const [form, setForm] = useState({
    title: '',
    body: '',
    iconUrl: '',
    clickUrl: '',
    targetAudience: 'all',
    scheduledAt: '',
  });
  const [saving, setSaving] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchCampaigns = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/push/campaigns', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        setCampaigns(json.data || []);
        setTotal(json.total || 0);
        setTotalSubscribers(json.totalSubscribers || 0);
        setEmailSubscribers(json.emailSubscribers || 0);
        setWebPushConfigured(Boolean(json.webPushConfigured));
      } else {
        toast.error(json.error || 'Campaigns लोड नहीं हो सके');
      }
    } catch {
      toast.error('Server से संपर्क नहीं हो सका');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/push/campaigns', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json.success) {
          setCampaigns(json.data || []);
          setTotal(json.total || 0);
          setTotalSubscribers(json.totalSubscribers || 0);
          setEmailSubscribers(json.emailSubscribers || 0);
          setWebPushConfigured(Boolean(json.webPushConfigured));
        } else {
          toast.error(json.error || 'Campaigns लोड नहीं हो सके');
        }
      })
      .catch(() => {
        if (active) toast.error('Server से संपर्क नहीं हो सका');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const createCampaign = async () => {
    setFormError(null);
    if (!form.title.trim() || !form.body.trim()) {
      setFormError('कृपया Title और Body दोनों भरें।');
      return;
    }
    if (form.clickUrl.trim() && !/^https?:\/\//i.test(form.clickUrl.trim())) {
      setFormError('Click URL हमेशा https:// या http:// से शुरू होना चाहिए।');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/push/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title.trim(),
          body: form.body.trim(),
          iconUrl: form.iconUrl.trim() || undefined,
          clickUrl: form.clickUrl.trim() || undefined,
          targetAudience: form.targetAudience,
          scheduledAt: form.scheduledAt.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg = json?.error || 'Campaign सेव नहीं हो सका।';
        setFormError(msg);
        toast.error(msg);
        return;
      }

      toast.success(
        form.scheduledAt
          ? 'Push Campaign शेड्यूल हो गया!'
          : 'Push Campaign Draft के रूप में सेव हो गया!'
      );
      setShowCreate(false);
      setIsPastSchedule(false);
      setForm({
        title: '',
        body: '',
        iconUrl: '',
        clickUrl: '',
        targetAudience: 'all',
        scheduledAt: '',
      });
      fetchCampaigns();
    } catch {
      setFormError('नेटवर्क त्रुटि — कृपया पुनः प्रयास करें।');
    } finally {
      setSaving(false);
    }
  };

  const sendNow = async (id: string) => {
    setSendingId(id);
    try {
      const res = await fetch(`/api/admin/push/campaigns/${id}/send`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error || 'Push Notification भेजा नहीं जा सका।');
      } else {
        toast.success(json.message || 'Push Notification भेज दिया गया!');
      }
      fetchCampaigns();
    } catch {
      toast.error('भेजते समय नेटवर्क त्रुटि आई।');
    } finally {
      setSendingId(null);
    }
  };

  const deleteCampaign = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/push/campaigns/${id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast.error(json?.error || 'हटाया नहीं जा सका');
        return;
      }
      toast.success('Campaign हटाया गया।');
      fetchCampaigns();
    } catch {
      toast.error('नेटवर्क त्रुटि');
    } finally {
      setDeletingId(null);
    }
  };

  const sentCampaigns = campaigns.filter((c) => c.status === 'SENT');
  const totalDelivered = sentCampaigns.reduce((sum, c) => sum + (c.totalDelivered || 0), 0);
  const totalClicked = sentCampaigns.reduce((sum, c) => sum + (c.totalClicked || 0), 0);
  const avgCtr = totalDelivered > 0 ? (totalClicked / totalDelivered) * 100 : 0;

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Push Notifications</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Browser &amp; Android push campaign management
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PushBellButton
            variant="button"
            onSubscribedChange={() => {
              fetchCampaigns();
            }}
          />
          <button
            onClick={() => {
              setFormError(null);
              setShowCreate(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-xl text-sm font-semibold hover:bg-rose-700"
          >
            <Plus className="w-4 h-4" />
            New Campaign
          </button>
        </div>
      </div>

      {/* Live Status Banner */}
      {(!webPushConfigured || totalSubscribers === 0) && !loading && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
            <div className="space-y-1">
              {!webPushConfigured && (
                <p className="font-bold">
                  Web Push VAPID Keys कॉन्फ़िगर नहीं हैं — Netlify में `NEXT_PUBLIC_VAPID_PUBLIC_KEY` और `VAPID_PRIVATE_KEY` जोड़ना आवश्यक है।
                </p>
              )}
              {totalSubscribers === 0 && (
                <p className="leading-relaxed">
                  अभी <strong>0 Browser Push Subscribers</strong> हैं (जबकि{' '}
                  <strong>{emailSubscribers}</strong> Email Newsletter subscriber अलग हैं)।
                  टेस्ट करने के लिए ऊपर <strong>&ldquo;इस डिवाइस पर अलर्ट चालू करें&rdquo;</strong> दबाएं या
                  पाठकों से वेबसाइट के हेडर में 🔔 आइकन क्लिक करवाएं।
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Push Subscribers', value: totalSubscribers.toLocaleString('en-IN'), icon: Users, color: 'blue' },
          { label: 'Email Subscribers', value: emailSubscribers.toLocaleString('en-IN'), icon: Mail, color: 'green' },
          { label: 'Total Delivered', value: totalDelivered.toLocaleString('en-IN'), icon: CheckCircle2, color: 'emerald' },
          { label: 'Avg. CTR', value: `${avgCtr.toFixed(2)}%`, icon: BarChart2, color: 'purple' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm"
          >
            <div
              className={`w-9 h-9 rounded-lg mb-3 flex items-center justify-center ${
                stat.color === 'blue'
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                  : stat.color === 'green'
                    ? 'bg-green-50 text-green-600 dark:bg-green-500/15 dark:text-green-400'
                    : stat.color === 'emerald'
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
                      : 'bg-purple-50 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400'
              }`}
            >
              <stat.icon className="w-5 h-5" />
            </div>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
            <p className="text-xs text-gray-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Campaigns Table */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-semibold text-gray-900 dark:text-white">Campaigns ({total})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
                {['Notification', 'Audience', 'Status', 'Sent / Delivered', 'Schedule / Date', 'Actions'].map((h) => (
                  <th
                    key={h}
                    className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide py-3 px-4"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(3)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(6)].map((__, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 bg-gray-100 dark:bg-gray-800 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : campaigns.length > 0 ? (
                campaigns.map((campaign) => {
                  const statusConf = STATUS_CONFIG[campaign.status] || STATUS_CONFIG.DRAFT;
                  return (
                    <tr
                      key={campaign.id}
                      className="border-b border-gray-50 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800/30"
                    >
                      <td className="px-4 py-3 max-w-xs">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                          {campaign.title}
                        </p>
                        <p className="text-xs text-gray-400 truncate">{campaign.body}</p>
                        {campaign.clickUrl && (
                          <p className="text-[10px] text-rose-500 truncate mt-0.5">
                            {campaign.clickUrl}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2 py-1 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-lg capitalize">
                          {campaign.targetAudience}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-1 rounded-lg font-medium ${statusConf.color}`}>
                          {statusConf.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300 tabular-nums">
                        {(campaign.totalSent ?? 0).toLocaleString('en-IN')} /{' '}
                        {(campaign.totalDelivered ?? 0).toLocaleString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400">
                        {campaign.scheduledAt
                          ? new Date(campaign.scheduledAt).toLocaleString('en-IN', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })
                          : new Date(campaign.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {campaign.status !== 'SENT' && (
                            <button
                              onClick={() => sendNow(campaign.id)}
                              disabled={sendingId === campaign.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold"
                            >
                              {sendingId === campaign.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Send className="w-3 h-3" />
                              )}
                              Send Now
                            </button>
                          )}
                          <button
                            onClick={() => deleteCampaign(campaign.id)}
                            disabled={deletingId === campaign.id}
                            aria-label="Delete campaign"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <Bell className="w-10 h-10 mx-auto text-gray-300 mb-3" />
                    <p className="text-sm text-gray-400">No push campaigns yet</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Campaign Modal */}
      {showCreate && (
        <Portal lockScroll onEscape={() => setShowCreate(false)}>
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-sm z-[9000] flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setShowCreate(false)}
          >
          <div
            className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-gray-100 dark:border-gray-800">
              <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                Create Push Campaign
              </h3>
            </div>
            <div className="p-6 space-y-4">
              {formError && (
                <div className="rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/30 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Breaking: Major news update..."
                  maxLength={100}
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <p className="text-xs text-gray-400 mt-1">{form.title.length}/100</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Body *
                </label>
                <textarea
                  value={form.body}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                  placeholder="Tap to read the full story..."
                  rows={3}
                  maxLength={500}
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Click URL
                </label>
                <input
                  type="url"
                  value={form.clickUrl}
                  onChange={(e) => setForm((f) => ({ ...f, clickUrl: e.target.value }))}
                  placeholder="https://khabarcut.in/article/..."
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Target Audience
                </label>
                <select
                  value={form.targetAudience}
                  onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="all">
                    All Subscribers ({totalSubscribers.toLocaleString('en-IN')})
                  </option>
                  <option value="subscribers">Logged-in / Registered Subscribers</option>
                  <option value="states">By State</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Schedule (optional)
                </label>
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((f) => ({ ...f, scheduledAt: val }));
                    setIsPastSchedule(Boolean(val && new Date(val).getTime() < Date.now()));
                  }}
                  className="w-full px-3 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                {isPastSchedule && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                    ध्यान दें: यह समय बीत चुका है — सेव करने के बाद तुरंत भेजने के लिए टेबल में &ldquo;Send Now&rdquo; दबाएं।
                  </p>
                )}
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2.5 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  onClick={createCampaign}
                  disabled={saving || !form.title.trim() || !form.body.trim()}
                  className="flex-1 py-2.5 bg-rose-600 text-white rounded-xl text-sm font-semibold hover:bg-rose-700 disabled:opacity-50"
                >
                  {form.scheduledAt
                    ? saving
                      ? 'Scheduling...'
                      : 'Schedule Campaign'
                    : saving
                      ? 'Saving...'
                      : 'Save as Draft'}
                </button>
              </div>
            </div>
          </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
