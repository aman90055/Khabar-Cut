'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Film,
  ShieldCheck,
  Radio,
  Megaphone,
  Plus,
  Trash2,
  Power,
  ExternalLink,
  Save,
  Loader2,
  Eye,
  MousePointerClick,
  CheckCircle2,
  Image as ImageIcon,
  Video,
  Info,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { SwipeableTabBar, SwipeableTabPanels } from '@/components/ui/swipeable-tabs';
import type { ReelAdsConfig, ReelAdsMode } from '@/lib/db/reel-ads';

export interface SerializedWebsiteAd {
  id: string;
  title: string;
  type: string;
  position: string;
  imageUrl: string | null;
  targetUrl: string | null;
  isActive: boolean;
  startDate: string | null;
  endDate: string | null;
  impressions: number;
  clicks: number;
}

interface AdvertisementsManagerProps {
  initialReelAds: ReelAdsConfig;
  websiteAds: SerializedWebsiteAd[];
  adsenseClient: string;
  configuredSlots: number;
  adsterraEnabled: boolean;
  onToggleWebsiteAd: (id: string, currentStatus: boolean) => Promise<void>;
  onDeleteWebsiteAd: (id: string) => Promise<void>;
}

type AdminAdsTab = 'reels' | 'networks' | 'campaigns';

export function AdvertisementsManager({
  initialReelAds,
  websiteAds,
  adsenseClient,
  configuredSlots,
  adsterraEnabled,
  onToggleWebsiteAd,
  onDeleteWebsiteAd,
}: AdvertisementsManagerProps) {
  const [tab, setTab] = React.useState<AdminAdsTab>('reels');
  const [reelConfig, setReelConfig] = React.useState<ReelAdsConfig>(initialReelAds);
  const [savingSettings, setSavingSettings] = React.useState(false);

  // Create Reel Ad Form State
  const [showCreateForm, setShowCreateForm] = React.useState(false);
  const [creatingAd, setCreatingAd] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [sponsor, setSponsor] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [mediaUrl, setMediaUrl] = React.useState('');
  const [mediaType, setMediaType] = React.useState<'image' | 'video'>('image');
  const [ctaLabel, setCtaLabel] = React.useState('और जानें');
  const [targetUrl, setTargetUrl] = React.useState('');

  const handleSaveSettings = async (override?: Partial<ReelAdsConfig>) => {
    const next = { ...reelConfig, ...override };
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/reel-ads', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: next.enabled,
          frequency: next.frequency,
          mode: next.mode,
          adsenseSlot: next.adsenseSlot,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'सेटिंग्स सेव नहीं हो सकीं');
      setReelConfig(json.data);
      toast.success(
        json.data.enabled
          ? 'Reel Ads चालू और सेव हो गए!'
          : 'Reel Ads सेटिंग्स अपडेट हो गईं'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'त्रुटि आई');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateReelAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !sponsor.trim() || !targetUrl.trim()) {
      toast.error('Title, Sponsor और Target URL ज़रूरी हैं');
      return;
    }
    setCreatingAd(true);
    try {
      const res = await fetch('/api/admin/reel-ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          sponsor: sponsor.trim(),
          description: description.trim(),
          mediaUrl: mediaUrl.trim(),
          mediaType,
          ctaLabel: ctaLabel.trim() || 'और जानें',
          targetUrl: targetUrl.trim(),
          isActive: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'विज्ञापन सेव नहीं हुआ');
      setReelConfig(json.data);
      setTitle('');
      setSponsor('');
      setDescription('');
      setMediaUrl('');
      setMediaType('image');
      setCtaLabel('और जानें');
      setTargetUrl('');
      setShowCreateForm(false);
      toast.success('नया Sponsored Reel Ad जुड़ गया!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'त्रुटि आई');
    } finally {
      setCreatingAd(false);
    }
  };

  const handleToggleReelAd = async (id: string, currentActive: boolean) => {
    try {
      const res = await fetch('/api/admin/reel-ads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isActive: !currentActive }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'अपडेट नहीं हुआ');
      setReelConfig(json.data);
      toast.success(!currentActive ? 'Reel Ad चालू हो गया' : 'Reel Ad रोक दिया गया');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'त्रुटि आई');
    }
  };

  const handleDeleteReelAd = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/reel-ads?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'हटाया नहीं जा सका');
      setReelConfig(json.data);
      toast.success('Reel Ad हटा दिया गया');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'त्रुटि आई');
    }
  };

  const activeReelAdsCount = reelConfig.ads.filter((a) => a.isActive).length;
  const totalReelImpressions = reelConfig.ads.reduce((s, a) => s + a.impressions, 0);
  const totalReelClicks = reelConfig.ads.reduce((s, a) => s + a.clicks, 0);

  return (
    <div className="space-y-6">
      {/* Clean White + Red Swipeable Section Tabs */}
      <SwipeableTabBar<AdminAdsTab>
        items={[
          {
            key: 'reels',
            label: 'Reel Ads (रील विज्ञापन)',
            badge: activeReelAdsCount,
            icon: Film,
            liveDot: reelConfig.enabled,
          },
          {
            key: 'networks',
            label: 'AdSense & Adsterra',
            badge: `${configuredSlots}/4`,
            icon: ShieldCheck,
          },
          {
            key: 'campaigns',
            label: 'Website Campaigns',
            badge: websiteAds.length,
            icon: Megaphone,
          },
        ]}
        activeKey={tab}
        onChange={setTab}
        variant="underline"
        ariaLabel="Advertisement sections"
      />

      {/* ═══════════════ SWIPEABLE TAB PANELS ═══════════════ */}
      <SwipeableTabPanels<AdminAdsTab>
        keys={['reels', 'networks', 'campaigns']}
        activeKey={tab}
        onChange={setTab}
      >
      {/* ═══════════════ TAB 1: REEL ADS CONTROL CENTER ═══════════════ */}
      {tab === 'reels' && (
        <div className="space-y-6">
          {/* Master Reel Ads Control Card */}
          <div className="rounded-3xl bg-white border border-slate-200 border-t-[3px] border-t-[#D71920] p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-9 h-9 rounded-xl bg-red-50 text-[#D71920] flex items-center justify-center">
                    <Film className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-black text-[#171A21]">
                      Reels पर विज्ञापन (Monetization Toggle)
                    </h2>
                    <p className="text-xs text-slate-500">
                      एक क्लिक में `/reels` फीड पर डायरेक्ट स्पॉन्सर्ड या नेटवर्क विज्ञापन चालू/बंद करें।
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={savingSettings}
                onClick={() => void handleSaveSettings({ enabled: !reelConfig.enabled })}
                className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full text-xs font-black transition-all cursor-pointer shrink-0 border shadow-xs ${
                  reelConfig.enabled
                    ? 'bg-[#D71920] text-white border-[#D71920] hover:bg-[#AE1218]'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:border-[#D71920]/40 hover:text-[#D71920]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    reelConfig.enabled ? 'bg-white animate-pulse' : 'bg-slate-400'
                  }`}
                />
                {reelConfig.enabled ? 'Reel Ads ON (लाइव)' : 'Reel Ads OFF (बंद)'}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Frequency Selector */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-[#171A21] block">
                  कितनी रील्स के बाद विज्ञापन दिखे?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[2, 3, 4, 5, 6].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setReelConfig((prev) => ({ ...prev, frequency: num }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        reelConfig.frequency === num
                          ? 'bg-[#D71920] text-white border-[#D71920] shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#D71920]/40 hover:text-[#D71920]'
                      }`}
                    >
                      हर {num} रील
                    </button>
                  ))}
                </div>
              </div>

              {/* Ad Mode Selector */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-[#171A21] block">
                  विज्ञापन प्रकार (Ad Mode)
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'direct', label: 'Direct Only' },
                      { id: 'network', label: 'Network' },
                      { id: 'both', label: 'Both' },
                    ] as Array<{ id: ReelAdsMode; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setReelConfig((prev) => ({ ...prev, mode: opt.id }))}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        reelConfig.mode === opt.id
                          ? 'bg-[#D71920] text-white border-[#D71920] shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#D71920]/40 hover:text-[#D71920]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Direct = आपके स्पॉन्सर्ड ब्रांड्स · Network = AdSense / Adsterra स्लॉट
                </p>
              </div>

              {/* Optional AdSense Slot ID */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-[#171A21] block">
                  AdSense Reel Slot ID (वैकल्पिक)
                </label>
                <input
                  type="text"
                  value={reelConfig.adsenseSlot}
                  onChange={(e) =>
                    setReelConfig((prev) => ({ ...prev, adsenseSlot: e.target.value }))
                  }
                  placeholder="जैसे: 4829103847"
                  className="w-full h-9 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 text-xs font-mono text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920]"
                />
                <p className="text-[11px] text-slate-500">
                  खाली छोड़ने पर Adsterra फ़ॉलबैक कार्ड दिखेगा (अगर चालू हो)।
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-4 text-xs text-slate-600 font-semibold">
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5 text-[#D71920]" />
                  {totalReelImpressions} असली व्यूज़
                </span>
                <span className="inline-flex items-center gap-1">
                  <MousePointerClick className="w-3.5 h-3.5 text-[#D71920]" />
                  {totalReelClicks} असली क्लिक्स
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-red-200 text-[#D71920] hover:bg-red-50 text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  नया Reel Ad जोड़ें
                </button>
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => void handleSaveSettings()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shadow-xs transition-colors"
                >
                  {savingSettings ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  सेटिंग्स सेव करें
                </button>
              </div>
            </div>
          </div>

          {/* Create Sponsored Reel Ad Form */}
          {showCreateForm && (
            <form
              onSubmit={handleCreateReelAd}
              className="rounded-3xl bg-white border border-red-200 p-5 sm:p-6 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <h3 className="text-sm font-black text-[#171A21] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#D71920]" />
                  नया Direct Sponsored Reel Ad बनाएं (9:16)
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="text-xs font-bold text-slate-500 hover:text-[#D71920] cursor-pointer"
                >
                  बंद करें
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">ब्रांड / Sponsor नाम *</label>
                  <input
                    type="text"
                    required
                    value={sponsor}
                    onChange={(e) => setSponsor(e.target.value)}
                    placeholder="जैसे: Ranchi Motors"
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 text-xs text-[#171A21] focus:outline-none focus:border-[#D71920]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">विज्ञापन शीर्षक (Headline) *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="जैसे: नई इलेक्ट्रिक बाइक पर ₹10,000 की छूट"
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 text-xs text-[#171A21] focus:outline-none focus:border-[#D71920]"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <label className="text-xs font-bold text-slate-700">संक्षिप्त विवरण (वैकल्पिक)</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="ऑफर या उत्पाद की 1 लाइन जानकारी"
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 text-xs text-[#171A21] focus:outline-none focus:border-[#D71920]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">मीडिया प्रकार</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMediaType('image')}
                      className={`h-10 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mediaType === 'image'
                          ? 'bg-red-50 border-[#D71920] text-[#D71920]'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <ImageIcon className="w-4 h-4" /> Image Poster
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaType('video')}
                      className={`h-10 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        mediaType === 'video'
                          ? 'bg-red-50 border-[#D71920] text-[#D71920]'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      <Video className="w-4 h-4" /> MP4 Video
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Media URL ({mediaType === 'video' ? 'MP4' : 'JPG/PNG/WebP'})
                  </label>
                  <input
                    type="url"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 text-xs text-[#171A21] focus:outline-none focus:border-[#D71920]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">CTA बटन टेक्स्ट</label>
                  <input
                    type="text"
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="और जानें / अभी खरीदें"
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 text-xs text-[#171A21] focus:outline-none focus:border-[#D71920]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Click Destination URL *</label>
                  <input
                    type="url"
                    required
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://sponsor-website.com"
                    className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-3 text-xs text-[#171A21] focus:outline-none focus:border-[#D71920]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={creatingAd}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                >
                  {creatingAd && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  विज्ञापन सेव करें
                </button>
              </div>
            </form>
          )}

          {/* Existing Reel Ads List */}
          {reelConfig.ads.length === 0 ? (
            <div className="rounded-3xl bg-white border border-dashed border-slate-300 p-12 text-center space-y-2">
              <Film className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-black text-[#171A21]">
                अभी कोई Direct Sponsored Reel Ad नहीं जोड़ा गया है
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                ऊपर &ldquo;नया Reel Ad जोड़ें&rdquo; पर क्लिक करके अपना पहला 9:16 स्पॉन्सर्ड वीडियो/पोस्टर विज्ञापन जोड़ें, या &ldquo;Network&rdquo; मोड चुनकर AdSense/Adsterra दिखाएं।
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {reelConfig.ads.map((ad) => {
                const ctr =
                  ad.impressions > 0
                    ? ((ad.clicks / ad.impressions) * 100).toFixed(2)
                    : '0.00';
                return (
                  <div
                    key={ad.id}
                    className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between shadow-xs hover:border-red-200 transition-colors"
                  >
                    {ad.mediaUrl ? (
                      <div className="relative aspect-[16/9] bg-slate-900 overflow-hidden">
                        {ad.mediaType === 'video' ? (
                          <video
                            src={ad.mediaUrl}
                            muted
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={ad.mediaUrl}
                            alt={ad.title}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#D71920] text-white text-[9px] font-black uppercase">
                          Sponsored · {ad.mediaType}
                        </span>
                      </div>
                    ) : null}

                    <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[10.5px] font-black text-[#D71920] uppercase truncate">
                            {ad.sponsor}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                              ad.isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {ad.isActive ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <h4 className="text-sm font-black text-[#171A21] line-clamp-2 leading-snug">
                          {ad.title}
                        </h4>
                        <a
                          href={ad.targetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#D71920] truncate max-w-full"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{ad.targetUrl}</span>
                        </a>
                      </div>

                      <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-center">
                        <div>
                          <span className="text-[9.5px] text-slate-400 font-bold block uppercase">
                            Views
                          </span>
                          <span className="text-xs font-black text-[#171A21] tabular-nums">
                            {ad.impressions}
                          </span>
                        </div>
                        <div>
                          <span className="text-[9.5px] text-slate-400 font-bold block uppercase">
                            Clicks
                          </span>
                          <span className="text-xs font-black text-[#171A21] tabular-nums">
                            {ad.clicks}
                          </span>
                        </div>
                        <div>
                          <span className="text-[9.5px] text-slate-400 font-bold block uppercase">
                            CTR
                          </span>
                          <span className="text-xs font-black text-emerald-600 tabular-nums">
                            {ctr}%
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleReelAd(ad.id, ad.isActive)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-[#D71920]/40 hover:text-[#D71920] text-xs font-bold cursor-pointer"
                        >
                          <Power className="w-3.5 h-3.5" />
                          {ad.isActive ? 'Pause' : 'Resume'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteReelAd(ad.id)}
                          aria-label="Delete reel ad"
                          className="p-2 rounded-xl text-slate-400 hover:bg-red-50 hover:text-[#D71920] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════ TAB 2: AD NETWORKS & HOW-TO GUIDE ═══════════════ */}
      {tab === 'networks' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-red-50 text-[#D71920] flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </span>
                  <h2 className="text-sm font-black text-[#171A21]">Google AdSense</h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[#171A21] text-[10px] font-black">
                  {configuredSlots > 0 ? `${configuredSlots}/4 Slots Active` : 'Auto / Ready'}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Publisher ID:{' '}
                <code className="font-mono font-bold text-[#171A21]">{adsenseClient}</code>
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                <Link
                  href="/ads.txt"
                  target="_blank"
                  className="inline-flex items-center gap-1 text-[#D71920] hover:underline"
                >
                  /ads.txt देखें <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500">रिपोर्ट: Google AdSense Dashboard</span>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-slate-200 p-6 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-red-50 text-[#D71920] flex items-center justify-center">
                    <Radio className="w-5 h-5" />
                  </span>
                  <h2 className="text-sm font-black text-[#171A21]">Adsterra Fallback Units</h2>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                    adsterraEnabled
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {adsterraEnabled ? 'ON (Active)' : 'OFF (Disabled)'}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Units: <code className="font-mono">320×50</code>,{' '}
                <code className="font-mono">300×250</code>,{' '}
                <code className="font-mono">728×90</code>, Native{' '}
                <code className="font-mono">4:1</code>
              </p>
              <p className="text-[11px] text-slate-500">
                AdSense Review सुरक्षा के लिए Adsterra डिफ़ॉल्ट रूप से बंद है। चालू करने के लिए
                Cloudflare Env में{' '}
                <code className="font-mono bg-slate-100 px-1 rounded">
                  NEXT_PUBLIC_ENABLE_ADSTERRA=true
                </code>{' '}
                सेट करें।
              </p>
            </div>
          </div>

          {/* Step-by-step Hindi Guide for Reel Ads */}
          <div className="rounded-3xl bg-white border border-slate-200 border-l-4 border-l-[#D71920] p-6 space-y-3 shadow-xs">
            <h3 className="text-sm font-black text-[#171A21] flex items-center gap-2">
              <Info className="w-4 h-4 text-[#D71920]" />
              Reels पर विज्ञापन कैसे चालू करें? (3 तरीके)
            </h3>
            <ol className="space-y-2 text-xs text-slate-700 leading-relaxed list-decimal pl-5">
              <li>
                <strong>Direct Sponsored Ads (सबसे तेज़ कमाई):</strong> &ldquo;Reel Ads&rdquo; टैब में{' '}
                <strong>ON</strong> करें, Ad Mode <strong>Direct</strong> या <strong>Both</strong> चुनें,
                और अपना लोकल स्पॉन्सर्ड 9:16 पोस्टर/वीडियो जोड़ें। असली Impressions व Clicks यहीं लाइव दिखेंगे।
              </li>
              <li>
                <strong>Google AdSense (अप्रूवल के बाद):</strong> AdSense में एक{' '}
                <em>Display Ad Unit</em> बनाएं, उसका Slot ID कॉपी करें और &ldquo;AdSense Reel Slot ID&rdquo;
                बॉक्स में डालकर सेव करें।
              </li>
              <li>
                <strong>Adsterra Network (तुरंत चालू):</strong> Ad Mode को{' '}
                <strong>Network</strong> या <strong>Both</strong> पर रखकर Reel Ads ON कर दें — बिना
                AdSense स्लॉट के भी रील्स के बीच अपने आप Adsterra कार्ड दिखेगा।
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* ═══════════════ TAB 3: EXISTING WEBSITE CAMPAIGNS ═══════════════ */}
      {tab === 'campaigns' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#D71920] shrink-0" />
            यहाँ केवल असली डेटाबेस डायरेक्ट कैंपेन के वास्तविक Impressions व Clicks दिखते हैं — कोई नकली या अनुमानित संख्या नहीं।
          </div>

          {websiteAds.length === 0 ? (
            <div className="text-center py-14 border border-dashed border-slate-300 rounded-3xl bg-white space-y-3">
              <Megaphone className="h-10 w-10 text-slate-300 mx-auto" />
              <div>
                <h3 className="text-sm font-black text-[#171A21]">
                  अभी कोई वेबसाइट बैनर कैंपेन नहीं है
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  हेडर/साइडबार बैनर विज्ञापन जोड़ने के लिए नीचे बटन पर क्लिक करें।
                </p>
              </div>
              <Link
                href="/admin/advertisements/new"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-5 py-2.5 shadow-xs"
              >
                <Plus className="h-4 w-4" /> New Campaign
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {websiteAds.map((ad) => {
                const ctr =
                  ad.impressions > 0
                    ? ((ad.clicks / ad.impressions) * 100).toFixed(2)
                    : '0.00';
                return (
                  <div
                    key={ad.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h3 className="text-sm font-black text-[#171A21] leading-snug">
                          {ad.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Slot: <span className="font-bold text-[#171A21]">{ad.position}</span> · Sponsored
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full font-black uppercase text-[9px] shrink-0 ${
                          ad.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {ad.isActive ? 'Active' : 'Paused'}
                      </span>
                    </div>

                    {ad.imageUrl && (
                      <div className="aspect-[4/1] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={ad.imageUrl}
                          alt={ad.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-center">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">
                          Views
                        </span>
                        <span className="text-xs font-black text-[#171A21] tabular-nums">
                          {ad.impressions.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">
                          Clicks
                        </span>
                        <span className="text-xs font-black text-[#171A21] tabular-nums">
                          {ad.clicks.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block uppercase">
                          CTR
                        </span>
                        <span className="text-xs font-black text-emerald-600 tabular-nums">
                          {ctr}%
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center">
                      <span className="text-[10.5px] text-slate-400">
                        {ad.startDate ? format(new Date(ad.startDate), 'dd/MM/yy') : ''} -{' '}
                        {ad.endDate ? format(new Date(ad.endDate), 'dd/MM/yy') : 'Ongoing'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <form action={onToggleWebsiteAd.bind(null, ad.id, ad.isActive)}>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-[#D71920]/40 hover:text-[#D71920] font-bold text-xs cursor-pointer"
                          >
                            <Power className="h-3.5 w-3.5" />
                            {ad.isActive ? 'Pause' : 'Resume'}
                          </button>
                        </form>
                        <form action={onDeleteWebsiteAd.bind(null, ad.id)}>
                          <button
                            type="submit"
                            aria-label="Delete campaign"
                            className="p-2 rounded-xl text-slate-400 hover:bg-red-50 hover:text-[#D71920] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </form>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      </SwipeableTabPanels>
    </div>
  );
}
