'use client';

import * as React from 'react';
import {
  Radio,
  Tv,
  Loader2,
  CheckCircle2,
  ExternalLink,
  AlertCircle,
  MessageCircle,
  Heart,
  CalendarClock,
  Pin,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  detectDirectStreamType,
  extractYouTubeVideoId,
  type LiveStreamConfig,
} from '@/lib/live-stream';

interface LiveStreamFormProps {
  initialConfig: LiveStreamConfig;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function LiveStreamForm({ initialConfig }: LiveStreamFormProps) {
  const [enabled, setEnabled] = React.useState(initialConfig.enabled);
  const [title, setTitle] = React.useState(initialConfig.title);
  const [youtubeUrl, setYoutubeUrl] = React.useState(initialConfig.youtubeUrl);
  const [directStreamUrl, setDirectStreamUrl] = React.useState(
    initialConfig.directStreamUrl
  );
  const [description, setDescription] = React.useState(initialConfig.description);
  const [categoryLabel, setCategoryLabel] = React.useState(
    initialConfig.categoryLabel || 'लाइव न्यूज़'
  );
  const [hostName, setHostName] = React.useState(
    initialConfig.hostName || 'Khabar Cut न्यूज़ डेस्क'
  );
  const [pinnedAnnouncement, setPinnedAnnouncement] = React.useState(
    initialConfig.pinnedAnnouncement || ''
  );
  const [scheduledLocal, setScheduledLocal] = React.useState(
    toDatetimeLocalValue(initialConfig.scheduledAt)
  );
  const [chatEnabled, setChatEnabled] = React.useState(initialConfig.chatEnabled);
  const [reactionsEnabled, setReactionsEnabled] = React.useState(
    initialConfig.reactionsEnabled
  );
  const [saving, setSaving] = React.useState(false);

  const previewVideoId = extractYouTubeVideoId(youtubeUrl);
  const directType = detectDirectStreamType(directStreamUrl);
  const hasInvalidYoutube = Boolean(youtubeUrl.trim() && !previewVideoId);
  const hasInvalidDirect = Boolean(directStreamUrl.trim() && !directType);
  const hasAnyValidSource = Boolean(previewVideoId || directType);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasInvalidYoutube) {
      toast.error('कृपया सही YouTube Live / Video URL डालें');
      return;
    }
    if (hasInvalidDirect) {
      toast.error('डायरेक्ट स्ट्रीम URL https:// के साथ .mp4, .webm, .mov या .m3u8 होना चाहिए');
      return;
    }
    if (enabled && !hasAnyValidSource) {
      toast.error('Live चालू करने से पहले YouTube या MP4/HLS लिंक जोड़ें');
      return;
    }
    setSaving(true);
    try {
      const scheduledAt = scheduledLocal
        ? new Date(scheduledLocal).toISOString()
        : null;

      const res = await fetch('/api/admin/live-stream', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled,
          title: title.trim(),
          youtubeUrl: youtubeUrl.trim(),
          directStreamUrl: directStreamUrl.trim(),
          description: description.trim(),
          categoryLabel: categoryLabel.trim(),
          hostName: hostName.trim(),
          pinnedAnnouncement: pinnedAnnouncement.trim(),
          scheduledAt,
          chatEnabled,
          reactionsEnabled,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
        data?: LiveStreamConfig;
      } | null;
      if (!res.ok || json?.error) {
        throw new Error(json?.error || 'Live stream save नहीं हो सका');
      }
      toast.success(
        enabled
          ? 'Live Video News अब /live पर ON AIR है! 🔴'
          : 'Live Stream Standby पर सेव हो गया।'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save करने में त्रुटि आई');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-3xl border border-slate-200/90 bg-white shadow-xs overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-red-50 border border-red-200 text-[#D71920] flex items-center justify-center">
            <Radio className="w-4.5 h-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-[#171A21]">
              Live Broadcast स्टूडियो कंट्रोल
            </h2>
            <p className="text-[11px] text-slate-500">
              YouTube Live या MP4/HLS स्ट्रीम, चैट, रिएक्शन व अगला शेड्यूल यहाँ से नियंत्रित करें।
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-4 py-2 rounded-full border border-slate-200 bg-[#F7F8FA]">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="accent-[#D71920] w-4 h-4"
          />
          <span
            className={`text-xs font-extrabold ${
              enabled ? 'text-[#D71920]' : 'text-slate-600'
            }`}
          >
            {enabled ? '🔴 ON AIR (Live)' : 'Standby (बंद)'}
          </span>
        </label>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                YouTube Live / Video URL
              </label>
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/live/XXXXXXXXXXX"
                className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2.5 text-sm text-[#171A21] focus:border-[#D71920] outline-none transition-all"
              />
              {hasInvalidYoutube && (
                <p className="text-[11px] font-semibold text-[#D71920] flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> सही YouTube लिंक डालें
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Direct MP4 / HLS (.m3u8) URL
              </label>
              <input
                type="url"
                value={directStreamUrl}
                onChange={(e) => setDirectStreamUrl(e.target.value)}
                placeholder="https://.../live.mp4 या stream.m3u8"
                className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2.5 text-sm text-[#171A21] focus:border-[#D71920] outline-none transition-all"
              />
              {hasInvalidDirect && (
                <p className="text-[11px] font-semibold text-[#D71920] flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> https:// के साथ .mp4 / .m3u8 डालें
                </p>
              )}
              <p className="text-[10px] text-slate-400">
                YouTube प्राथमिकता लेगा। HLS (.m3u8) Safari/iOS पर सीधे चलता है।
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Live प्रसारण शीर्षक (Headline)
            </label>
            <input
              type="text"
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="जैसे: LIVE: झारखंड विधानसभा सत्र / बड़ी खबर बुलेटिन"
              className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2.5 text-sm font-bold text-[#171A21] focus:border-[#D71920] outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Category बैज
              </label>
              <input
                type="text"
                maxLength={50}
                value={categoryLabel}
                onChange={(e) => setCategoryLabel(e.target.value)}
                placeholder="लाइव न्यूज़"
                className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs font-bold text-[#171A21] focus:border-[#D71920] outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                होस्ट / न्यूज़ डेस्क नाम
              </label>
              <input
                type="text"
                maxLength={80}
                value={hostName}
                onChange={(e) => setHostName(e.target.value)}
                placeholder="Khabar Cut न्यूज़ डेस्क"
                className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs font-bold text-[#171A21] focus:border-[#D71920] outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
              <Pin className="w-3 h-3 text-[#D71920]" /> पिन किया हुआ संपादकीय संदेश (Optional)
            </label>
            <input
              type="text"
              maxLength={260}
              value={pinnedAnnouncement}
              onChange={(e) => setPinnedAnnouncement(e.target.value)}
              placeholder="चैट के ऊपर हमेशा दिखेगा, जैसे: अपने सवाल लाइव चैट में भेजें!"
              className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs text-[#171A21] focus:border-[#D71920] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                <CalendarClock className="w-3 h-3 text-[#D71920]" /> अगला प्रसारण समय (Countdown)
              </label>
              <input
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3 py-2 text-xs text-[#171A21] focus:border-[#D71920] outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                इंटरैक्शन कंट्रोल
              </label>
              <div className="flex items-center gap-2 pt-0.5">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F8FA] text-xs font-bold text-[#171A21] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={chatEnabled}
                    onChange={(e) => setChatEnabled(e.target.checked)}
                    className="accent-[#D71920]"
                  />
                  <MessageCircle className="w-3.5 h-3.5 text-[#D71920]" /> चैट
                </label>
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-[#F7F8FA] text-xs font-bold text-[#171A21] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={reactionsEnabled}
                    onChange={(e) => setReactionsEnabled(e.target.checked)}
                    className="accent-[#D71920]"
                  />
                  <Heart className="w-3.5 h-3.5 text-[#D71920]" /> रिएक्शन
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              संक्षिप्त विवरण (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="इस लाइव प्रसारण के बारे में 1–2 लाइन..."
              className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2.5 text-xs text-[#171A21] focus:border-[#D71920] outline-none resize-none transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving || hasInvalidYoutube || hasInvalidDirect}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 transition-colors shadow-xs"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              Save Live Studio Settings
            </button>
            <a
              href="/live"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] text-xs font-bold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> /live देखें
            </a>
          </div>
        </div>

        {/* Live Preview */}
        <div className="lg:col-span-5 space-y-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
            Live Player Preview
          </span>
          {previewVideoId ? (
            <div className="relative aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-black shadow-xs">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${previewVideoId}?rel=0`}
                title={title || 'Live Preview'}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          ) : directType ? (
            <div className="relative aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-black shadow-xs">
              <video
                src={directStreamUrl}
                controls
                muted
                className="w-full h-full object-contain"
              />
            </div>
          ) : (
            <div className="aspect-video rounded-2xl border border-dashed border-slate-300 bg-[#F7F8FA] flex flex-col items-center justify-center text-center p-6 gap-2">
              <Tv className="w-8 h-8 text-slate-400" />
              <p className="text-xs font-bold text-slate-600">
                YouTube या MP4/HLS लिंक डालते ही यहाँ लाइव प्रीव्यू दिखेगा
              </p>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
