'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Radio,
  Tv,
  Flame,
  BookOpen,
  Newspaper,
  Users,
  Share2,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Volume2,
  VolumeX,
  BadgeCheck,
  ArrowRight,
  MessageCircle,
  Film,
  Eye,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Portal } from '@/components/ui/portal';
import { ModernSharePanel } from '@/components/public/modern-share-panel';
import {
  LIVE_REACTIONS_META,
  LIVE_REALTIME_CHANNEL,
  type LiveChatMessageItem,
  type LiveHubState,
  type LivePollSnapshot,
  type LiveReactionCounts,
  type LiveReactionKey,
  type LiveStreamConfig,
} from '@/lib/live-stream';
import {
  LiveFloatingReactions,
  type FloatingReactionParticle,
} from '@/components/live/live-floating-reactions';
import { LiveChatPanel } from '@/components/live/live-chat-panel';
import { LivePollCard } from '@/components/live/live-poll-card';
import { formatCompactCount, formatDuration } from '@/lib/reels-utils';

export interface LiveBreakingItem {
  id: string;
  title: string;
  href: string;
  timeLabel: string;
}

export interface LiveReelItem {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  duration: number | null;
  viewCount: number;
}

export interface ActiveLiveBlogBanner {
  id: string;
  title: string;
  startedAt: string;
}

interface LiveStreamStudioProps {
  config: LiveStreamConfig;
  initialState: LiveHubState;
  breakingItems: LiveBreakingItem[];
  reels: LiveReelItem[];
  activeLiveBlog: ActiveLiveBlogBanner | null;
  sessionUserName: string | null;
}

function getOrCreateLiveVisitorId(): string {
  if (typeof window === 'undefined') return 'server';
  const key = 'kc_live_visitor_id';
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const next = `lv-${crypto.randomUUID()}`;
    window.localStorage.setItem(key, next);
    return next;
  } catch {
    return `lv-${Math.random().toString(36).slice(2, 12)}`;
  }
}

function formatCountdown(targetIso: string, nowMs: number): string | null {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days} दिन ${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

export function LiveStreamStudio({
  config,
  initialState,
  breakingItems,
  reels,
  activeLiveBlog,
  sessionUserName,
}: LiveStreamStudioProps) {
  const [reactions, setReactions] = React.useState<LiveReactionCounts>(
    initialState.reactions
  );
  const [messages, setMessages] = React.useState<LiveChatMessageItem[]>(
    initialState.messages
  );
  const [activePoll, setActivePoll] = React.useState<LivePollSnapshot | null>(
    initialState.activePoll
  );
  const [viewerCount, setViewerCount] = React.useState<number | null>(null);
  const [realtimeReady, setRealtimeReady] = React.useState(false);

  const [particles, setParticles] = React.useState<FloatingReactionParticle[]>([]);
  const [activeTab, setActiveTab] = React.useState<'chat' | 'breaking' | 'reels'>('chat');
  const [theaterMode, setTheaterMode] = React.useState(false);
  const [muted, setMuted] = React.useState(false);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

  // Chat composer
  const [guestName, setGuestName] = React.useState('');
  const [chatInput, setChatInput] = React.useState('');
  const [sendingChat, setSendingChat] = React.useState(false);
  const [chatError, setChatError] = React.useState<string | null>(null);

  // Poll voting
  const [votingPoll, setVotingPoll] = React.useState(false);

  // Scheduled countdown (updated on interval only when scheduledAt exists)
  const [countdownText, setCountdownText] = React.useState<string | null>(null);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const channelRef = React.useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(
    null
  );
  const pendingReactionsRef = React.useRef<Partial<Record<LiveReactionKey, number>>>({});
  const flushTimerRef = React.useRef<number | null>(null);
  const particleTimersRef = React.useRef<number[]>([]);

  const totalReactions = React.useMemo(
    () => Object.values(reactions).reduce((sum, n) => sum + Number(n || 0), 0),
    [reactions]
  );

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/live`
      : 'https://khabarcut.in/live';

  const spawnParticle = React.useCallback((key: LiveReactionKey) => {
    const meta = LIVE_REACTIONS_META.find((m) => m.key === key);
    if (!meta) return;
    const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const particle: FloatingReactionParticle = {
      id,
      emoji: meta.emoji,
      rightPct: 8 + Math.round(Math.random() * 58),
      swayA: Math.round((Math.random() - 0.5) * 28),
      swayB: Math.round((Math.random() - 0.5) * 34),
      sizePx: 24 + Math.round(Math.random() * 12),
    };
    setParticles((prev) => [...prev.slice(-21), particle]);

    const t = window.setTimeout(() => {
      setParticles((prev) => prev.filter((item) => item.id !== id));
    }, 2400);
    particleTimersRef.current.push(t);
  }, []);

  // Load user-specific poll vote state on client mount
  React.useEffect(() => {
    let cancelled = false;
    const vid = getOrCreateLiveVisitorId();
    void (async () => {
      try {
        const res = await fetch(
          `/api/public/live/state?visitorId=${encodeURIComponent(vid)}`
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { data?: LiveHubState };
        if (cancelled || !json.data) return;
        setReactions(json.data.reactions);
        setMessages(json.data.messages);
        setActivePoll(json.data.activePoll);
      } catch {
        // Keep SSR state cleanly
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Countdown tick when stream is scheduled in the future
  React.useEffect(() => {
    if (config.enabled || !config.scheduledAt) return;
    const target = config.scheduledAt;
    const tick = () => {
      setCountdownText(formatCountdown(target, Date.now()));
    };
    const initTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [config.enabled, config.scheduledAt]);

  // Connect Supabase Realtime channel for Presence + Live Reactions + Live Chat + Poll Sync
  React.useEffect(() => {
    const supabase = createClient();
    const visitorId = getOrCreateLiveVisitorId();

    const channel = supabase.channel(LIVE_REALTIME_CHANNEL, {
      config: {
        broadcast: { self: false },
        presence: { key: visitorId },
      },
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const uniqueViewers = Object.keys(state).length;
        setViewerCount(uniqueViewers > 0 ? uniqueViewers : 1);
      })
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        const key = (payload as { key?: string } | null)?.key as
          | LiveReactionKey
          | undefined;
        if (!key) return;
        spawnParticle(key);
        setReactions((prev) => ({
          ...prev,
          [key]: (prev[key] ?? 0) + 1,
        }));
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        const msg = (payload as { message?: LiveChatMessageItem } | null)?.message;
        if (!msg?.id) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev.slice(-79), msg];
        });
      })
      .on('broadcast', { event: 'poll_refresh' }, () => {
        const vid = getOrCreateLiveVisitorId();
        void fetch(`/api/public/live/state?visitorId=${encodeURIComponent(vid)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((json: { data?: LiveHubState } | null) => {
            if (json?.data) setActivePoll(json.data.activePoll);
          })
          .catch(() => {});
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeReady(true);
          try {
            await channel.track({ joinedAt: Date.now() });
          } catch {
            // Presence optional fallback
          }
        }
      });

    channelRef.current = channel;
    const timersSnapshot = particleTimersRef.current;

    return () => {
      if (flushTimerRef.current) {
        window.clearTimeout(flushTimerRef.current);
      }
      timersSnapshot.forEach((t) => window.clearTimeout(t));
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [spawnParticle]);

  const flushReactions = React.useCallback(async () => {
    const batch = pendingReactionsRef.current;
    pendingReactionsRef.current = {};
    const keys = Object.keys(batch) as LiveReactionKey[];
    if (keys.length === 0) return;

    try {
      const res = await fetch('/api/public/live/reactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ counts: batch }),
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: LiveReactionCounts };
        if (json.data) {
          setReactions((prev) => {
            const next = { ...prev };
            for (const item of LIVE_REACTIONS_META) {
              next[item.key] = Math.max(prev[item.key] ?? 0, json.data?.[item.key] ?? 0);
            }
            return next;
          });
        }
      }
    } catch {
      // Non-fatal; local burst already played
    }
  }, []);

  const handleReact = (key: LiveReactionKey) => {
    if (!config.reactionsEnabled) return;
    try {
      navigator.vibrate?.(8);
    } catch {}
    spawnParticle(key);
    setReactions((prev) => ({
      ...prev,
      [key]: (prev[key] ?? 0) + 1,
    }));

    pendingReactionsRef.current[key] = (pendingReactionsRef.current[key] ?? 0) + 1;

    // Broadcast instantly to other live viewers
    if (channelRef.current) {
      void channelRef.current.send({
        type: 'broadcast',
        event: 'reaction',
        payload: { key },
      });
    }

    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
    }
    flushTimerRef.current = window.setTimeout(() => {
      void flushReactions();
    }, 1800);
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      const vid = getOrCreateLiveVisitorId();
      const res = await fetch(
        `/api/public/live/state?visitorId=${encodeURIComponent(vid)}`
      );
      if (res.ok) {
        const json = (await res.json()) as { data?: LiveHubState };
        if (json.data) {
          setReactions(json.data.reactions);
          setMessages(json.data.messages);
          setActivePoll(json.data.activePoll);
        }
      }
    } catch {
      // Silent refresh error
    } finally {
      setRefreshing(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || sendingChat) return;

    setSendingChat(true);
    setChatError(null);
    try {
      const res = await fetch('/api/public/live/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorName: guestName.trim() || undefined,
          visitorId: getOrCreateLiveVisitorId(),
          body: trimmed,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: LiveChatMessageItem;
        error?: string;
      } | null;

      if (!res.ok || !json?.data) {
        setChatError(json?.error || 'संदेश भेजा नहीं जा सका।');
        return;
      }

      const saved = json.data;
      setMessages((prev) =>
        prev.some((m) => m.id === saved.id) ? prev : [...prev.slice(-79), saved]
      );
      setChatInput('');

      if (channelRef.current) {
        void channelRef.current.send({
          type: 'broadcast',
          event: 'chat',
          payload: { message: saved },
        });
      }
    } catch {
      setChatError('नेटवर्क त्रुटि — कृपया दोबारा कोशिश करें।');
    } finally {
      setSendingChat(false);
    }
  };

  const handleVotePoll = async (pollId: string, optionId: string) => {
    if (votingPoll) return;
    setVotingPoll(true);
    try {
      const res = await fetch('/api/public/live/poll/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pollId,
          optionId,
          visitorId: getOrCreateLiveVisitorId(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: LivePollSnapshot | null;
      } | null;
      if (res.ok && json?.data) {
        setActivePoll(json.data);
        if (channelRef.current) {
          void channelRef.current.send({
            type: 'broadcast',
            event: 'poll_refresh',
            payload: { pollId },
          });
        }
      }
    } catch {
      // Non-fatal
    } finally {
      setVotingPoll(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleTogglePiP = async () => {
    const el = videoRef.current;
    if (!el || !('pictureInPictureEnabled' in document)) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await el.requestPictureInPicture();
      }
    } catch {
      // Browser declined PiP
    }
  };

  const isDirectVideo =
    config.enabled &&
    (config.sourceType === 'mp4' || config.sourceType === 'hls') &&
    Boolean(config.directStreamUrl);

  const isYouTube =
    config.enabled && config.sourceType === 'youtube' && Boolean(config.videoId);

  return (
    <div className="space-y-6">
      {/* Top Studio Header Bar */}
      <header className="rounded-3xl border border-slate-200/90 bg-white/95 backdrop-blur-xl px-5 py-4 sm:px-6 sm:py-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {config.enabled ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D71920] text-white text-[10px] font-black uppercase tracking-[0.14em] shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                ON AIR · LIVE
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[10px] font-black uppercase tracking-[0.14em]">
                <Radio className="w-3 h-3" /> BROADCAST DESK
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full bg-[#F7F8FA] border border-slate-200 text-[10.5px] font-extrabold text-slate-700">
              {config.categoryLabel}
            </span>
            {realtimeReady && viewerCount !== null && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-extrabold tabular-nums">
                <Users className="w-3 h-3" />
                {viewerCount} अभी देख रहे हैं
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#171A21] leading-tight">
            {config.enabled && config.title
              ? config.title
              : 'Khabar Cut लाइव टीवी व इंटरैक्टिव स्टूडियो'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            सीधे संपादकीय डेस्क से लाइव प्रसारण, रीयल-टाइम रिएक्शन, लाइव चैट और जनमत पोल।
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            aria-label="अपडेट रिफ्रेश करें"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-xs font-extrabold text-[#171A21] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#D71920]' : ''}`} />
            रिफ्रेश
          </button>
          <Link
            href="/live-blogs"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition-colors shadow-xs"
          >
            लाइव ब्लॉग्स <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Main Responsive Studio Grid */}
      <div
        className={`grid grid-cols-1 gap-6 items-start ${
          theaterMode ? 'lg:grid-cols-1' : 'lg:grid-cols-12'
        }`}
      >
        {/* Video Stage + Reaction Rail + Info + Poll */}
        <div className={theaterMode ? 'space-y-4' : 'lg:col-span-8 space-y-4'}>
          {/* Player Container with Live Floating Reactions */}
          <div
            className={`relative rounded-3xl overflow-hidden border border-slate-200/90 shadow-md ${
              isYouTube || isDirectVideo
                ? 'aspect-video bg-slate-950'
                : 'min-h-[310px] sm:aspect-video bg-white flex'
            }`}
          >
            {isYouTube ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${config.videoId}?rel=0&modestbranding=1`}
                title={config.title || 'Khabar Cut Live Video News'}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : isDirectVideo ? (
              <>
                <video
                  ref={videoRef}
                  src={config.directStreamUrl}
                  controls
                  playsInline
                  autoPlay
                  muted={muted}
                  className="w-full h-full object-contain bg-black"
                />
                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  aria-label={muted ? 'आवाज़ चालू करें' : 'म्यूट करें'}
                  className="absolute top-3 left-3 z-20 w-9 h-9 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-[#D71920] transition-colors cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </>
            ) : (
              /* Clean White + Red Broadcast Standby Slate */
              <div className="w-full flex-1 bg-gradient-to-br from-white via-[#F9FAFB] to-red-50/70 border-t-4 border-t-[#D71920] flex items-center justify-center px-5 py-7 sm:p-8 text-center">
                <div className="max-w-lg space-y-3.5 sm:space-y-4">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#D71920]/10 border border-[#D71920]/20 text-[#D71920] flex items-center justify-center mx-auto shadow-xs">
                    <Tv className="w-7 h-7 sm:w-8 sm:h-8" />
                  </div>
                  <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[10px] font-black uppercase tracking-[0.14em]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D71920]" />
                      {countdownText ? 'अगला प्रसारण जल्द शुरू होगा' : 'Broadcast Standby'}
                    </span>
                    <h2 className="text-lg sm:text-2xl font-black text-[#171A21] leading-snug">
                      {countdownText
                        ? 'अगला लाइव बुलेटिन शुरू होने वाला है'
                        : 'इस समय कोई लाइव वीडियो चालू नहीं है'}
                    </h2>
                    {countdownText ? (
                      <p className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-red-200 text-[#D71920] text-sm sm:text-base font-black tabular-nums shadow-xs">
                        <Clock className="w-4 h-4" />
                        {countdownText}
                      </p>
                    ) : (
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        नीचे लाइव रिएक्शन व चैट खुली हैं। विशेष प्रसारण शुरू होते ही वीडियो यहाँ लाइव चलेगा। तब तक रील्स या लाइव ब्लॉग देखें।
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <Link
                      href="/reels"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition-colors shadow-xs"
                    >
                      <Film className="w-3.5 h-3.5" /> रील्स देखें
                    </Link>
                    <Link
                      href="/trending"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] text-xs font-bold transition-colors"
                    >
                      <Flame className="w-3.5 h-3.5 text-[#D71920]" /> ट्रेंडिंग
                    </Link>
                    <Link
                      href="/epaper"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] text-xs font-bold transition-colors"
                    >
                      <Newspaper className="w-3.5 h-3.5" /> ई-पेपर
                    </Link>
                    <Link
                      href="/web-stories"
                      className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] text-xs font-bold transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> वेब स्टोरीज़
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Floating Live Emoji Reaction Stream */}
            {config.reactionsEnabled && <LiveFloatingReactions particles={particles} />}
          </div>

          {/* Interactive Live Reactions + Studio Action Controls */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
            {/* 6 Real-Time Reaction Pills */}
            {config.reactionsEnabled ? (
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide max-w-full pb-0.5 sm:pb-0">
                {LIVE_REACTIONS_META.map((item) => {
                  const count = reactions[item.key] ?? 0;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleReact(item.key)}
                      title={item.label}
                      aria-label={`${item.label} रिएक्शन भेजें`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 bg-[#F7F8FA] hover:bg-red-50 hover:border-red-200 transition-all cursor-pointer active:scale-110 shrink-0"
                    >
                      <span className="text-base leading-none">{item.emoji}</span>
                      <span className="text-[11px] font-black text-[#171A21] tabular-nums">
                        {formatCompactCount(count)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-500">
                लाइव रिएक्शन अभी बंद हैं
              </span>
            )}

            {/* Action Buttons: Theater, PiP, Copy, Share */}
            <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto sm:ml-auto">
              <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[10.5px] font-black tabular-nums">
                {formatCompactCount(totalReactions)} रिएक्शन
              </span>

              <div className="flex items-center gap-1.5 shrink-0">

              {isDirectVideo && (
                <button
                  type="button"
                  onClick={() => void handleTogglePiP()}
                  aria-label="Picture in Picture"
                  title="मिनी प्लेयर (PiP)"
                  className="w-9 h-9 rounded-full border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setTheaterMode((prev) => !prev)}
                aria-label={theaterMode ? 'सामान्य मोड' : 'थिएटर मोड'}
                title={theaterMode ? 'सामान्य मोड' : 'थिएटर मोड'}
                className={`hidden lg:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-xs font-extrabold transition-colors cursor-pointer ${
                  theaterMode
                    ? 'bg-[#D71920] border-[#D71920] text-white'
                    : 'bg-white border-slate-200 text-[#171A21] hover:border-[#D71920] hover:text-[#D71920]'
                }`}
              >
                {theaterMode ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span>{theaterMode ? 'सामान्य' : 'थिएटर'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                aria-label="लिंक कॉपी करें"
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-xs font-extrabold transition-colors cursor-pointer ${
                  copied
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-white border-slate-200 text-[#171A21] hover:border-[#D71920] hover:text-[#D71920]'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copied ? 'कॉपी हुआ' : 'लिंक'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                aria-label="लाइव प्रसारण शेयर करें"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition-colors cursor-pointer shadow-xs"
              >
                <Share2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span>शेयर</span>
              </button>
              </div>
            </div>
          </div>

          {/* Host Info & Active Live Blog Link Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-white border-2 border-[#D71920] p-1 shrink-0">
                  <img
                    src="/logo.png"
                    alt="Khabar Cut"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-black text-[#171A21] flex items-center gap-1 truncate">
                    {config.hostName}
                    <BadgeCheck className="w-4 h-4 text-sky-500 shrink-0" />
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    सत्यापित प्रसारण · khabarcut.in
                  </p>
                </div>
              </div>

              {activeLiveBlog && (
                <Link
                  href={`/live-blogs/${activeLiveBlog.id}`}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-red-50 hover:bg-red-100/80 border border-red-200 text-[#D71920] text-xs font-extrabold transition-colors max-w-full"
                >
                  <span className="w-2 h-2 rounded-full bg-[#D71920] animate-pulse shrink-0" />
                  <span className="truncate max-w-[260px]">{activeLiveBlog.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              )}
            </div>

            {config.description && (
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {config.description}
              </p>
            )}
          </div>

          {/* Live Audience Poll (only rendered when admin creates a real active poll) */}
          {activePoll && (
            <LivePollCard
              poll={activePoll}
              voting={votingPoll}
              onVote={(pollId, optionId) => void handleVotePoll(pollId, optionId)}
            />
          )}
        </div>

        {/* Right Interactive Studio Rail (Live Chat / Breaking News / Reels) */}
        <aside
          className={`rounded-3xl border border-slate-200/90 bg-white shadow-xs overflow-hidden flex flex-col ${
            theaterMode ? '' : 'lg:col-span-4'
          }`}
        >
          {/* Tabs */}
          <div className="p-2 border-b border-slate-200/90 bg-[#F7F8FA] grid grid-cols-3 gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-2xl text-xs font-extrabold transition-colors duration-100 cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#D71920] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>चैट</span>
              <span
                className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-full leading-none ${
                  activeTab === 'chat'
                    ? 'bg-white/25 text-white'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {messages.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('breaking')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-2xl text-xs font-extrabold transition-colors duration-100 cursor-pointer ${
                activeTab === 'breaking'
                  ? 'bg-[#D71920] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>ब्रेकिंग</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('reels')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-2xl text-xs font-extrabold transition-colors duration-100 cursor-pointer ${
                activeTab === 'reels'
                  ? 'bg-[#D71920] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>रील्स</span>
            </button>
          </div>

          {/* Tab Panels */}
          {activeTab === 'chat' && (
            <LiveChatPanel
              messages={messages}
              chatEnabled={config.chatEnabled}
              pinnedAnnouncement={config.pinnedAnnouncement}
              sessionUserName={sessionUserName}
              guestName={guestName}
              onGuestNameChange={setGuestName}
              input={chatInput}
              onInputChange={setChatInput}
              sending={sendingChat}
              errorMsg={chatError}
              onSubmit={(e) => void handleSendChat(e)}
            />
          )}

          {activeTab === 'breaking' && (
            <div className="h-[460px] lg:h-[520px] overflow-y-auto overscroll-contain p-4">
              {breakingItems.length === 0 ? (
                <p className="text-xs text-slate-500 py-12 text-center">
                  अभी कोई सक्रिय ब्रेकिंग अलर्ट नहीं है।
                </p>
              ) : (
                <ul className="divide-y divide-slate-200/80">
                  {breakingItems.map((item) => (
                    <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                      <Link
                        href={item.href}
                        prefetch={false}
                        className="group block space-y-1"
                      >
                        {item.timeLabel && (
                          <span className="text-[10px] font-bold text-[#D71920] tabular-nums">
                            {item.timeLabel}
                          </span>
                        )}
                        <p className="text-sm font-bold text-[#171A21] group-hover:text-[#D71920] leading-snug transition-colors">
                          {item.title}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'reels' && (
            <div className="h-[460px] lg:h-[520px] overflow-y-auto overscroll-contain p-3.5 space-y-2.5">
              {reels.length === 0 ? (
                <p className="text-xs text-slate-500 py-12 text-center">
                  अभी कोई प्रकाशित रील उपलब्ध नहीं है।
                </p>
              ) : (
                reels.map((r) => (
                  <Link
                    key={r.id}
                    href={`/reels?reel=${encodeURIComponent(r.slug)}`}
                    className="flex items-center gap-3 p-2 rounded-2xl border border-slate-200/80 bg-[#F7F8FA] hover:bg-white hover:border-red-200 transition-colors group"
                  >
                    <div className="relative w-14 aspect-[9/16] rounded-xl overflow-hidden bg-slate-900 shrink-0">
                      {r.thumbnailUrl ? (
                        <img
                          src={r.thumbnailUrl}
                          alt={r.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/70">
                          <Film className="w-5 h-5" />
                        </div>
                      )}
                      {r.duration ? (
                        <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/70 text-white text-[9px] font-bold tabular-nums">
                          {formatDuration(r.duration)}
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="text-[10px] font-black text-[#D71920] uppercase tracking-wider">
                        Reel
                      </span>
                      <p className="text-xs font-extrabold text-[#171A21] group-hover:text-[#D71920] line-clamp-2 leading-snug transition-colors">
                        {r.title}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-500 tabular-nums">
                        <Eye className="w-3 h-3" /> {formatCompactCount(r.viewCount)} views
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Modern Branded Share Modal */}
      {shareOpen && (
        <Portal lockScroll onEscape={() => setShareOpen(false)}>
          <ModernSharePanel
            title={config.title || 'Khabar Cut लाइव टीवी व ब्रेकिंग डेस्क'}
            shareUrl={shareUrl}
            eyebrow="Khabar Cut LIVE"
            copied={copied}
            onCopyLink={() => void handleCopyLink()}
            onClose={() => setShareOpen(false)}
          />
        </Portal>
      )}
    </div>
  );
}
