'use client';

import * as React from 'react';
import { Radio, Tv, Loader2, CheckCircle2, ExternalLink, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  extractYouTubeVideoId,
  type LiveStreamConfig,
} from '@/lib/live-stream';

interface LiveStreamFormProps {
  initialConfig: LiveStreamConfig;
}

export function LiveStreamForm({ initialConfig }: LiveStreamFormProps) {
  const [enabled, setEnabled] = React.useState(initialConfig.enabled);
  const [title, setTitle] = React.useState(initialConfig.title);
  const [youtubeUrl, setYoutubeUrl] = React.useState(initialConfig.youtubeUrl);
  const [description, setDescription] = React.useState(initialConfig.description);
  const [saving, setSaving] = React.useState(false);

  const previewVideoId = extractYouTubeVideoId(youtubeUrl);
  const hasInvalidUrl = Boolean(youtubeUrl.trim() && !previewVideoId);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasInvalidUrl) {
      toast.error('कृपया सही YouTube Live / Video URL डालें');
      return;
    }
    if (enabled && !previewVideoId) {
      toast.error('Live चालू करने से पहले YouTube लिंक जोड़ें');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/live-stream', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled,
          title: title.trim(),
          youtubeUrl: youtubeUrl.trim(),
          description: description.trim(),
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
          ? 'Live Video News अब /live पर लाइव है! 🔴'
          : 'Live Stream बंद (Standby) कर दिया गया।'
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
      className="rounded-2xl border border-slate-200/90 dark:border-[#1F2D45] bg-white/95 dark:bg-[#0D1526] backdrop-blur-xl shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200/80 dark:border-[#1F2D45] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#D71920]/10 text-[#D71920] flex items-center justify-center">
            <Radio className="w-4.5 h-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-[#171A21] dark:text-white">
              YouTube Live Video Broadcast कंट्रोल
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              अपना असली YouTube Live या न्यूज़ वीडियो लिंक डालें और `/live` पेज पर तुरंत प्रसारित करें।
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-full border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0B1220]">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="accent-[#D71920] w-4 h-4"
          />
          <span className={`text-xs font-extrabold ${enabled ? 'text-[#D71920]' : 'text-slate-600 dark:text-slate-300'}`}>
            {enabled ? '🔴 ON AIR (Live)' : 'Standby (बंद)'}
          </span>
        </label>
      </div>

      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              YouTube Live / Video URL *
            </label>
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/live/XXXXXXXXXXX"
              className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm text-[#171A21] dark:text-white focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/15 outline-none transition-all"
            />
            {hasInvalidUrl && (
              <p className="text-[11px] font-semibold text-[#D71920] flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" /> सही YouTube लिंक डालें (watch?v=, youtu.be/ या /live/)
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Live प्रसारण शीर्षक (Headline)
            </label>
            <input
              type="text"
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="जैसे: LIVE: झारखंड विधानसभा सत्र / बड़ी खबर बुलेटिन"
              className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-sm font-bold text-[#171A21] dark:text-white focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/15 outline-none transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
              संक्षिप्त विवरण (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="इस लाइव प्रसारण के बारे में 1–2 लाइन..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0B1220] px-3.5 py-2.5 text-xs text-[#171A21] dark:text-white focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/15 outline-none resize-none transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving || hasInvalidUrl}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 transition-colors shadow-sm"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              Save Live Stream
            </button>
            <a
              href="/live"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0B1220] hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] dark:text-white text-xs font-bold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> /live देखें
            </a>
          </div>
        </div>

        {/* Live Preview */}
        <div className="lg:col-span-6 space-y-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Live Player Preview
          </span>
          {previewVideoId ? (
            <div className="relative aspect-video rounded-2xl overflow-hidden border border-slate-200 dark:border-[#1F2D45] bg-black shadow-sm">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${previewVideoId}?rel=0`}
                title={title || 'Live Preview'}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="aspect-video rounded-2xl border border-dashed border-slate-300 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] flex flex-col items-center justify-center text-center p-6 gap-2">
              <Tv className="w-8 h-8 text-slate-400" />
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                YouTube लिंक डालते ही यहाँ लाइव प्रीव्यू दिखेगा
              </p>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
