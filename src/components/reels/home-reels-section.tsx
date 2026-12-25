'use client';

import * as React from 'react';
import Link from 'next/link';
import { Portal } from '@/components/ui/portal';
import {
  Play,
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  X,
  Volume2,
  VolumeX,
  ArrowUpRight,
  Music2,
  BadgeCheck,
} from 'lucide-react';
import type { ReelRecord } from '@/features/videos/types';
import {
  formatCompactCount,
  getReelArticleHref,
  parseYouTubeId,
} from '@/lib/reels-utils';

interface HomeReelsSectionProps {
  reels: ReelRecord[];
}

function InstagramReelsIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="2" y="2" width="20" height="20" rx="6" />
      <path d="M2 8.5h20" />
      <path d="M7.5 2l3 6.5" />
      <path d="M14 2l3 6.5" />
      <polygon points="10,12 10,18 15.5,15" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function HomeReelsSection({ reels: initialReels }: HomeReelsSectionProps) {
  const [reels, setReels] = React.useState<ReelRecord[]>(initialReels);
  const [modalIdx, setModalIdx] = React.useState<number | null>(null);
  const [isMuted, setIsMuted] = React.useState<boolean>(false);
  const [isPaused, setIsPaused] = React.useState<boolean>(false);
  const [likedIds, setLikedIds] = React.useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = React.useState<Record<string, boolean>>({});
  const [heartBurst, setHeartBurst] = React.useState<string | null>(null);
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState<number>(0);

  const snapRef = React.useRef<HTMLDivElement | null>(null);
  const slideRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const videoRefs = React.useRef<Record<string, HTMLVideoElement | null>>({});
  const viewedIdsRef = React.useRef<Set<string>>(new Set());
  const lastTapRef = React.useRef<number>(0);

  React.useEffect(() => {
    void Promise.resolve().then(() => {
      try {
        const savedLikes = JSON.parse(localStorage.getItem('kc_liked_reels') || '{}');
        const savedMarks = JSON.parse(localStorage.getItem('kc_saved_reels') || '{}');
        if (savedLikes && typeof savedLikes === 'object') setLikedIds(savedLikes);
        if (savedMarks && typeof savedMarks === 'object') setSavedIds(savedMarks);
      } catch {}
    });
  }, []);

  React.useEffect(() => {
    if (modalIdx !== null) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [modalIdx]);

  const recordInteraction = React.useCallback(
    async (reelId: string, action: 'view' | 'like' | 'unlike' | 'share') => {
      try {
        const res = await fetch(`/api/reels/${encodeURIComponent(reelId)}/interact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action }),
        });
        if (!res.ok) return;
        const json = await res.json();
        if (json?.success) {
          setReels((prev) =>
            prev.map((r) =>
              r.id === reelId
                ? {
                    ...r,
                    view_count: json.view_count ?? r.view_count,
                    likes_count: json.likes_count ?? r.likes_count,
                    shares_count: json.shares_count ?? r.shares_count,
                  }
                : r
            )
          );
        }
      } catch {}
    },
    []
  );

  // Sync snap container when modal opens
  React.useEffect(() => {
    if (modalIdx === null) return;
    const el = slideRefs.current[modalIdx];
    if (el) {
      el.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'start' });
    }
  }, [modalIdx !== null]);

  // Track visible slide inside fullscreen modal
  React.useEffect(() => {
    const root = snapRef.current;
    if (modalIdx === null || !root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            const idx = Number((entry.target as HTMLElement).dataset.index);
            if (!Number.isNaN(idx)) {
              setModalIdx(idx);
              setIsPaused(false);
              setProgress(0);
            }
          }
        }
      },
      { root, threshold: [0.65, 0.85] }
    );

    reels.forEach((_, idx) => {
      const node = slideRefs.current[idx];
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [modalIdx !== null, reels]);

  // Manage playback + view count for active modal slide
  React.useEffect(() => {
    if (modalIdx === null) {
      Object.values(videoRefs.current).forEach((v) => v?.pause());
      return;
    }
    const activeReel = reels[modalIdx];
    if (!activeReel) return;

    Object.entries(videoRefs.current).forEach(([id, vid]) => {
      if (!vid) return;
      if (id === activeReel.id) {
        vid.muted = isMuted;
        if (isPaused) {
          vid.pause();
        } else {
          vid.play().catch(() => {
            vid.muted = true;
            setIsMuted(true);
            vid.play().catch(() => {});
          });
        }
      } else {
        vid.pause();
        vid.currentTime = 0;
      }
    });

    if (!viewedIdsRef.current.has(activeReel.id)) {
      viewedIdsRef.current.add(activeReel.id);
      void recordInteraction(activeReel.id, 'view');
    }
  }, [modalIdx, reels, isMuted, isPaused, recordInteraction]);

  // Keyboard support in modal
  React.useEffect(() => {
    if (modalIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalIdx(null);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = Math.min(reels.length - 1, modalIdx + 1);
        slideRefs.current[next]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = Math.max(0, modalIdx - 1);
        slideRefs.current[prev]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      } else if (e.key === 'm' || e.key === 'M') {
        setIsMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalIdx, reels.length]);

  const handleToggleLike = (reel: ReelRecord, forceLike = false) => {
    const currentlyLiked = Boolean(likedIds[reel.id]);
    if (!currentlyLiked || forceLike) {
      setHeartBurst(reel.id);
      setTimeout(() => setHeartBurst(null), 650);
    }
    if (forceLike && currentlyLiked) return;

    const next = !currentlyLiked;
    const map = { ...likedIds, [reel.id]: next };
    setLikedIds(map);
    try {
      localStorage.setItem('kc_liked_reels', JSON.stringify(map));
    } catch {}
    setReels((prev) =>
      prev.map((r) =>
        r.id === reel.id
          ? { ...r, likes_count: Math.max(0, r.likes_count + (next ? 1 : -1)) }
          : r
      )
    );
    void recordInteraction(reel.id, next ? 'like' : 'unlike');
  };

  const handleToggleSave = (reelId: string) => {
    const next = !savedIds[reelId];
    const map = { ...savedIds, [reelId]: next };
    setSavedIds(map);
    try {
      localStorage.setItem('kc_saved_reels', JSON.stringify(map));
    } catch {}
  };

  const handleSurfaceTap = (reel: ReelRecord, eventTimeStamp: number) => {
    if (eventTimeStamp - lastTapRef.current < 270) {
      lastTapRef.current = 0;
      handleToggleLike(reel, true);
      return;
    }
    lastTapRef.current = eventTimeStamp;
    setTimeout(() => {
      if (lastTapRef.current === eventTimeStamp) {
        setIsPaused((p) => !p);
      }
    }, 275);
  };

  if (reels.length === 0) return null;

  return (
    <section className="rounded-3xl bg-white border border-slate-200 p-4 sm:p-6 shadow-sm">
      {/* Clean White + Red Reels Tray Header */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#D71920] flex items-center justify-center text-white shadow-sm shrink-0">
            <InstagramReelsIcon className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#171A21] flex items-center gap-2">
              Reels
              <span className="text-[11px] font-bold text-[#D71920]">खबर कट</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              स्वाइप करें, लाइक/कमेंट करें और संपादकीय टीम को फॉलो करें
            </p>
          </div>
        </div>

        <Link
          href="/reels"
          className="px-3.5 py-1.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition flex items-center gap-1 shrink-0 shadow-xs"
        >
          सभी रील्स <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Pure Instagram 9:16 Vertical Cards Strip */}
      <div className="flex gap-2.5 sm:gap-3.5 overflow-x-auto scrollbar-hide pb-1 snap-x">
        {reels.slice(0, 10).map((reel, idx) => {
          const isHovered = hoveredId === reel.id;
          const isYt = Boolean(parseYouTubeId(reel.video_url));

          return (
            <button
              key={reel.id}
              type="button"
              onClick={() => setModalIdx(idx)}
              onMouseEnter={() => setHoveredId(reel.id)}
              onMouseLeave={() => setHoveredId(null)}
              className="group relative w-[148px] sm:w-[178px] aspect-[9/16] rounded-2xl overflow-hidden shrink-0 snap-start bg-black text-left shadow-md cursor-pointer"
            >
              {isHovered && !isYt ? (
                <video
                  src={reel.video_url}
                  poster={reel.thumbnail_url || undefined}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={
                    reel.thumbnail_url ||
                    'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=600&q=80'
                  }
                  alt={reel.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              )}

              {/* Subtle Bottom Dark Scrim Only (Clean Instagram Look) */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-black/20" />

              {/* Top-Right Signature Instagram Reels Icon */}
              <span className="absolute top-2.5 right-2.5 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                <InstagramReelsIcon className="w-4.5 h-4.5" />
              </span>

              {/* Bottom Creator + Title + View/Like Overlay */}
              <div className="absolute bottom-2.5 inset-x-2.5 space-y-1.5">
                {reel.author?.display_name && (
                  <p className="text-[10px] font-bold text-rose-100 flex items-center gap-1 truncate drop-shadow">
                    <span className="truncate">{reel.author.display_name}</span>
                    {reel.author.is_verified && (
                      <BadgeCheck className="w-3 h-3 text-sky-400 shrink-0" />
                    )}
                  </p>
                )}
                <h3 className="text-[11.5px] sm:text-xs font-bold text-white line-clamp-2 leading-snug drop-shadow">
                  {reel.title}
                </h3>
                <div className="flex items-center justify-between text-[11px] font-bold text-white/95 drop-shadow">
                  <span className="flex items-center gap-1">
                    <Play className="w-3 h-3 fill-white" />
                    {formatCompactCount(reel.view_count)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Heart className="w-3 h-3" />
                    {formatCompactCount(reel.likes_count)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* True Edge-to-Edge Fullscreen Instagram Reels Swipe Modal */}
      {modalIdx !== null && (
        <Portal lockScroll onEscape={() => setModalIdx(null)}>
          <div className="fixed inset-0 z-[9000] bg-black text-white flex items-center justify-center">
          <div className="relative w-full h-full sm:w-auto sm:h-[calc(100dvh-28px)] sm:max-h-[860px] sm:aspect-[9/16] sm:rounded-2xl overflow-hidden bg-black sm:border sm:border-white/15 shadow-2xl">
            {/* Floating Top Header inside Reel */}
            <div className="pointer-events-none absolute top-0 inset-x-0 z-30 p-3.5 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent">
              <span className="text-base font-black text-white drop-shadow">Reels</span>
              <div className="pointer-events-auto flex items-center gap-2">
                <Link
                  href="/reels"
                  className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-[11px] font-bold text-white"
                >
                  फुल फ़ीड ↗
                </Link>
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center"
                  aria-label="Toggle Mute"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setModalIdx(null)}
                  className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center"
                  aria-label="Close Reels"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>

            <div
              ref={snapRef}
              className="w-full h-full overflow-y-auto snap-y snap-mandatory scrollbar-hide"
            >
              {reels.map((reel, idx) => {
                const isActive = idx === modalIdx;
                const ytId = parseYouTubeId(reel.video_url);
                const articleHref = getReelArticleHref(reel.article);
                const isLiked = Boolean(likedIds[reel.id]);
                const isSaved = Boolean(savedIds[reel.id]);

                return (
                  <div
                    key={reel.id}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                    data-index={idx}
                    className="w-full h-full snap-start snap-always relative bg-black overflow-hidden"
                  >
                    {ytId ? (
                      isActive ? (
                        <iframe
                          src={`https://www.youtube.com/embed/${ytId}?autoplay=1&mute=${
                            isMuted ? 1 : 0
                          }&loop=1&playlist=${ytId}&playsinline=1&controls=0&rel=0`}
                          title={reel.title}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <img
                          src={reel.thumbnail_url || `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`}
                          alt={reel.title}
                          className="w-full h-full object-cover"
                        />
                      )
                    ) : (
                      <video
                        ref={(el) => {
                          videoRefs.current[reel.id] = el;
                        }}
                        src={reel.video_url}
                        poster={reel.thumbnail_url || undefined}
                        playsInline
                        loop
                        muted={isMuted}
                        preload={Math.abs(idx - modalIdx) <= 1 ? 'auto' : 'metadata'}
                        onClick={(e) => handleSurfaceTap(reel, e.timeStamp)}
                        onTimeUpdate={(e) => {
                          if (!isActive) return;
                          const v = e.currentTarget;
                          if (v.duration) setProgress((v.currentTime / v.duration) * 100);
                        }}
                        className="w-full h-full object-cover cursor-pointer"
                      />
                    )}

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                    {isActive && isPaused && !ytId && (
                      <button
                        type="button"
                        onClick={() => setIsPaused(false)}
                        className="absolute inset-0 z-10 flex items-center justify-center"
                      >
                        <span className="w-16 h-16 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                          <Play className="w-8 h-8 text-white fill-white ml-1" />
                        </span>
                      </button>
                    )}

                    {heartBurst === reel.id && (
                      <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                        <Heart className="w-24 h-24 text-[#FF2D55] fill-[#FF2D55] animate-ping" />
                      </div>
                    )}

                    {/* Right Action Column */}
                    <div className="absolute right-3 bottom-5 z-20 flex flex-col items-center gap-5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleLike(reel);
                        }}
                        className="flex flex-col items-center gap-1"
                      >
                        <Heart
                          className={`w-7 h-7 drop-shadow ${
                            isLiked ? 'text-[#FF2D55] fill-[#FF2D55]' : 'text-white'
                          }`}
                        />
                        <span className="text-[11px] font-semibold">
                          {formatCompactCount(reel.likes_count)}
                        </span>
                      </button>

                      <Link
                        href={`/reels?reel=${encodeURIComponent(reel.slug)}`}
                        className="flex flex-col items-center gap-1 text-white"
                      >
                        <MessageCircle className="w-7 h-7 drop-shadow" />
                        <span className="text-[11px] font-semibold">टिप्पणी</span>
                      </Link>

                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          `${reel.title} — https://khabarcut.in/reels?reel=${encodeURIComponent(
                            reel.slug
                          )}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => void recordInteraction(reel.id, 'share')}
                        className="flex flex-col items-center gap-1 text-white"
                      >
                        <Send className="w-6 h-6 -rotate-12 drop-shadow" />
                        <span className="text-[11px] font-semibold">
                          {formatCompactCount(reel.shares_count)}
                        </span>
                      </a>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSave(reel.id);
                        }}
                        aria-label="Save"
                      >
                        <Bookmark
                          className={`w-6 h-6 drop-shadow ${
                            isSaved ? 'text-amber-400 fill-amber-400' : 'text-white'
                          }`}
                        />
                      </button>
                    </div>

                    {/* Bottom Left Creator + Caption */}
                    <div className="absolute bottom-5 left-3.5 right-14 z-20 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        {reel.author?.slug ? (
                          <Link
                            href={`/authors/${encodeURIComponent(reel.author.slug)}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setModalIdx(null);
                            }}
                            className="flex items-center gap-2 group/modal-author"
                          >
                            <div className="w-7 h-7 rounded-full p-[1.5px] bg-[#D71920] shrink-0 overflow-hidden">
                              {reel.author.avatar_url ? (
                                <img
                                  src={reel.author.avatar_url}
                                  alt={reel.author.display_name}
                                  className="w-full h-full rounded-full object-cover object-top bg-white"
                                />
                              ) : (
                                <div className="w-full h-full rounded-full bg-white text-[#D71920] flex items-center justify-center text-[9px] font-black">
                                  {reel.author.display_name.charAt(0).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <span className="text-xs font-extrabold text-white group-hover/modal-author:underline flex items-center gap-1">
                              {reel.author.display_name}
                              {reel.author.is_verified && (
                                <BadgeCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              )}
                            </span>
                          </Link>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-[#D71920] flex items-center justify-center text-[9px] font-black text-white">
                              KC
                            </div>
                            <span className="text-xs font-extrabold text-white">
                              {reel.author?.display_name || 'Khabar Cut'}
                            </span>
                          </div>
                        )}
                        {articleHref && (
                          <Link
                            href={articleHref}
                            className="px-2.5 py-0.5 rounded-lg border border-white/75 text-white text-[10px] font-bold hover:bg-white hover:text-black transition flex items-center gap-0.5"
                          >
                            {reel.cta_label || 'पूरी खबर'} <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-white line-clamp-2 leading-snug drop-shadow">
                        {reel.title}
                      </p>
                      <div className="inline-flex items-center gap-1.5 text-[10px] text-zinc-200 px-2 py-0.5 rounded-full bg-black/40 border border-white/10">
                        <Music2 className="w-3 h-3" />
                        <span>Khabar Cut · Original News Audio</span>
                      </div>
                    </div>

                    {isActive && !ytId && (
                      <div className="absolute bottom-0 inset-x-0 z-30 h-[2.5px] bg-white/30">
                        <div
                          className="h-full bg-white transition-all duration-100"
                          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Desktop Prev / Next outside modal phone frame */}
          <div className="hidden sm:flex flex-col gap-3 ml-5">
            <button
              type="button"
              disabled={modalIdx <= 0}
              onClick={() =>
                slideRefs.current[Math.max(0, modalIdx - 1)]?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                })
              }
              className="w-11 h-11 rounded-full bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 border border-white/10 flex items-center justify-center"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={modalIdx >= reels.length - 1}
              onClick={() =>
                slideRefs.current[Math.min(reels.length - 1, modalIdx + 1)]?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                })
              }
              className="w-11 h-11 rounded-full bg-zinc-900 hover:bg-zinc-800 disabled:opacity-30 border border-white/10 flex items-center justify-center"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
          </div>
        </Portal>
      )}
    </section>
  );
}
