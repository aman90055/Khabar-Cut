'use client';

import * as React from 'react';
import Link from 'next/link';
import { Portal } from '@/components/ui/portal';
import {
  Play,
  Heart,
  MessageCircle,
  Share2,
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
  UserPlus,
  UserCheck,
  MoreHorizontal,
  SkipForward,
  Eye,
} from 'lucide-react';
import type { ReelRecord } from '@/features/videos/types';
import {
  formatCompactCount,
  formatDuration,
  getReelArticleHref,
  getReelCategoryLabel,
  parseYouTubeId,
} from '@/lib/reels-utils';
import {
  DEFAULT_REEL_FALLBACK_IMG,
  ReelsMarkIcon,
  getOrCreateFollowerKey,
  readBooleanMap,
  writeBooleanMap,
} from '@/components/reels/reels-icons';
import {
  PLAYBACK_SPEEDS,
  ReelCommentsSheet,
  ReelOptionsSheet,
  ReelShareSheet,
  type PlaybackSpeed,
  type ReelCommentItem,
  type ReelSessionUser,
} from '@/components/reels/reel-sheets';
import {
  createEmptyReactionsSnapshot,
  getOrCreateCommentVisitorId,
  toggleReactionSnapshot,
  type CommentReactionKey,
  type CommentReactionsSnapshot,
} from '@/lib/comment-reactions';

interface HomeReelsSectionProps {
  reels: ReelRecord[];
}

export function HomeReelsSection({ reels: initialReels }: HomeReelsSectionProps) {
  const [reels, setReels] = React.useState<ReelRecord[]>(initialReels);
  const [modalIdx, setModalIdx] = React.useState<number | null>(null);
  const [isMuted, setIsMuted] = React.useState<boolean>(false);
  const [isPaused, setIsPaused] = React.useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = React.useState<PlaybackSpeed>(1);
  const [autoNext, setAutoNext] = React.useState<boolean>(false);
  const [likedIds, setLikedIds] = React.useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = React.useState<Record<string, boolean>>({});
  const [followedAuthorIds, setFollowedAuthorIds] = React.useState<Record<string, boolean>>({});
  const [heartBurst, setHeartBurst] = React.useState<string | null>(null);
  const [hoveredId, setHoveredId] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState<number>(0);

  // Reusable sheets inside homepage modal
  const [commentSheetReel, setCommentSheetReel] = React.useState<ReelRecord | null>(null);
  const [shareSheetReel, setShareSheetReel] = React.useState<ReelRecord | null>(null);
  const [optionsSheetReel, setOptionsSheetReel] = React.useState<ReelRecord | null>(null);
  const [comments, setComments] = React.useState<ReelCommentItem[]>([]);
  const [commentCounts, setCommentCounts] = React.useState<Record<string, number>>({});
  const [commentsLoading, setCommentsLoading] = React.useState<boolean>(false);
  const [commentInput, setCommentInput] = React.useState<string>('');
  const [commentError, setCommentError] = React.useState<string | null>(null);
  const [guestName, setGuestName] = React.useState<string>('');
  const [postingComment, setPostingComment] = React.useState<boolean>(false);
  const [copiedSlug, setCopiedSlug] = React.useState<string | null>(null);
  const [sessionUser, setSessionUser] = React.useState<ReelSessionUser | null>(null);

  const snapRef = React.useRef<HTMLDivElement | null>(null);
  const slideRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const videoRefs = React.useRef<Record<string, HTMLVideoElement | null>>({});
  const viewedIdsRef = React.useRef<Set<string>>(new Set());
  const followerKeyRef = React.useRef<string>('guest-web');
  const lastTapRef = React.useRef<number>(0);
  const tapTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    const t = setTimeout(() => {
      followerKeyRef.current = getOrCreateFollowerKey();
      setLikedIds(readBooleanMap('kc_liked_reels'));
      setSavedIds(readBooleanMap('kc_saved_reels'));
      setFollowedAuthorIds(readBooleanMap('kc_followed_authors'));
      try {
        if (window.localStorage.getItem('kc_reels_autonext') === '1') {
          setAutoNext(true);
        }
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Load session only when modal opens (keeps homepage ultra fast)
  React.useEffect(() => {
    if (modalIdx === null || sessionUser) return;
    fetch('/api/auth/session')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data?.email) setSessionUser(j.data);
      })
      .catch(() => {});
  }, [modalIdx, sessionUser]);

  const recordInteraction = React.useCallback(
    async (reelId: string, action: 'view' | 'like' | 'unlike' | 'share') => {
      try {
        const visitorId =
          action === 'view' && followerKeyRef.current && followerKeyRef.current !== 'guest-web'
            ? followerKeyRef.current
            : undefined;
        const res = await fetch(`/api/reels/${encodeURIComponent(reelId)}/interact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(visitorId ? { action, visitorId } : { action }),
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

  const markReelViewed = React.useCallback(
    (reelId: string) => {
      if (!reelId || viewedIdsRef.current.has(reelId)) return;
      viewedIdsRef.current.add(reelId);
      void recordInteraction(reelId, 'view');
    },
    [recordInteraction]
  );

  const isModalOpen = modalIdx !== null;

  // Sync snap container when modal opens
  React.useEffect(() => {
    if (!isModalOpen || modalIdx === null) return;
    const el = slideRefs.current[modalIdx];
    const scroller = snapRef.current;
    if (el && scroller) {
      scroller.scrollTo({ top: el.offsetTop, behavior: 'instant' as ScrollBehavior });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModalOpen]);

  // Track visible slide inside fullscreen modal
  React.useEffect(() => {
    const root = snapRef.current;
    if (!isModalOpen || !root) return;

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
  }, [isModalOpen, reels]);

  // Manage playback + instant view count for active modal slide
  React.useEffect(() => {
    if (modalIdx === null) {
      Object.values(videoRefs.current).forEach((v) => v?.pause());
      return;
    }
    const activeReel = reels[modalIdx];
    if (!activeReel) return;
    const sheetsOpen = Boolean(commentSheetReel || shareSheetReel || optionsSheetReel);

    Object.entries(videoRefs.current).forEach(([id, vid]) => {
      if (!vid) return;
      if (id === activeReel.id) {
        vid.muted = isMuted;
        vid.playbackRate = playbackRate;
        if (isPaused || sheetsOpen) {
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

    if (!isPaused && !sheetsOpen) {
      markReelViewed(activeReel.id);
    }
  }, [
    modalIdx,
    reels,
    isMuted,
    isPaused,
    playbackRate,
    commentSheetReel,
    shareSheetReel,
    optionsSheetReel,
    markReelViewed,
  ]);

  const closeModal = React.useCallback(() => {
    setCommentSheetReel(null);
    setShareSheetReel(null);
    setOptionsSheetReel(null);
    setModalIdx(null);
  }, []);

  // Keyboard support in modal
  React.useEffect(() => {
    if (modalIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'ArrowDown') {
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
      if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
      heartTimerRef.current = setTimeout(() => setHeartBurst(null), 650);
    }
    if (forceLike && currentlyLiked) return;

    const next = !currentlyLiked;
    const map = { ...likedIds, [reel.id]: next };
    setLikedIds(map);
    writeBooleanMap('kc_liked_reels', map);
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
    const map = { ...savedIds, [reelId]: !savedIds[reelId] };
    setSavedIds(map);
    writeBooleanMap('kc_saved_reels', map);
  };

  const handleToggleFollow = async (authorId: string) => {
    if (!authorId) return;
    const updated = { ...followedAuthorIds, [authorId]: !followedAuthorIds[authorId] };
    setFollowedAuthorIds(updated);
    writeBooleanMap('kc_followed_authors', updated);
    try {
      const res = await fetch(`/api/authors/${encodeURIComponent(authorId)}/follow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followerKey: followerKeyRef.current || 'guest-web' }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        const synced = { ...updated, [authorId]: Boolean(json.isFollowing) };
        setFollowedAuthorIds(synced);
        writeBooleanMap('kc_followed_authors', synced);
      }
    } catch {}
  };

  const openCommentsSheet = async (reel: ReelRecord) => {
    setShareSheetReel(null);
    setOptionsSheetReel(null);
    setCommentError(null);
    setCommentSheetReel(reel);
    setComments([]);
    setCommentsLoading(true);
    try {
      const sid = getOrCreateCommentVisitorId();
      const qs = sid ? `?visitorId=${encodeURIComponent(sid)}` : '';
      const res = await fetch(`/api/reels/${encodeURIComponent(reel.id)}/comments${qs}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json?.data)) {
        setComments(json.data);
        setCommentCounts((prev) => ({
          ...prev,
          [reel.id]: Number(json.count ?? json.data.length),
        }));
      }
    } catch {
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleReactComment = async (commentId: string, reaction: CommentReactionKey) => {
    if (!commentSheetReel) return;
    const reelId = commentSheetReel.id;
    const sid = getOrCreateCommentVisitorId() || `kc_${Date.now().toString(36)}`;
    let prevSnapshot: CommentReactionsSnapshot | undefined;

    setComments((prev) =>
      prev.map((c) => {
        if (c.id !== commentId) return c;
        prevSnapshot = c.reactions;
        return {
          ...c,
          reactions: toggleReactionSnapshot(c.reactions, reaction),
        };
      })
    );

    try {
      const res = await fetch(`/api/reels/${encodeURIComponent(reelId)}/comments/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commentId, reaction, visitorId: sid }),
      });
      if (res.ok) {
        const json = (await res.json().catch(() => null)) as {
          reactions?: CommentReactionsSnapshot;
        } | null;
        if (json?.reactions) {
          setComments((prev) =>
            prev.map((c) =>
              c.id === commentId ? { ...c, reactions: json.reactions } : c
            )
          );
        }
      } else {
        setComments((prev) =>
          prev.map((c) => (c.id === commentId ? { ...c, reactions: prevSnapshot } : c))
        );
      }
    } catch {
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, reactions: prevSnapshot } : c))
      );
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentSheetReel || !commentInput.trim()) return;
    const authorName = sessionUser?.fullName || guestName.trim() || 'पाठक';
    setPostingComment(true);
    setCommentError(null);
    try {
      const res = await fetch(
        `/api/reels/${encodeURIComponent(commentSheetReel.id)}/comments`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            author_name: authorName,
            body: commentInput.trim(),
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json?.data) {
        setComments((prev) => [
          ...prev,
          {
            ...json.data,
            reactions: json.data.reactions ?? createEmptyReactionsSnapshot(),
          },
        ]);
        setCommentCounts((prev) => ({
          ...prev,
          [commentSheetReel.id]: Number(json.count ?? (prev[commentSheetReel.id] ?? 0) + 1),
        }));
        setCommentInput('');
      } else {
        setCommentError(json?.error || 'टिप्पणी पोस्ट नहीं हो सकी');
      }
    } catch {
      setCommentError('नेटवर्क त्रुटि — दोबारा प्रयास करें');
    } finally {
      setPostingComment(false);
    }
  };

  const handleCopyShareLink = async (reel: ReelRecord) => {
    const shareUrl = `${window.location.origin}/reels?reel=${encodeURIComponent(reel.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedSlug(reel.slug);
      setTimeout(() => setCopiedSlug((prev) => (prev === reel.slug ? null : prev)), 2000);
    } catch {}
  };

  const handleNativeShare = async (reel: ReelRecord) => {
    const shareUrl = `${window.location.origin}/reels?reel=${encodeURIComponent(reel.slug)}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: reel.title,
          text: `${reel.title} — Khabar Cut Reels`,
          url: shareUrl,
        });
        return;
      } catch {}
    }
    await handleCopyShareLink(reel);
  };

  const handleSurfaceTap = (reel: ReelRecord, eventTimeStamp: number) => {
    if (eventTimeStamp - lastTapRef.current < 260) {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      lastTapRef.current = 0;
      handleToggleLike(reel, true);
      return;
    }
    lastTapRef.current = eventTimeStamp;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      if (lastTapRef.current === eventTimeStamp) {
        setIsPaused((p) => !p);
      }
    }, 265);
  };

  const toggleAutoNext = () => {
    setAutoNext((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('kc_reels_autonext', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  if (reels.length === 0) return null;

  return (
    <section className="relative rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-6 shadow-sm overflow-hidden">
      {/* Clean White + Red Liquid UI Showcase Header */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-2xl bg-[#D71920] flex items-center justify-center text-white shadow-sm shrink-0">
            <ReelsMarkIcon className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#171A21] flex items-center gap-2">
              Reels
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[10px] font-black uppercase tracking-wider text-[#D71920]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D71920] animate-pulse" />
                शॉर्ट वीडियो
              </span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate">
              स्वाइप करें, लाइक और कमेंट करें
            </p>
          </div>
        </div>

        <Link
          href="/reels"
          className="px-3.5 py-2 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition flex items-center gap-1 shrink-0 shadow-xs"
        >
          <span>सभी रील्स</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Modern 9:16 Vertical Cards (Full-width balanced grid on desktop when <=4, horizontal peek scroll on mobile) */}
      <div
        className={
          reels.length <= 4
            ? 'flex md:grid md:grid-cols-4 gap-3 sm:gap-4 overflow-x-auto md:overflow-visible scrollbar-hide pb-1 -mx-4 px-4 md:mx-0 md:px-0 snap-x'
            : 'flex gap-3 sm:gap-4 overflow-x-auto scrollbar-hide pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 snap-x'
        }
      >
        {reels.slice(0, 10).map((reel, idx) => {
          const isHovered = hoveredId === reel.id;
          const isYt = Boolean(parseYouTubeId(reel.video_url));
          const dur = formatDuration(reel.duration);

          return (
            <button
              key={reel.id}
              type="button"
              onClick={() => setModalIdx(idx)}
              onMouseEnter={() => setHoveredId(reel.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`group flex flex-col shrink-0 snap-start rounded-[20px] bg-white border border-slate-200/80 overflow-hidden text-left shadow-xs hover:shadow-lg hover:border-[#D71920]/40 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer ${
                reels.length <= 4
                  ? 'w-[39vw] min-w-[138px] max-w-[176px] md:w-full md:max-w-none'
                  : 'w-[39vw] min-w-[138px] sm:w-[200px]'
              }`}
            >
              {/* Clean Uncluttered 9:16 Media Frame (No caption text colliding with thumbnail artwork) */}
              <div className="relative w-full aspect-[9/14] sm:aspect-[9/15] overflow-hidden bg-slate-950">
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
                    src={reel.thumbnail_url || DEFAULT_REEL_FALLBACK_IMG}
                    alt={reel.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                )}

                <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/35" />

                {/* Top Category & Real Duration Chips */}
                <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1">
                  <span className="px-2 py-0.5 rounded-full bg-white/95 text-[#D71920] text-[9.5px] font-black shadow-xs truncate max-w-[100px]">
                    {getReelCategoryLabel(reel.category)}
                  </span>
                  {dur ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-black/60 backdrop-blur-sm text-white text-[9.5px] font-bold tabular-nums">
                      {dur}
                    </span>
                  ) : null}
                </div>

                {/* Center Subtle Play Pill */}
                <span className="absolute inset-0 flex items-center justify-center opacity-85 group-hover:opacity-100 transition-opacity pointer-events-none">
                  <span className="w-10 h-10 rounded-full bg-black/45 group-hover:bg-[#D71920] backdrop-blur-sm border border-white/30 text-white flex items-center justify-center shadow-lg transition-colors">
                    <Play className="w-4 h-4 fill-white ml-0.5" />
                  </span>
                </span>
              </div>

              {/* Crisp Editorial White Footer — 100% readable title, creator & real stats */}
              <div className="p-2.5 sm:p-3 flex flex-col flex-1 justify-between gap-2 bg-white">
                <div className="space-y-1">
                  <h3 className="text-[12px] sm:text-[13px] font-extrabold text-[#171A21] group-hover:text-[#D71920] line-clamp-2 leading-snug transition-colors">
                    {reel.title}
                  </h3>
                  {reel.author?.display_name && (
                    <p className="text-[10.5px] font-semibold text-slate-500 flex items-center gap-1 truncate">
                      <span className="truncate">{reel.author.display_name}</span>
                      {reel.author.is_verified && (
                        <BadgeCheck className="w-3 h-3 text-sky-500 shrink-0" />
                      )}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 text-[10.5px] font-bold text-slate-600 tabular-nums">
                  <span className="flex items-center gap-1">
                    <Eye className="w-3 h-3 text-slate-400" />
                    {formatCompactCount(reel.view_count)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Heart className="w-3 h-3 text-[#D71920]" />
                    {formatCompactCount(reel.likes_count)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Full-Parity Light-Framed Fullscreen Reels Modal */}
      {modalIdx !== null && (
        <Portal lockScroll onEscape={closeModal}>
          <div className="fixed inset-0 z-[9000] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-0 sm:p-4">
            <div className="relative w-full h-full sm:w-auto sm:h-[calc(100dvh-32px)] sm:max-h-[860px] sm:aspect-[9/16] sm:rounded-[28px] overflow-hidden bg-black sm:border sm:border-white/20 shadow-2xl">
              {/* Top Floating Header inside Reel */}
              <div className="pointer-events-none absolute top-0 inset-x-0 z-30 p-3.5 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent">
                <span className="inline-flex items-center gap-1.5 text-sm font-black text-white drop-shadow">
                  <ReelsMarkIcon className="w-4 h-4 text-[#D71920]" />
                  Reels
                </span>
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <Link
                    href="/reels"
                    className="px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-[11px] font-bold text-white border border-white/15"
                  >
                    स्टूडियो ↗
                  </Link>
                  <button
                    type="button"
                    onClick={toggleAutoNext}
                    aria-label="Toggle Auto-Next"
                    className={`w-8 h-8 rounded-full backdrop-blur-md flex items-center justify-center border cursor-pointer ${
                      autoNext
                        ? 'bg-[#D71920] border-[#D71920] text-white'
                        : 'bg-black/45 border-white/15 text-white'
                    }`}
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    className="w-8 h-8 rounded-full bg-black/45 border border-white/15 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                    aria-label="Toggle Mute"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="w-8 h-8 rounded-full bg-black/45 border border-white/15 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                    aria-label="Close Reels"
                  >
                    <X className="w-4 h-4" />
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
                  const isFollowing = Boolean(followedAuthorIds[reel.author_id]);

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
                          loop={!autoNext}
                          muted={isMuted}
                          preload={Math.abs(idx - modalIdx) <= 1 ? 'auto' : 'metadata'}
                          onClick={(e) => handleSurfaceTap(reel, e.timeStamp)}
                          onPlay={() => markReelViewed(reel.id)}
                          onEnded={() => {
                            if (autoNext && idx < reels.length - 1) {
                              slideRefs.current[idx + 1]?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            }
                          }}
                          onTimeUpdate={(e) => {
                            if (!isActive) return;
                            const v = e.currentTarget;
                            if (v.duration) setProgress((v.currentTime / v.duration) * 100);
                          }}
                          className="w-full h-full object-cover cursor-pointer"
                        />
                      )}

                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/92 via-black/48 to-transparent" />

                      {isActive && isPaused && !ytId && (
                        <button
                          type="button"
                          onClick={() => setIsPaused(false)}
                          className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer"
                        >
                          <span className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md border border-white/35 flex items-center justify-center">
                            <Play className="w-8 h-8 text-white fill-white ml-1" />
                          </span>
                        </button>
                      )}

                      {heartBurst === reel.id && (
                        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                          <Heart className="w-24 h-24 text-[#D71920] fill-[#D71920] animate-ping" />
                        </div>
                      )}

                      {/* Right Action Rail */}
                      <div className="absolute right-3 bottom-5 z-20 flex flex-col items-center gap-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleLike(reel);
                          }}
                          className="flex flex-col items-center gap-1 cursor-pointer"
                        >
                          <span
                            className={`w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center border ${
                              isLiked
                                ? 'bg-[#D71920] border-[#D71920] text-white'
                                : 'bg-black/35 border-white/15 text-white'
                            }`}
                          >
                            <Heart className={`w-5 h-5 ${isLiked ? 'fill-white' : ''}`} />
                          </span>
                          <span className="text-[10.5px] font-extrabold text-white tabular-nums px-1.5 py-0.5 rounded-full bg-black/40 backdrop-blur-sm leading-none">
                            {formatCompactCount(reel.likes_count)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void openCommentsSheet(reel);
                          }}
                          className="flex flex-col items-center gap-1 text-white cursor-pointer"
                        >
                          <span className="w-10 h-10 rounded-full bg-black/45 border border-white/20 backdrop-blur-md flex items-center justify-center">
                            <MessageCircle className="w-5 h-5" />
                          </span>
                          <span className="text-[10.5px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-full bg-black/40 backdrop-blur-sm leading-none">
                            {formatCompactCount(commentCounts[reel.id] ?? 0)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCommentSheetReel(null);
                            setOptionsSheetReel(null);
                            void recordInteraction(reel.id, 'share');
                            setShareSheetReel(reel);
                          }}
                          className="flex flex-col items-center gap-1 text-white cursor-pointer"
                        >
                          <span className="w-10 h-10 rounded-full bg-black/45 border border-white/20 backdrop-blur-md flex items-center justify-center">
                            <Share2 className="w-[19px] h-[19px]" strokeWidth={2.2} />
                          </span>
                          <span className="text-[10.5px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-full bg-black/40 backdrop-blur-sm leading-none">
                            {formatCompactCount(reel.shares_count)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleSave(reel.id);
                          }}
                          aria-label="Save"
                          className="cursor-pointer"
                        >
                          <span
                            className={`w-10 h-10 rounded-full backdrop-blur-md flex items-center justify-center border ${
                              isSaved
                                ? 'bg-white text-[#D71920] border-white'
                                : 'bg-black/35 border-white/15 text-white'
                            }`}
                          >
                            <Bookmark className={`w-4.5 h-4.5 ${isSaved ? 'fill-[#D71920]' : ''}`} />
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCommentSheetReel(null);
                            setShareSheetReel(null);
                            setOptionsSheetReel(reel);
                          }}
                          aria-label="Player options"
                          className="w-9 h-9 rounded-full bg-black/35 border border-white/15 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                        >
                          <MoreHorizontal className="w-4.5 h-4.5" />
                        </button>
                      </div>

                      {/* Bottom Left Creator + Follow + Caption */}
                      <div className="absolute bottom-5 left-3.5 right-16 z-20 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {reel.author?.slug ? (
                            <Link
                              href={`/authors/${encodeURIComponent(reel.author.slug)}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                closeModal();
                              }}
                              className="flex items-center gap-2 group/modal-author"
                            >
                              <div className="w-8 h-8 rounded-full p-[1.5px] bg-[#D71920] shrink-0 overflow-hidden">
                                {reel.author.avatar_url ? (
                                  <img
                                    src={reel.author.avatar_url}
                                    alt={reel.author.display_name}
                                    className="w-full h-full rounded-full object-cover object-top bg-white"
                                  />
                                ) : (
                                  <div className="w-full h-full rounded-full bg-white text-[#D71920] flex items-center justify-center text-[10px] font-black">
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
                            <span className="text-xs font-extrabold text-white">
                              {reel.author?.display_name || 'Khabar Cut'}
                            </span>
                          )}

                          {reel.author_id && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleToggleFollow(reel.author_id);
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black cursor-pointer transition-all ${
                                isFollowing
                                  ? 'bg-white text-[#171A21]'
                                  : 'bg-[#D71920] hover:bg-[#AE1218] text-white'
                              }`}
                            >
                              {isFollowing ? (
                                <>
                                  <UserCheck className="w-3 h-3 text-[#D71920]" /> फॉलो किया
                                </>
                              ) : (
                                <>
                                  <UserPlus className="w-3 h-3" /> फॉलो
                                </>
                              )}
                            </button>
                          )}

                          {articleHref && (
                            <Link
                              href={articleHref}
                              className="px-2.5 py-1 rounded-full border border-white/45 bg-white/15 backdrop-blur-md text-white text-[10.5px] font-bold hover:bg-white hover:text-[#171A21] transition inline-flex items-center gap-0.5"
                            >
                              {reel.cta_label || 'पूरी खबर'} <ArrowUpRight className="w-3 h-3" />
                            </Link>
                          )}
                        </div>

                        <p className="text-xs font-semibold text-white line-clamp-2 leading-snug drop-shadow">
                          {reel.title}
                        </p>

                        <div className="flex items-center gap-2 text-[10.5px] text-white/90 font-semibold">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 border border-white/10">
                            <Music2 className="w-3 h-3 text-rose-300" />
                            {getReelCategoryLabel(reel.category)}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Eye className="w-3 h-3" />
                            {formatCompactCount(reel.view_count)}
                          </span>
                        </div>
                      </div>

                      {isActive && !ytId && (
                        <div className="absolute bottom-0 inset-x-0 z-30 h-[3px] bg-white/30">
                          <div
                            className="h-full bg-[#D71920] transition-all duration-100"
                            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Reusable Sheets inside Homepage Modal */}
              {commentSheetReel && (
                <ReelCommentsSheet
                  reel={commentSheetReel}
                  comments={comments}
                  count={commentCounts[commentSheetReel.id] ?? comments.length}
                  loading={commentsLoading}
                  sessionUser={sessionUser}
                  guestName={guestName}
                  onGuestNameChange={setGuestName}
                  commentInput={commentInput}
                  onCommentInputChange={setCommentInput}
                  posting={postingComment}
                  errorMsg={commentError}
                  onSubmit={handlePostComment}
                  onReactComment={handleReactComment}
                  onClose={() => setCommentSheetReel(null)}
                />
              )}

              {shareSheetReel && (
                <ReelShareSheet
                  reel={shareSheetReel}
                  copied={copiedSlug === shareSheetReel.slug}
                  onNativeShare={() => void handleNativeShare(shareSheetReel)}
                  onCopyLink={() => void handleCopyShareLink(shareSheetReel)}
                  onClose={() => setShareSheetReel(null)}
                />
              )}

              {optionsSheetReel && (
                <ReelOptionsSheet
                  reel={optionsSheetReel}
                  creatorSlug={optionsSheetReel.author?.slug}
                  creatorName={optionsSheetReel.author?.display_name || 'Khabar Cut Desk'}
                  playbackRate={playbackRate}
                  onPlaybackRateChange={(r) => {
                    const idx = PLAYBACK_SPEEDS.indexOf(r);
                    setPlaybackRate(idx >= 0 ? PLAYBACK_SPEEDS[idx] : 1);
                  }}
                  autoNext={autoNext}
                  onAutoNextToggle={toggleAutoNext}
                  copied={copiedSlug === optionsSheetReel.slug}
                  onCopyLink={() => void handleCopyShareLink(optionsSheetReel)}
                  onClose={() => setOptionsSheetReel(null)}
                />
              )}
            </div>

            {/* Desktop White + Red Prev / Next Pills */}
            <div className="hidden sm:flex flex-col items-center gap-2.5 ml-4">
              <button
                type="button"
                disabled={modalIdx <= 0}
                onClick={() =>
                  slideRefs.current[Math.max(0, modalIdx - 1)]?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  })
                }
                aria-label="Previous Reel"
                className="w-11 h-11 rounded-full bg-white hover:bg-[#D71920] hover:text-white text-[#171A21] disabled:opacity-35 border border-slate-200 shadow-lg flex items-center justify-center transition cursor-pointer"
              >
                <ChevronUp className="w-5 h-5" />
              </button>
              <span className="text-[11px] font-black text-white/90 tabular-nums">
                {modalIdx + 1}/{reels.length}
              </span>
              <button
                type="button"
                disabled={modalIdx >= reels.length - 1}
                onClick={() =>
                  slideRefs.current[Math.min(reels.length - 1, modalIdx + 1)]?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  })
                }
                aria-label="Next Reel"
                className="w-11 h-11 rounded-full bg-white hover:bg-[#D71920] hover:text-white text-[#171A21] disabled:opacity-35 border border-slate-200 shadow-lg flex items-center justify-center transition cursor-pointer"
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
