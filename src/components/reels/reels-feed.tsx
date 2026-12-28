'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Heart,
  MessageCircle,
  Bookmark,
  Volume2,
  VolumeX,
  Play,
  MoreHorizontal,
  ChevronUp,
  ChevronDown,
  ArrowLeft,
  Home,
  Search,
  Compass,
  Film,
  Zap,
  Tv,
  User,
  Music2,
  ArrowUpRight,
  X,
  SlidersHorizontal,
  UserPlus,
  UserCheck,
  Flame,
  BadgeCheck,
  SkipForward,
  Eye,
  EyeOff,
  Share2,
  FastForward,
  Shuffle,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  SmilePlus,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  LiveFloatingReactions,
  type FloatingReactionParticle,
} from '@/components/live/live-floating-reactions';
import type { ReelRecord } from '@/features/videos/types';
import type { EditorialAuthorCard } from '@/lib/db/reels';
import {
  formatCompactCount,
  formatDuration,
  formatPlaybackTime,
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
  ReelDirectAdSlide,
  ReelNetworkAdSlide,
} from '@/components/reels/reel-ad-slide';
import type { ReelAdItem, ReelAdsConfig } from '@/lib/db/reel-ads';
import { SwipeableTabBar, SwipeableTabPanels } from '@/components/ui/swipeable-tabs';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import {
  createEmptyReactionsSnapshot,
  getOrCreateCommentVisitorId,
  toggleReactionSnapshot,
  type CommentReactionKey,
  type CommentReactionsSnapshot,
} from '@/lib/comment-reactions';

interface ReelsFeedProps {
  reels: ReelRecord[];
  categories: Array<{ id: string; name: string; slug: string }>;
  staffAuthors?: EditorialAuthorCard[];
  initialCommentCounts?: Record<string, number>;
  initialSlugOrId?: string;
  initialCategory?: string;
  reelAdsConfig?: ReelAdsConfig;
}

type FeedMode = 'forYou' | 'trending' | 'following' | 'saved';
const FEED_MODE_KEYS: FeedMode[] = ['forYou', 'trending', 'following', 'saved'];

export function ReelsFeed({
  reels: initialReels,
  categories,
  staffAuthors = [],
  initialCommentCounts = {},
  initialSlugOrId,
  initialCategory,
  reelAdsConfig,
}: ReelsFeedProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resolvedSlugOrId =
    initialSlugOrId || searchParams?.get('reel') || searchParams?.get('id') || undefined;
  const resolvedCategory =
    initialCategory || searchParams?.get('category') || 'all';

  // Prefetch adjacent main mobile routes for instant edge-swipe navigation
  React.useEffect(() => {
    router.prefetch('/trending');
    router.prefetch('/web-stories');
  }, [router]);

  const [selectedCategory, setSelectedCategory] = React.useState<string>(resolvedCategory);
  const [feedMode, setFeedMode] = React.useState<FeedMode>('forYou');
  const [reels, setReels] = React.useState<ReelRecord[]>(initialReels);
  const [catMenuOpen, setCatMenuOpen] = React.useState(false);
  const [playbackRate, setPlaybackRate] = React.useState<PlaybackSpeed>(1);
  const [holdSpeedActive, setHoldSpeedActive] = React.useState(false);
  const [autoNext, setAutoNext] = React.useState(false);
  const [clearMode, setClearMode] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [reactionBarOpen, setReactionBarOpen] = React.useState(false);
  const [reactionParticles, setReactionParticles] = React.useState<FloatingReactionParticle[]>([]);
  const reactionChannelRef = React.useRef<ReturnType<ReturnType<typeof createClient>['channel']> | null>(null);
  const reactionTimersRef = React.useRef<number[]>([]);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  // Follow, Saved, Likes & Live Comments State
  const [likedIds, setLikedIds] = React.useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = React.useState<Record<string, boolean>>({});
  const [followedAuthorIds, setFollowedAuthorIds] = React.useState<Record<string, boolean>>({});
  const [commentCounts, setCommentCounts] = React.useState<Record<string, number>>(initialCommentCounts);
  const followerKeyRef = React.useRef<string>('guest-web');

  const staffById = React.useMemo(() => {
    const map = new Map<string, EditorialAuthorCard>();
    for (const a of staffAuthors) map.set(a.id, a);
    return map;
  }, [staffAuthors]);

  const savedCount = React.useMemo(
    () => reels.filter((r) => Boolean(savedIds[r.id])).length,
    [reels, savedIds]
  );

  const filteredReels = React.useMemo(() => {
    let list =
      selectedCategory === 'all'
        ? [...reels]
        : reels.filter(
            (r) => r.category?.slug?.toLowerCase() === selectedCategory.toLowerCase()
          );
    if (feedMode === 'trending') {
      list.sort(
        (a, b) =>
          b.likes_count * 3 + b.shares_count * 5 + b.view_count -
          (a.likes_count * 3 + a.shares_count * 5 + a.view_count)
      );
    } else if (feedMode === 'following') {
      list = list.filter((r) => Boolean(followedAuthorIds[r.author_id]));
    } else if (feedMode === 'saved') {
      list = list.filter((r) => Boolean(savedIds[r.id]));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((r) => {
        const creator = staffById.get(r.author_id);
        const haystack = [
          r.title,
          r.description || '',
          getReelCategoryLabel(r.category),
          creator?.display_name || r.author?.display_name || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }
    return list;
  }, [reels, selectedCategory, feedMode, followedAuthorIds, savedIds, searchQuery, staffById]);

  const initialIndex = React.useMemo(() => {
    if (!resolvedSlugOrId) return 0;
    const idx = filteredReels.findIndex(
      (r) => r.id === resolvedSlugOrId || r.slug === resolvedSlugOrId
    );
    return idx >= 0 ? idx : 0;
  }, [filteredReels, resolvedSlugOrId]);

  const [activeIndex, setActiveIndex] = React.useState<number>(initialIndex);
  const [isMuted, setIsMuted] = React.useState<boolean>(false);
  const [isPaused, setIsPaused] = React.useState<boolean>(false);
  const [heartBurst, setHeartBurst] = React.useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  const [progress, setProgress] = React.useState<number>(0);
  const [currentTimeSec, setCurrentTimeSec] = React.useState<number>(0);
  const [durationSec, setDurationSec] = React.useState<number>(0);
  const [isScrubbing, setIsScrubbing] = React.useState<boolean>(false);
  const [videoErrors, setVideoErrors] = React.useState<Record<string, boolean>>({});
  const [expandedCaptionId, setExpandedCaptionId] = React.useState<string | null>(null);
  const [shareSheetReel, setShareSheetReel] = React.useState<ReelRecord | null>(null);
  const [optionsSheetReel, setOptionsSheetReel] = React.useState<ReelRecord | null>(null);
  const [commentSheetReel, setCommentSheetReel] = React.useState<ReelRecord | null>(null);
  const [copiedSlug, setCopiedSlug] = React.useState<string | null>(null);

  // Comments Drawer State
  const [comments, setComments] = React.useState<ReelCommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = React.useState(false);
  const [commentInput, setCommentInput] = React.useState('');
  const [commentError, setCommentError] = React.useState<string | null>(null);
  const [guestName, setGuestName] = React.useState('');
  const [postingComment, setPostingComment] = React.useState(false);
  const [sessionUser, setSessionUser] = React.useState<ReelSessionUser | null>(null);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const slideRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const adSlideRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const videoRefs = React.useRef<Record<string, HTMLVideoElement | null>>({});
  const [activeAdSlot, setActiveAdSlot] = React.useState<number | null>(null);

  const activeDirectAds = React.useMemo<ReelAdItem[]>(
    () => (reelAdsConfig?.ads || []).filter((a) => a.isActive),
    [reelAdsConfig]
  );

  const getAdAfterReelIndex = React.useCallback(
    (idx: number, total: number): { kind: 'direct'; ad: ReelAdItem } | { kind: 'network' } | null => {
      if (!reelAdsConfig?.enabled || total === 0) return null;
      const freq = Math.max(2, Math.min(10, reelAdsConfig.frequency || 3));
      const isIntervalHit = (idx + 1) % freq === 0;
      const isShortListFallback = total < freq && idx === total - 1;
      if (!isIntervalHit && !isShortListFallback) return null;

      const slotOrder = Math.floor(idx / freq);
      const mode = reelAdsConfig.mode || 'both';
      if (mode === 'direct') {
        if (activeDirectAds.length === 0) return null;
        return { kind: 'direct', ad: activeDirectAds[slotOrder % activeDirectAds.length] };
      }
      if (mode === 'network') {
        return { kind: 'network' };
      }
      // both: prefer direct ads, alternate with network slot if both exist
      if (activeDirectAds.length > 0 && slotOrder % 2 === 0) {
        return { kind: 'direct', ad: activeDirectAds[(slotOrder / 2) % activeDirectAds.length] };
      }
      return { kind: 'network' };
    },
    [reelAdsConfig, activeDirectAds]
  );
  const viewedIdsRef = React.useRef<Set<string>>(new Set());
  const lastTapRef = React.useRef<number>(0);
  const tapTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdTriggeredRef = React.useRef<boolean>(false);
  const heartTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrubberRef = React.useRef<HTMLDivElement | null>(null);

  const safeIndex =
    filteredReels.length === 0 ? 0 : Math.min(activeIndex, filteredReels.length - 1);
  const activeReel = filteredReels[safeIndex] || null;
  const effectiveSpeed: PlaybackSpeed = holdSpeedActive ? 2 : playbackRate;

  // Cleanup timers on unmount
  React.useEffect(() => {
    return () => {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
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

    fetch('/api/auth/session')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data?.email) setSessionUser(j.data);
      })
      .catch(() => {});

    return () => clearTimeout(t);
  }, []);

  const toggleAutoNext = React.useCallback(() => {
    setAutoNext((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('kc_reels_autonext', next ? '1' : '0');
      } catch {}
      return next;
    });
  }, []);

  const cyclePlaybackRate = React.useCallback(() => {
    setPlaybackRate((cur) => {
      const idx = PLAYBACK_SPEEDS.indexOf(cur);
      return PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    });
  }, []);

  // Reset scroll position when switching filter/mode
  React.useEffect(() => {
    const targetIdx =
      feedMode === 'forYou' && resolvedSlugOrId
        ? Math.max(
            0,
            filteredReels.findIndex(
              (r) => r.id === resolvedSlugOrId || r.slug === resolvedSlugOrId
            )
          )
        : 0;
    const t = setTimeout(() => {
      setActiveIndex(targetIdx);
      setProgress(0);
      setCurrentTimeSec(0);
      setDurationSec(0);
      const el = slideRefs.current[targetIdx];
      const scroller = containerRef.current;
      if (el && scroller) {
        scroller.scrollTo({ top: el.offsetTop, behavior: 'instant' as ScrollBehavior });
      }
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, feedMode, resolvedSlugOrId]);

  const scrollToIndex = React.useCallback(
    (index: number) => {
      if (filteredReels.length === 0) return;
      const clamped = Math.max(0, Math.min(index, filteredReels.length - 1));
      const el = slideRefs.current[clamped];
      const scroller = containerRef.current;
      if (el && scroller) {
        scroller.scrollTo({ top: el.offsetTop, behavior: 'smooth' });
      }
      setActiveIndex(clamped);
      setIsPaused(false);
      setProgress(0);
      setCurrentTimeSec(0);
    },
    [filteredReels.length]
  );

  // Track visible slide (reels + ad slides) via IntersectionObserver
  React.useEffect(() => {
    const root = containerRef.current;
    if (!root || filteredReels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            const el = entry.target as HTMLElement;
            if (el.dataset.adSlot !== undefined) {
              const adIdx = Number(el.dataset.adSlot);
              if (!Number.isNaN(adIdx)) {
                setActiveAdSlot(adIdx);
                Object.values(videoRefs.current).forEach((v) => v?.pause());
              }
              continue;
            }
            const idx = Number(el.dataset.index);
            if (!Number.isNaN(idx)) {
              setActiveAdSlot(null);
              setActiveIndex(idx);
              setIsPaused(false);
              setProgress(0);
              setCurrentTimeSec(0);
            }
          }
        }
      },
      { root, threshold: [0.65, 0.85] }
    );

    filteredReels.forEach((_, idx) => {
      const node = slideRefs.current[idx];
      if (node) observer.observe(node);
      const adNode = adSlideRefs.current[idx];
      if (adNode) observer.observe(adNode);
    });

    return () => observer.disconnect();
  }, [filteredReels, reelAdsConfig]);

  const sendInteraction = React.useCallback(
    async (reelId: string, action: 'view' | 'like' | 'unlike' | 'share') => {
      try {
        const res = await fetch(`/api/reels/${encodeURIComponent(reelId)}/interact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            visitorId: action === 'view' ? followerKeyRef.current || undefined : undefined,
          }),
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
      void sendInteraction(reelId, 'view');
    },
    [sendInteraction]
  );

  // Sync URL query param + video playback + instant real view count
  React.useEffect(() => {
    if (!activeReel) return;

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('reel', activeReel.slug);
      window.history.replaceState({}, '', url.toString());
    }

    const sheetsOpen = Boolean(
      commentSheetReel || shareSheetReel || optionsSheetReel || activeAdSlot !== null
    );

    Object.entries(videoRefs.current).forEach(([id, vid]) => {
      if (!vid) return;
      if (id === activeReel.id) {
        vid.muted = isMuted;
        vid.playbackRate = effectiveSpeed;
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
    activeReel,
    isMuted,
    isPaused,
    effectiveSpeed,
    commentSheetReel,
    shareSheetReel,
    optionsSheetReel,
    activeAdSlot,
    markReelViewed,
  ]);

  const handleToggleLike = React.useCallback(
    (reel: ReelRecord, forceLikeOnly = false, coords?: { x: number; y: number }) => {
      const currentlyLiked = Boolean(likedIds[reel.id]);
      if (coords || !currentlyLiked) {
        setHeartBurst({
          id: reel.id,
          x: coords ? coords.x : 50,
          y: coords ? coords.y : 50,
        });
        if (heartTimerRef.current) clearTimeout(heartTimerRef.current);
        heartTimerRef.current = setTimeout(() => setHeartBurst(null), 700);
      }

      if (forceLikeOnly && currentlyLiked) return;

      const nextLiked = !currentlyLiked;
      const updatedMap = { ...likedIds, [reel.id]: nextLiked };
      setLikedIds(updatedMap);
      writeBooleanMap('kc_liked_reels', updatedMap);

      setReels((prev) =>
        prev.map((r) =>
          r.id === reel.id
            ? {
                ...r,
                likes_count: Math.max(0, r.likes_count + (nextLiked ? 1 : -1)),
              }
            : r
        )
      );

      void sendInteraction(reel.id, nextLiked ? 'like' : 'unlike');
    },
    [likedIds, sendInteraction]
  );

  const handleToggleSave = React.useCallback(
    (reelId: string) => {
      const nextSaved = !savedIds[reelId];
      const updated = { ...savedIds, [reelId]: nextSaved };
      setSavedIds(updated);
      writeBooleanMap('kc_saved_reels', updated);
    },
    [savedIds]
  );

  const handleToggleFollow = React.useCallback(
    async (authorId: string) => {
      if (!authorId) return;
      const wasFollowing = Boolean(followedAuthorIds[authorId]);
      const updated = { ...followedAuthorIds, [authorId]: !wasFollowing };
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
    },
    [followedAuthorIds]
  );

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

  const handleShareOpen = (reel: ReelRecord) => {
    setCommentSheetReel(null);
    setOptionsSheetReel(null);
    void sendInteraction(reel.id, 'share');
    setShareSheetReel(reel);
  };

  const handleOptionsOpen = (reel: ReelRecord) => {
    setCommentSheetReel(null);
    setShareSheetReel(null);
    setReactionBarOpen(false);
    setOptionsSheetReel(reel);
  };

  const spawnReelReaction = React.useCallback((emoji: string) => {
    const id = `rp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const particle: FloatingReactionParticle = {
      id,
      emoji,
      rightPct: 10 + Math.round(Math.random() * 52),
      swayA: Math.round((Math.random() - 0.5) * 26),
      swayB: Math.round((Math.random() - 0.5) * 32),
      sizePx: 26 + Math.round(Math.random() * 14),
    };
    setReactionParticles((prev) => [...prev.slice(-17), particle]);
    const t = window.setTimeout(() => {
      setReactionParticles((prev) => prev.filter((item) => item.id !== id));
    }, 2400);
    reactionTimersRef.current.push(t);
  }, []);

  const handleSendReelReaction = React.useCallback(
    (emoji: string) => {
      if (!activeReel) return;
      try {
        navigator.vibrate?.(8);
      } catch {}
      spawnReelReaction(emoji);
      if (reactionChannelRef.current) {
        void reactionChannelRef.current.send({
          type: 'broadcast',
          event: 'reaction',
          payload: { emoji },
        });
      }
    },
    [activeReel, spawnReelReaction]
  );

  // Realtime floating reaction bursts synced per active reel
  React.useEffect(() => {
    if (!activeReel?.id) return;
    const supabase = createClient();
    const channel = supabase.channel(`khabarcut-reel-${activeReel.id}`, {
      config: { broadcast: { self: false } },
    });
    channel
      .on('broadcast', { event: 'reaction' }, ({ payload }) => {
        const emoji = (payload as { emoji?: string } | null)?.emoji;
        if (emoji && ['❤️', '🔥', '👏', '😮'].includes(emoji)) {
          spawnReelReaction(emoji);
        }
      })
      .subscribe();
    reactionChannelRef.current = channel;
    const timersRef = reactionTimersRef.current;

    return () => {
      reactionChannelRef.current = null;
      timersRef.forEach((t) => window.clearTimeout(t));
      reactionTimersRef.current = [];
      void supabase.removeChannel(channel);
    };
  }, [activeReel?.id, spawnReelReaction]);

  const handleSeekDelta = React.useCallback(
    (deltaSec: number) => {
      if (!activeReel) return;
      const vid = videoRefs.current[activeReel.id];
      if (!vid || !Number.isFinite(vid.duration)) return;
      const next = Math.max(0, Math.min(vid.duration, vid.currentTime + deltaSec));
      vid.currentTime = next;
      setCurrentTimeSec(next);
      setProgress((next / vid.duration) * 100);
    },
    [activeReel]
  );

  const handleTogglePiP = React.useCallback(async () => {
    if (!activeReel || typeof document === 'undefined') return;
    const vid = videoRefs.current[activeReel.id];
    if (!vid || !('pictureInPictureEnabled' in document)) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await vid.requestPictureInPicture();
      }
    } catch {
      // Browser declined PiP
    }
  }, [activeReel]);

  const handleShuffleReel = React.useCallback(() => {
    if (filteredReels.length <= 1) return;
    let nextIdx = safeIndex;
    for (let i = 0; i < 6 && nextIdx === safeIndex; i++) {
      nextIdx = Math.floor(Math.random() * filteredReels.length);
    }
    if (nextIdx === safeIndex) nextIdx = (safeIndex + 1) % filteredReels.length;
    scrollToIndex(nextIdx);
  }, [filteredReels.length, safeIndex, scrollToIndex]);

  React.useEffect(() => {
    if (searchOpen) {
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [searchOpen]);

  // Keyboard shortcuts
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') setSearchOpen(false);
        return;
      }

      if (e.key === 'Escape') {
        setCommentSheetReel(null);
        setShareSheetReel(null);
        setOptionsSheetReel(null);
        setCatMenuOpen(false);
        setSearchOpen(false);
        setReactionBarOpen(false);
        if (clearMode) setClearMode(false);
      } else if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        scrollToIndex(safeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        scrollToIndex(safeIndex - 1);
      } else if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        setIsPaused((p) => !p);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMuted((m) => !m);
      } else if ((e.key === 'l' || e.key === 'L') && activeReel) {
        e.preventDefault();
        handleToggleLike(activeReel);
      } else if ((e.key === 's' || e.key === 'S') && activeReel) {
        e.preventDefault();
        handleToggleSave(activeReel.id);
      } else if ((e.key === 'c' || e.key === 'C') && activeReel) {
        e.preventDefault();
        void openCommentsSheet(activeReel);
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setClearMode((v) => !v);
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        void handleTogglePiP();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleShuffleReel();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSeekDelta(-5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSeekDelta(5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    safeIndex,
    activeReel,
    clearMode,
    handleToggleLike,
    handleToggleSave,
    handleTogglePiP,
    handleShuffleReel,
    handleSeekDelta,
    openCommentsSheet,
    scrollToIndex,
  ]);

  // Unified Tap (Pause/Play), Double-Tap (Heart Burst), and Press-and-Hold (2x Speed)
  const handleSurfacePointerDown = () => {
    holdTriggeredRef.current = false;
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      holdTriggeredRef.current = true;
      setHoldSpeedActive(true);
    }, 320);
  };

  const clearSurfaceHold = () => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (holdSpeedActive) setHoldSpeedActive(false);
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLElement>, reel: ReelRecord) => {
    if (holdTriggeredRef.current) {
      holdTriggeredRef.current = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const now = e.timeStamp;

    if (now - lastTapRef.current < 260) {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      lastTapRef.current = 0;
      handleToggleLike(reel, true, { x, y });
      return;
    }

    lastTapRef.current = now;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      if (lastTapRef.current === now) {
        setIsPaused((p) => !p);
      }
    }, 265);
  };

  // Smooth Pointer-Draggable Scrubber Bar
  const seekByClientX = React.useCallback((clientX: number, reelId: string) => {
    const bar = scrubberRef.current;
    const vid = videoRefs.current[reelId];
    if (!bar || !vid || !vid.duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    vid.currentTime = ratio * vid.duration;
    setCurrentTimeSec(vid.currentTime);
    setDurationSec(vid.duration);
    setProgress(ratio * 100);
  }, []);

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>, reelId: string) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsScrubbing(true);
    seekByClientX(e.clientX, reelId);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>, reelId: string) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    seekByClientX(e.clientX, reelId);
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsScrubbing(false);
  };

  const activeCreator = activeReel ? staffById.get(activeReel.author_id) : undefined;
  const activeCreatorName =
    activeCreator?.display_name || activeReel?.author?.display_name || 'Khabar Cut Desk';
  const activeCreatorSlug = activeCreator?.slug || activeReel?.author?.slug;
  const activeCreatorAvatar = activeCreator?.avatar_url || activeReel?.author?.avatar_url;
  const activeCreatorRole = activeCreator?.role_name || 'संपादकीय टीम';
  const activeCreatorVerified = Boolean(
    activeCreator?.is_verified || activeReel?.author?.is_verified
  );
  const isFollowingActive = activeReel
    ? Boolean(followedAuthorIds[activeReel.author_id])
    : false;
  const activeArticleHref = activeReel ? getReelArticleHref(activeReel.article) : null;

  return (
    <div className="h-[100dvh] w-full bg-[#F4F5F7] text-[#171A21] flex overflow-hidden select-none">
      {/* ── Desktop Left Navigation Rail (Clean White + Red Liquid UI) ── */}
      <aside className="hidden lg:flex w-[76px] xl:w-[236px] h-full border-r border-slate-200 flex-col justify-between py-5 px-3 xl:px-4 bg-white shrink-0">
        <div className="space-y-6">
          <Link href="/" className="flex items-center gap-2.5 px-1.5 group">
            <div className="w-10 h-10 rounded-full bg-white p-1 border border-red-100 ring-2 ring-[#D71920]/10 shadow-xs shrink-0 flex items-center justify-center group-hover:scale-105 transition-transform">
              <img
                src="/logo.png"
                alt="Khabar Cut"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="hidden xl:block min-w-0">
              <p className="text-[15px] font-black tracking-tight text-[#171A21] leading-none">
                Khabar Cut
              </p>
              <p className="mt-1 text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-[#D71920]">
                Reels Studio
              </p>
            </div>
          </Link>

          <nav className="space-y-1">
            {[
              { label: 'होम', href: '/', icon: Home, active: false },
              { label: 'खोजें', href: '/search', icon: Search, active: false },
              { label: 'ताज़ा खबरें', href: '/national', icon: Compass, active: false },
              { label: 'रील्स', href: '/reels', icon: Film, active: true },
              { label: 'वेब स्टोरीज़', href: '/web-stories', icon: Zap, active: false },
              { label: 'लाइव टीव्ही', href: '/live', icon: Tv, active: false },
              {
                label: sessionUser ? sessionUser.fullName.split(' ')[0] : 'लॉगिन',
                href: sessionUser ? '/profile' : '/login',
                icon: User,
                active: false,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href + item.label}
                  href={item.href}
                  className={`flex items-center justify-center xl:justify-start gap-3 px-3 py-2.5 rounded-2xl transition-all border ${
                    item.active
                      ? 'bg-red-50 border-red-200 text-[#D71920] font-black shadow-xs'
                      : 'border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-[#171A21] font-semibold'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      item.active ? 'text-[#D71920]' : 'text-slate-400'
                    }`}
                  />
                  <span className="hidden xl:block text-[13.5px] truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden xl:block rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-[11px] text-slate-600 space-y-2">
          <p className="text-[#171A21] font-extrabold text-[11.5px]">कीबोर्ड शॉर्टकट्स</p>
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-2">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-[#171A21]">↑/↓</kbd>
              स्क्रॉल
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-[#171A21]">←/→</kbd>
              ±5 सेकंड
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-[#171A21]">Space</kbd>
              प्ले/पॉज़
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-[#171A21]">L / S</kbd>
              लाइक/सेव
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-[#171A21]">C / H</kbd>
              चैट/क्लीन
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-[#171A21]">P / R</kbd>
              PiP/रैंडम
            </span>
          </div>
          <p className="pt-1 border-t border-slate-200/70 text-[10.5px] text-slate-500">
            दबाकर रखें (Hold) → <strong className="text-[#D71920]">2× स्पीड</strong>
          </p>
        </div>
      </aside>

      {/* ── Center Stage (Full-Bleed Edge-to-Edge on Mobile, Cinematic Theater on Tablet/Desktop) ── */}
      <main className="flex-1 h-full flex flex-col items-center justify-center relative bg-[#F4F5F7] overflow-hidden md:px-4 md:pt-3 md:pb-24 lg:pb-3">
        {/* Soft Ambient Light-Mode Color Wash from Active Reel Thumbnail (Desktop/Tablet) */}
        {activeReel?.thumbnail_url && (
          <img
            src={activeReel.thumbnail_url}
            alt=""
            aria-hidden="true"
            className="hidden md:block pointer-events-none absolute inset-0 w-full h-full object-cover scale-125 blur-[90px] opacity-[0.18] saturate-150 transition-all duration-700"
          />
        )}

        {/* Desktop/Tablet Floating Top Pill Bar (Keeps Video Top Edge 100% Clean) */}
        <div className="hidden md:flex relative z-30 items-center justify-between gap-2 w-full max-w-[740px] mb-2.5 px-2.5 py-1.5 rounded-full bg-white/85 backdrop-blur-xl border border-slate-200/80 shadow-sm">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setCatMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-red-50 hover:text-[#D71920] text-[11px] font-extrabold text-[#171A21] transition cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="truncate max-w-[90px]">
                {selectedCategory === 'all'
                  ? 'श्रेणी'
                  : getReelCategoryLabel({ name: selectedCategory, slug: selectedCategory })}
              </span>
            </button>
            <div className="w-px h-5 bg-slate-200 shrink-0" />
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
              {([
                { key: 'forYou', label: 'आपके लिए' },
                { key: 'trending', label: 'ट्रेंडिंग' },
                { key: 'following', label: 'फॉलो किए' },
                { key: 'saved', label: savedCount > 0 ? `सेव (${savedCount})` : 'सेव' },
              ] as Array<{ key: FeedMode; label: string }>).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFeedMode(tab.key)}
                  className={`px-3 py-1.5 rounded-full text-[11.5px] font-extrabold whitespace-nowrap transition cursor-pointer ${
                    feedMode === tab.key
                      ? 'bg-[#D71920] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#171A21]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((o) => !o)}
              aria-label="Search reels"
              title="रील्स खोजें"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer border ${
                searchOpen || searchQuery.trim()
                  ? 'bg-[#D71920] text-white border-[#D71920]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-[#D71920] hover:text-[#D71920]'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleShuffleReel}
              disabled={filteredReels.length <= 1}
              aria-label="Random reel"
              title="रैंडम रील (R)"
              className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-slate-600 border border-slate-200 hover:border-[#D71920] hover:text-[#D71920] disabled:opacity-35 transition cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setClearMode((v) => !v)}
              aria-label="Toggle clear view"
              title="क्लीन व्यू (H)"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer border ${
                clearMode
                  ? 'bg-[#D71920] text-white border-[#D71920]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-[#D71920] hover:text-[#D71920]'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
            {activeReel && !parseYouTubeId(activeReel.video_url) && (
              <button
                type="button"
                onClick={() => void handleTogglePiP()}
                aria-label="Picture in Picture"
                title="मिनी प्लेयर / PiP (P)"
                className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-slate-600 border border-slate-200 hover:border-[#D71920] hover:text-[#D71920] transition cursor-pointer"
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={toggleAutoNext}
              aria-label="Toggle Auto-Next"
              title="ऑटो-नेक्स्ट रील"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer border ${
                autoNext
                  ? 'bg-[#D71920] text-white border-[#D71920]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-[#D71920] hover:text-[#D71920]'
              }`}
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={cyclePlaybackRate}
              aria-label="Playback speed"
              className="h-8 px-2.5 rounded-full bg-white text-[11px] font-black text-[#171A21] border border-slate-200 hover:border-[#D71920] hover:text-[#D71920] transition cursor-pointer tabular-nums"
            >
              {playbackRate}×
            </button>
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#171A21] border border-slate-200 hover:border-[#D71920] hover:text-[#D71920] transition cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Desktop/Tablet Expandable Inline Search Bar */}
        {searchOpen && (
          <div className="hidden md:flex relative z-30 items-center gap-2 w-full max-w-[460px] mb-2.5 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-xl border border-red-200 shadow-sm">
            <Search className="w-4 h-4 text-[#D71920] shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="शीर्षक, विषय या क्रिएटर से रील्स खोजें..."
              className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-[#171A21] placeholder:text-slate-400 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="p-1 rounded-full text-slate-400 hover:text-[#D71920] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Stage Row: Floating 9:16 Video Frame + External Action Rail (md:+) */}
        <div className="relative z-10 flex items-end justify-center w-full md:w-auto h-full md:h-[calc(100dvh-162px)] lg:h-[calc(100dvh-78px)] md:max-h-[820px] md:gap-4">
        <div className="relative w-full md:w-auto h-full md:h-full md:aspect-[9/16] md:rounded-[30px] overflow-hidden bg-black md:border-[3px] md:border-white/95 md:shadow-[0_28px_80px_-20px_rgba(15,23,42,0.34)]">
          {/* Mobile-Only Sleek Top Overlay Bar */}
          <div
            className={`md:hidden pointer-events-none absolute top-0 inset-x-0 z-30 p-3 pt-[max(12px,env(safe-area-inset-top))] flex flex-col gap-2 bg-gradient-to-b from-black/70 via-black/28 to-transparent transition-opacity duration-200 ${
              clearMode ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-1.5 min-w-0">
                <Link
                  href="/"
                  className="w-9 h-9 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md flex items-center justify-center text-white shrink-0 border border-white/15"
                  aria-label="Back to Home"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Link>
                <span className="inline-flex items-center gap-1.5 text-sm font-black tracking-tight text-white drop-shadow shrink-0">
                  <ReelsMarkIcon className="w-4 h-4 text-[#D71920]" />
                  Reels
                </span>
                <button
                  type="button"
                  onClick={() => setCatMenuOpen((o) => !o)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/18 hover:bg-white/28 backdrop-blur-md text-[11px] font-bold text-white border border-white/20 transition cursor-pointer shrink-0"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span className="truncate max-w-[78px]">
                    {selectedCategory === 'all'
                      ? 'श्रेणी'
                      : getReelCategoryLabel({ name: selectedCategory, slug: selectedCategory })}
                  </span>
                </button>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setSearchOpen((o) => !o)}
                  aria-label="Search reels"
                  className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center border transition cursor-pointer ${
                    searchOpen || searchQuery.trim()
                      ? 'bg-[#D71920] text-white border-[#D71920]'
                      : 'bg-black/40 text-white border-white/15 hover:bg-black/60'
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>
                {playbackRate !== 1 && (
                  <button
                    type="button"
                    onClick={cyclePlaybackRate}
                    className="h-9 px-2.5 rounded-full bg-[#D71920] text-[10.5px] font-black text-white border border-white/20 cursor-pointer tabular-nums"
                  >
                    {playbackRate}×
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white border border-white/15 hover:bg-black/60 transition cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {searchOpen && (
              <div
                data-swipe-ignore="true"
                className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg"
              >
                <Search className="w-3.5 h-3.5 text-[#D71920] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="रील्स खोजें..."
                  className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-[#171A21] placeholder:text-slate-400 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (searchQuery) {
                      setSearchQuery('');
                    } else {
                      setSearchOpen(false);
                    }
                  }}
                  aria-label="Close search"
                  className="p-0.5 text-slate-500 hover:text-[#D71920] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* 4 Modern Swipeable Feed Tabs: For You · Trending · Following · Saved */}
            <div className="pointer-events-auto">
              <SwipeableTabBar<FeedMode>
                tone="overlay"
                variant="compact"
                ariaLabel="Reels feed tabs"
                activeKey={feedMode}
                onChange={setFeedMode}
                listClassName="gap-1.5"
                items={[
                  { key: 'forYou', label: 'आपके लिए' },
                  { key: 'trending', label: 'ट्रेंडिंग', icon: Flame },
                  { key: 'following', label: 'फॉलो किए' },
                  {
                    key: 'saved',
                    label: 'सेव',
                    icon: Bookmark,
                    badge: savedCount > 0 ? savedCount : null,
                  },
                ]}
              />
            </div>
          </div>

          {/* Hold-to-2x Speed Indicator */}
          {holdSpeedActive && (
            <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 text-[#D71920] text-xs font-black shadow-lg border border-red-200">
              <FastForward className="w-3.5 h-3.5 fill-[#D71920]" />
              2× स्पीड
            </div>
          )}

          {/* Clean White + Red Category Filter Popover */}
          {catMenuOpen && (
            <div
              data-swipe-ignore="true"
              className="absolute top-24 md:top-3 left-3 right-3 z-40 rounded-2xl bg-white/98 backdrop-blur-xl border border-slate-200 p-3.5 shadow-2xl text-[#171A21]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-black text-[#171A21]">श्रेणी चुनें</span>
                <button
                  type="button"
                  onClick={() => setCatMenuOpen(false)}
                  aria-label="Close category menu"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 hover:bg-red-50 hover:text-[#D71920] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setCatMenuOpen(false);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                    selectedCategory === 'all'
                      ? 'bg-[#D71920] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-red-50 hover:text-[#D71920]'
                  }`}
                >
                  सभी रील्स
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat.slug);
                      setCatMenuOpen(false);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                      selectedCategory.toLowerCase() === cat.slug.toLowerCase()
                        ? 'bg-[#D71920] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-red-50 hover:text-[#D71920]'
                    }`}
                  >
                    {getReelCategoryLabel(cat)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Instagram-style horizontal finger-swipe between For You / Trending / Following / Saved + edge passthrough to /trending & /web-stories */}
          <SwipeableTabPanels<FeedMode>
            keys={FEED_MODE_KEYS}
            activeKey={feedMode}
            onChange={setFeedMode}
            onSwipePastStart={() => router.push('/trending')}
            onSwipePastEnd={() => router.push('/web-stories')}
            edgeStartLabel="ट्रेंडिंग"
            edgeEndLabel="स्टोरीज़"
            disabled={Boolean(
              commentSheetReel || shareSheetReel || optionsSheetReel || catMenuOpen || isScrubbing
            )}
            className="w-full h-full"
          >
          {/* Empty state for filtered category / following / saved feed */}
          {filteredReels.length === 0 ? (
            <div className="w-full h-full bg-white text-[#171A21] flex flex-col items-center justify-center p-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center mb-3">
                {feedMode === 'saved' ? (
                  <Bookmark className="w-6 h-6 text-[#D71920]" />
                ) : (
                  <Film className="w-6 h-6 text-[#D71920]" />
                )}
              </div>
              <p className="text-sm font-black text-[#171A21] mb-1">
                {searchQuery.trim()
                  ? `"${searchQuery.trim()}" के लिए कोई रील नहीं मिली`
                  : feedMode === 'following'
                  ? 'अभी किसी क्रिएटर को फॉलो नहीं किया है'
                  : feedMode === 'saved'
                  ? 'अभी कोई रील सेव नहीं की गई है'
                  : 'इस श्रेणी में कोई रील नहीं है'}
              </p>
              <p className="text-xs text-slate-500 max-w-[240px] mb-4">
                {searchQuery.trim()
                  ? 'कोई अन्य शब्द आज़माएं या फ़िल्टर हटाकर सभी रील्स देखें।'
                  : feedMode === 'saved'
                  ? 'बुकमार्क आइकन पर टैप करके अपनी पसंदीदा न्यूज़ रील्स यहाँ सेव करें।'
                  : 'सभी ताज़ा रील्स देखने के लिए नीचे बटन दबाएं।'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setFeedMode('forYou');
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                className="px-5 py-2 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer shadow-xs transition-colors"
              >
                सभी रील्स देखें
              </button>
            </div>
          ) : (
            <div
              ref={containerRef}
              className="w-full h-full overflow-y-auto snap-y snap-mandatory scrollbar-hide"
            >
              {filteredReels.map((reel, idx) => {
                const isActive = idx === safeIndex;
                const ytId = parseYouTubeId(reel.video_url);
                const hasError = Boolean(videoErrors[reel.id]);
                const articleHref = getReelArticleHref(reel.article);
                const isLiked = Boolean(likedIds[reel.id]);
                const isSaved = Boolean(savedIds[reel.id]);
                const isExpanded = expandedCaptionId === reel.id;
                const creator = staffById.get(reel.author_id);
                const creatorName =
                  creator?.display_name || reel.author?.display_name || 'Khabar Cut Desk';
                const creatorSlug = creator?.slug || reel.author?.slug;
                const creatorAvatar = creator?.avatar_url || reel.author?.avatar_url;
                const creatorRole = creator?.role_name || 'संपादकीय टीम';
                const isCreatorVerified = Boolean(
                  creator?.is_verified || reel.author?.is_verified
                );
                const isFollowingCreator = Boolean(followedAuthorIds[reel.author_id]);

                const adAfter = getAdAfterReelIndex(idx, filteredReels.length);

                return (
                  <React.Fragment key={reel.id}>
                  <div
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                    data-index={idx}
                    className="w-full h-full snap-start snap-always relative bg-black overflow-hidden"
                  >
                    {/* Pure Full-Bleed Media */}
                    {ytId ? (
                      isActive ? (
                        <iframe
                          src={`https://www.youtube.com/embed/${ytId}?autoplay=1&mute=${
                            isMuted ? 1 : 0
                          }&loop=1&playlist=${ytId}&playsinline=1&controls=0&rel=0&modestbranding=1`}
                          title={reel.title}
                          className="w-full h-full border-0"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <img
                          src={
                            reel.thumbnail_url ||
                            `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`
                          }
                          alt={reel.title}
                          className="w-full h-full object-cover"
                        />
                      )
                    ) : !hasError ? (
                      <video
                        ref={(el) => {
                          videoRefs.current[reel.id] = el;
                        }}
                        src={reel.video_url}
                        poster={reel.thumbnail_url || undefined}
                        className="w-full h-full object-cover cursor-pointer"
                        playsInline
                        loop={!autoNext}
                        muted={isMuted}
                        preload={Math.abs(idx - safeIndex) <= 1 ? 'auto' : 'metadata'}
                        onPointerDown={handleSurfacePointerDown}
                        onPointerUp={clearSurfaceHold}
                        onPointerLeave={clearSurfaceHold}
                        onPointerCancel={clearSurfaceHold}
                        onClick={(e) => handleSurfaceClick(e, reel)}
                        onPlay={() => markReelViewed(reel.id)}
                        onEnded={() => {
                          if (autoNext && idx < filteredReels.length - 1) {
                            scrollToIndex(idx + 1);
                          }
                        }}
                        onLoadedMetadata={(e) => {
                          if (isActive && Number.isFinite(e.currentTarget.duration)) {
                            setDurationSec(e.currentTarget.duration);
                          }
                        }}
                        onTimeUpdate={(e) => {
                          if (!isActive || isScrubbing) return;
                          const v = e.currentTarget;
                          if (v.duration && Number.isFinite(v.duration)) {
                            setCurrentTimeSec(v.currentTime);
                            setDurationSec(v.duration);
                            setProgress((v.currentTime / v.duration) * 100);
                          }
                        }}
                        onError={() =>
                          setVideoErrors((prev) => ({ ...prev, [reel.id]: true }))
                        }
                      />
                    ) : (
                      <img
                        src={reel.thumbnail_url || DEFAULT_REEL_FALLBACK_IMG}
                        alt={reel.title}
                        onClick={(e) => handleSurfaceClick(e, reel)}
                        className="w-full h-full object-cover cursor-pointer"
                      />
                    )}

                    {/* Smooth Cinematic Bottom Scrim */}
                    <div
                      className={`pointer-events-none absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-black/92 via-black/48 to-transparent transition-opacity duration-200 ${
                        clearMode ? 'opacity-0' : 'opacity-100'
                      }`}
                    />

                    {/* Real-Time Floating Emoji Reaction Stream */}
                    {isActive && <LiveFloatingReactions particles={reactionParticles} />}

                    {/* Clear View Restore Pill */}
                    {isActive && clearMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setClearMode(false);
                        }}
                        className="absolute bottom-[calc(5.6rem+env(safe-area-inset-bottom))] md:bottom-5 left-4 z-30 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 text-[#171A21] border border-slate-200 text-xs font-extrabold shadow-lg cursor-pointer hover:text-[#D71920]"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#D71920]" />
                        UI दिखाएं
                      </button>
                    )}

                    {/* Center Pause Circle + Quick ±5s Seek Chips + Remaining Time */}
                    {isActive && isPaused && !ytId && (
                      <div
                        className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 cursor-pointer"
                        onClick={() => setIsPaused(false)}
                      >
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSeekDelta(-5);
                            }}
                            aria-label="5 सेकंड पीछे"
                            className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/25 text-white flex flex-col items-center justify-center hover:bg-[#D71920] transition cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span className="text-[8.5px] font-black leading-none mt-0.5">-5</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsPaused(false);
                            }}
                            aria-label="Play Reel"
                            className="w-16 h-16 rounded-full bg-white/25 backdrop-blur-md border border-white/40 flex items-center justify-center shadow-2xl cursor-pointer hover:scale-105 transition"
                          >
                            <Play className="w-8 h-8 text-white fill-white ml-1" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSeekDelta(5);
                            }}
                            aria-label="5 सेकंड आगे"
                            className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/25 text-white flex flex-col items-center justify-center hover:bg-[#D71920] transition cursor-pointer"
                          >
                            <RotateCw className="w-4 h-4" />
                            <span className="text-[8.5px] font-black leading-none mt-0.5">+5</span>
                          </button>
                        </div>

                        {durationSec > 0 && (
                          <span className="px-3 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-white text-[11px] font-extrabold tabular-nums">
                            {formatPlaybackTime(currentTimeSec)} / {formatPlaybackTime(durationSec)} · -{formatPlaybackTime(Math.max(0, durationSec - currentTimeSec))}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Double-Tap Heart Pop */}
                    {heartBurst && heartBurst.id === reel.id && (
                      <div
                        className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
                        style={{ left: `${heartBurst.x}%`, top: `${heartBurst.y}%` }}
                      >
                        <Heart className="w-24 h-24 text-[#D71920] fill-[#D71920] animate-ping drop-shadow-[0_4px_28px_rgba(215,25,32,0.85)]" />
                      </div>
                    )}

                    {/* Mobile-Only In-Video Right Action Rail (Lifted cleanly above floating dock, frosted count pills) */}
                    <div
                      className={`md:hidden absolute right-2.5 bottom-[calc(5.85rem+env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-3.5 transition-opacity duration-200 ${
                        clearMode ? 'opacity-0 pointer-events-none' : 'opacity-100'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleLike(reel);
                        }}
                        className="flex flex-col items-center gap-1 cursor-pointer group"
                        aria-label="Like Reel"
                      >
                        <span
                          className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-transform active:scale-125 border ${
                            isLiked
                              ? 'bg-[#D71920] border-[#D71920] text-white shadow-lg'
                              : 'bg-black/45 border-white/20 text-white'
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
                        className="flex flex-col items-center gap-1 cursor-pointer"
                        aria-label="Comments"
                      >
                        <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transition-transform active:scale-110">
                          <MessageCircle className="w-5 h-5" />
                        </span>
                        <span className="text-[10.5px] font-extrabold text-white tabular-nums px-1.5 py-0.5 rounded-full bg-black/40 backdrop-blur-sm leading-none">
                          {formatCompactCount(commentCounts[reel.id] ?? 0)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleShareOpen(reel);
                        }}
                        className="flex flex-col items-center gap-1 cursor-pointer"
                        aria-label="Share Reel"
                      >
                        <span className="w-11 h-11 rounded-full bg-black/45 backdrop-blur-md border border-white/20 flex items-center justify-center text-white transition-transform active:scale-110">
                          <Share2 className="w-[19px] h-[19px]" strokeWidth={2.2} />
                        </span>
                        <span className="text-[10.5px] font-extrabold text-white tabular-nums px-1.5 py-0.5 rounded-full bg-black/40 backdrop-blur-sm leading-none">
                          {formatCompactCount(reel.shares_count)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSave(reel.id);
                        }}
                        className="cursor-pointer"
                        aria-label={isSaved ? 'Remove from saved' : 'Save Reel'}
                      >
                        <span
                          className={`w-11 h-11 rounded-full backdrop-blur-md flex items-center justify-center transition-transform active:scale-110 border ${
                            isSaved
                              ? 'bg-white text-[#D71920] border-white shadow-lg'
                              : 'bg-black/45 border-white/20 text-white'
                          }`}
                        >
                          <Bookmark className={`w-4.5 h-4.5 ${isSaved ? 'fill-[#D71920]' : ''}`} />
                        </span>
                      </button>

                      <div className="relative flex items-center">
                        {isActive && reactionBarOpen && (
                          <div
                            data-swipe-ignore="true"
                            className="absolute right-12 z-40 flex items-center gap-1 px-2 py-1.5 rounded-full bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl"
                          >
                            {['❤️', '🔥', '👏', '😮'].map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSendReelReaction(emoji);
                                }}
                                aria-label={`${emoji} रिएक्शन`}
                                className="w-8 h-8 rounded-full hover:bg-red-50 text-lg flex items-center justify-center active:scale-125 transition-transform cursor-pointer"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReactionBarOpen((o) => !o);
                          }}
                          className={`w-10 h-10 rounded-full backdrop-blur-md border flex items-center justify-center cursor-pointer transition-colors ${
                            reactionBarOpen
                              ? 'bg-[#D71920] border-[#D71920] text-white'
                              : 'bg-black/45 border-white/20 text-white'
                          }`}
                          aria-label="Live reaction"
                        >
                          <SmilePlus className="w-4.5 h-4.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOptionsOpen(reel);
                        }}
                        className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/20 flex items-center justify-center text-white cursor-pointer"
                        aria-label="Player options"
                      >
                        <MoreHorizontal className="w-4.5 h-4.5" />
                      </button>
                    </div>

                    {/* Clean 3-Row Bottom-Left Creator + Caption + Story Pill */}
                    <div
                      className={`absolute bottom-[calc(5.9rem+env(safe-area-inset-bottom))] md:bottom-5 left-3.5 right-16 md:right-4 z-20 space-y-2 transition-opacity duration-200 ${
                        clearMode ? 'opacity-0 pointer-events-none' : 'opacity-100'
                      }`}
                    >
                      {/* Row 1: Creator + Verified + Follow */}
                      <div className="flex items-center gap-2 min-w-0">
                        {creatorSlug ? (
                          <Link
                            href={`/authors/${encodeURIComponent(creatorSlug)}`}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-2 group/author min-w-0"
                          >
                            <div className="w-8 h-8 rounded-full p-[1.5px] bg-[#D71920] shrink-0 shadow-sm">
                              {creatorAvatar ? (
                                <img
                                  src={creatorAvatar}
                                  alt={creatorName}
                                  className="w-full h-full rounded-full object-cover object-top bg-white"
                                />
                              ) : (
                                <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[10px] font-black text-[#D71920]">
                                  {creatorName.charAt(0).toUpperCase()}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-extrabold text-white drop-shadow flex items-center gap-1 group-hover/author:underline truncate">
                                {creatorName}
                                {isCreatorVerified && (
                                  <BadgeCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                )}
                              </span>
                              <span className="block text-[9.5px] font-bold text-rose-100 leading-none">
                                {creatorRole}
                              </span>
                            </div>
                          </Link>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-[#D71920] flex items-center justify-center text-[10px] font-black text-white shrink-0">
                              KC
                            </div>
                            <span className="text-xs font-extrabold text-white drop-shadow truncate">
                              {creatorName}
                            </span>
                          </div>
                        )}

                        {reel.author_id && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleFollow(reel.author_id);
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black transition-all cursor-pointer active:scale-95 shrink-0 ${
                              isFollowingCreator
                                ? 'bg-white text-[#171A21] shadow-sm'
                                : 'bg-[#D71920] hover:bg-[#AE1218] text-white shadow-sm'
                            }`}
                          >
                            {isFollowingCreator ? (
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
                      </div>

                      {/* Row 2: Caption */}
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedCaptionId(isExpanded ? null : reel.id);
                        }}
                        className="cursor-pointer"
                      >
                        <p
                          className={`text-[13px] text-white font-semibold leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                            isExpanded ? '' : 'line-clamp-2'
                          }`}
                        >
                          {reel.title}{' '}
                          {isExpanded && reel.description ? (
                            <span className="font-normal text-white/90">
                              — {reel.description}
                            </span>
                          ) : null}
                        </p>
                      </div>

                      {/* Row 3: Story CTA + Category Chip + Real Views */}
                      <div className="flex items-center gap-2 text-[11px] text-white/95 font-semibold flex-wrap">
                        {articleHref && (
                          <Link
                            href={articleHref}
                            onClick={(e) => e.stopPropagation()}
                            className="px-2.5 py-1 rounded-full bg-white/95 text-[#171A21] text-[10.5px] font-black hover:bg-[#D71920] hover:text-white transition-colors inline-flex items-center gap-0.5 shadow-sm"
                          >
                            <span>{reel.cta_label || 'पूरी खबर पढ़ें'}</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        )}
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/45 backdrop-blur-sm border border-white/15 max-w-[180px] truncate">
                          <Music2 className="w-3 h-3 shrink-0 text-rose-300" />
                          <span className="truncate">
                            {getReelCategoryLabel(reel.category)}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold tabular-nums px-2 py-0.5 rounded-full bg-black/40 backdrop-blur-sm md:hidden">
                          <Eye className="w-3 h-3" />
                          {formatCompactCount(reel.view_count)}
                        </span>
                      </div>
                    </div>

                    {/* Live Scrubbing Time Pill */}
                    {isActive && isScrubbing && durationSec > 0 && (
                      <div className="pointer-events-none absolute bottom-[calc(6.2rem+env(safe-area-inset-bottom))] md:bottom-8 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-white text-[#171A21] text-[11px] font-black tabular-nums shadow-lg">
                        {formatPlaybackTime(currentTimeSec)} / {formatPlaybackTime(durationSec)}
                      </div>
                    )}

                    {/* Pointer-Draggable Razor Progress Scrubber (Cleanly above floating dock on mobile, flush inside rounded frame on desktop) */}
                    {isActive && !ytId && (
                      <div
                        ref={scrubberRef}
                        data-swipe-ignore="true"
                        onPointerDown={(e) => handleScrubPointerDown(e, reel.id)}
                        onPointerMove={(e) => handleScrubPointerMove(e, reel.id)}
                        onPointerUp={handleScrubPointerUp}
                        onPointerCancel={handleScrubPointerUp}
                        className="absolute bottom-[calc(5.15rem+env(safe-area-inset-bottom))] md:bottom-0 inset-x-0 z-30 h-4 flex items-end cursor-pointer touch-none group"
                      >
                        <div className="w-full h-[3px] group-hover:h-[5px] bg-white/30 transition-all relative">
                          <div
                            className="h-full bg-[#D71920] transition-[width] duration-75 relative"
                            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                          >
                            <span className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white shadow opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  {adAfter && (
                    <div
                      ref={(el) => {
                        adSlideRefs.current[idx] = el;
                      }}
                      data-ad-slot={idx}
                      className="w-full h-full snap-start snap-always relative"
                    >
                      {adAfter.kind === 'direct' ? (
                        <ReelDirectAdSlide
                          ad={adAfter.ad}
                          isActive={activeAdSlot === idx}
                          isMuted={isMuted}
                          onSkip={() => {
                            setActiveAdSlot(null);
                            if (idx < filteredReels.length - 1) {
                              scrollToIndex(idx + 1);
                            } else {
                              scrollToIndex(0);
                            }
                          }}
                        />
                      ) : (
                        <ReelNetworkAdSlide
                          adsenseSlot={reelAdsConfig?.adsenseSlot}
                          onSkip={() => {
                            setActiveAdSlot(null);
                            if (idx < filteredReels.length - 1) {
                              scrollToIndex(idx + 1);
                            } else {
                              scrollToIndex(0);
                            }
                          }}
                        />
                      )}
                    </div>
                  )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
          </SwipeableTabPanels>

          {/* Reusable White + Red Sheets */}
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
              creatorSlug={
                staffById.get(optionsSheetReel.author_id)?.slug ||
                optionsSheetReel.author?.slug
              }
              creatorName={
                staffById.get(optionsSheetReel.author_id)?.display_name ||
                optionsSheetReel.author?.display_name ||
                'Khabar Cut Desk'
              }
              playbackRate={playbackRate}
              onPlaybackRateChange={setPlaybackRate}
              autoNext={autoNext}
              onAutoNextToggle={toggleAutoNext}
              clearMode={clearMode}
              onClearModeToggle={() => setClearMode((v) => !v)}
              canPiP={!parseYouTubeId(optionsSheetReel.video_url)}
              onPiPToggle={() => void handleTogglePiP()}
              onSeekDelta={
                !parseYouTubeId(optionsSheetReel.video_url) ? handleSeekDelta : undefined
              }
              copied={copiedSlug === optionsSheetReel.slug}
              onCopyLink={() => void handleCopyShareLink(optionsSheetReel)}
              onClose={() => setOptionsSheetReel(null)}
            />
          )}
        </div>

        {/* Desktop/Tablet External Action Rail + Prev/Next Controls (Outside Video — Ultra Clean Contrast!) */}
        {activeReel && (
          <div className="hidden md:flex flex-col items-center justify-end gap-3 pb-1 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleLike(activeReel)}
              className="flex flex-col items-center gap-1 cursor-pointer group"
              aria-label="Like Reel"
            >
              <span
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all active:scale-125 border shadow-sm ${
                  likedIds[activeReel.id]
                    ? 'bg-[#D71920] border-[#D71920] text-white'
                    : 'bg-white/95 backdrop-blur-md border-slate-200 text-[#171A21] group-hover:border-[#D71920] group-hover:text-[#D71920]'
                }`}
              >
                <Heart className={`w-5 h-5 ${likedIds[activeReel.id] ? 'fill-white' : ''}`} />
              </span>
              <span className="text-[11px] font-extrabold text-[#171A21] tabular-nums">
                {formatCompactCount(activeReel.likes_count)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void openCommentsSheet(activeReel)}
              className="flex flex-col items-center gap-1 cursor-pointer group"
              aria-label="Comments"
            >
              <span className="w-11 h-11 rounded-full bg-white/95 backdrop-blur-md border border-slate-200 flex items-center justify-center text-[#171A21] group-hover:border-[#D71920] group-hover:text-[#D71920] shadow-sm transition-all">
                <MessageCircle className="w-5 h-5" />
              </span>
              <span className="text-[11px] font-extrabold text-[#171A21] tabular-nums">
                {formatCompactCount(commentCounts[activeReel.id] ?? 0)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleShareOpen(activeReel)}
              className="flex flex-col items-center gap-1 cursor-pointer group"
              aria-label="Share Reel"
            >
              <span className="w-11 h-11 rounded-full bg-white/95 backdrop-blur-md border border-slate-200 flex items-center justify-center text-[#171A21] group-hover:border-[#D71920] group-hover:text-[#D71920] shadow-sm transition-all">
                <Share2 className="w-[19px] h-[19px]" strokeWidth={2.2} />
              </span>
              <span className="text-[11px] font-extrabold text-[#171A21] tabular-nums">
                {formatCompactCount(activeReel.shares_count)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleSave(activeReel.id)}
              className="flex flex-col items-center gap-1 cursor-pointer group"
              aria-label={savedIds[activeReel.id] ? 'Remove from saved' : 'Save Reel'}
            >
              <span
                className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-sm transition-all ${
                  savedIds[activeReel.id]
                    ? 'bg-[#D71920]/10 border-[#D71920] text-[#D71920]'
                    : 'bg-white/95 backdrop-blur-md border-slate-200 text-[#171A21] group-hover:border-[#D71920] group-hover:text-[#D71920]'
                }`}
              >
                <Bookmark className={`w-4.5 h-4.5 ${savedIds[activeReel.id] ? 'fill-[#D71920]' : ''}`} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleOptionsOpen(activeReel)}
              className="w-10 h-10 rounded-full bg-white/95 backdrop-blur-md border border-slate-200 hover:border-[#D71920] hover:text-[#D71920] flex items-center justify-center text-[#171A21] shadow-sm cursor-pointer transition-all"
              aria-label="Player options"
            >
              <MoreHorizontal className="w-4.5 h-4.5" />
            </button>

            {filteredReels.length > 1 && (
              <div className="flex flex-col items-center gap-1.5 pt-3 mt-1 border-t border-slate-300/60">
                <button
                  type="button"
                  onClick={() => scrollToIndex(safeIndex - 1)}
                  disabled={safeIndex <= 0}
                  aria-label="Previous Reel"
                  className="w-9 h-9 rounded-full bg-white hover:bg-[#D71920] hover:text-white text-[#171A21] disabled:opacity-35 border border-slate-200 shadow-sm flex items-center justify-center transition cursor-pointer"
                >
                  <ChevronUp className="w-4.5 h-4.5" />
                </button>
                <span className="text-[10px] font-black text-slate-600 tabular-nums">
                  {safeIndex + 1}/{filteredReels.length}
                </span>
                <button
                  type="button"
                  onClick={() => scrollToIndex(safeIndex + 1)}
                  disabled={safeIndex >= filteredReels.length - 1}
                  aria-label="Next Reel"
                  className="w-9 h-9 rounded-full bg-white hover:bg-[#D71920] hover:text-white text-[#171A21] disabled:opacity-35 border border-slate-200 shadow-sm flex items-center justify-center transition cursor-pointer"
                >
                  <ChevronDown className="w-4.5 h-4.5" />
                </button>
              </div>
            )}
          </div>
        )}
        </div>

        {/* Unified Swipeable Mobile Bottom Navigation Bar */}
        <MobileBottomNav />
      </main>

      {/* ── Desktop Right Companion Panel (Insights + Creator + Story + Up-Next Queue) ── */}
      {activeReel && (
        <aside className="hidden xl:flex w-[320px] h-full bg-white border-l border-slate-200 flex-col overflow-hidden shrink-0">
          <div className="p-4 border-b border-slate-200 space-y-3.5 shrink-0">
            {/* Creator Mini-Card */}
            <div className="flex items-center justify-between gap-2.5">
              {activeCreatorSlug ? (
                <Link
                  href={`/authors/${encodeURIComponent(activeCreatorSlug)}`}
                  className="flex items-center gap-2.5 min-w-0 group"
                >
                  <div className="w-10 h-10 rounded-full p-[1.5px] bg-[#D71920] shrink-0 overflow-hidden">
                    {activeCreatorAvatar ? (
                      <img
                        src={activeCreatorAvatar}
                        alt={activeCreatorName}
                        className="w-full h-full rounded-full object-cover object-top bg-white"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-xs font-black text-[#D71920]">
                        {activeCreatorName.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-black text-[#171A21] group-hover:text-[#D71920] flex items-center gap-1 truncate">
                      {activeCreatorName}
                      {activeCreatorVerified && (
                        <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      )}
                    </p>
                    <p className="text-[10.5px] font-semibold text-slate-500 truncate">
                      {activeCreatorRole}
                    </p>
                  </div>
                </Link>
              ) : (
                <p className="text-xs font-black text-[#171A21] truncate">{activeCreatorName}</p>
              )}

              {activeReel.author_id && (
                <button
                  type="button"
                  onClick={() => void handleToggleFollow(activeReel.author_id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer shrink-0 ${
                    isFollowingActive
                      ? 'bg-slate-100 text-[#171A21] border border-slate-200 hover:bg-red-50 hover:text-[#D71920]'
                      : 'bg-[#D71920] hover:bg-[#AE1218] text-white shadow-xs'
                  }`}
                >
                  {isFollowingActive ? 'फॉलो किया' : 'फॉलो'}
                </button>
              )}
            </div>

            {/* Real 4-Stat Live Metrics Grid */}
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'Views', value: activeReel.view_count, icon: Eye },
                { label: 'Likes', value: activeReel.likes_count, icon: Heart },
                {
                  label: 'Comments',
                  value: commentCounts[activeReel.id] ?? 0,
                  icon: MessageCircle,
                },
                { label: 'Shares', value: activeReel.shares_count, icon: Share2 },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-xl bg-slate-50 border border-slate-200/80 py-2 px-1 text-center"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#D71920] mx-auto mb-0.5" />
                    <p className="text-xs font-black text-[#171A21] tabular-nums leading-tight">
                      {formatCompactCount(stat.value)}
                    </p>
                    <p className="text-[9.5px] font-semibold text-slate-500">{stat.label}</p>
                  </div>
                );
              })}
            </div>

            {/* Real Engagement Rate + Live Emoji Burst Strip */}
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F7F8FA] border border-slate-200/80 px-2.5 py-1.5">
              <div className="flex items-center gap-0.5">
                {['❤️', '🔥', '👏', '😮'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleSendReelReaction(emoji)}
                    aria-label={`${emoji} लाइव रिएक्शन भेजें`}
                    className="w-7 h-7 rounded-full hover:bg-red-50 text-sm flex items-center justify-center transition-transform active:scale-125 cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              {activeReel.view_count > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-black text-[#D71920] tabular-nums shrink-0">
                  {Math.min(
                    100,
                    Math.round(
                      ((activeReel.likes_count +
                        activeReel.shares_count +
                        (commentCounts[activeReel.id] ?? 0)) /
                        activeReel.view_count) *
                        100
                    )
                  )}
                  % एंगेजमेंट
                </span>
              )}
            </div>

            {/* Linked Full News Story Card */}
            {activeArticleHref && activeReel.article?.title && (
              <Link
                href={activeArticleHref}
                className="flex items-start justify-between gap-2.5 p-3 rounded-2xl bg-red-50/70 hover:bg-red-50 border border-red-200/80 transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-[9.5px] font-black uppercase tracking-wider text-[#D71920]">
                    पूरी खबर पढ़ें
                  </span>
                  <p className="text-xs font-bold text-[#171A21] line-clamp-2 mt-0.5 leading-snug">
                    {activeReel.article.title}
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#D71920] shrink-0 mt-0.5" />
              </Link>
            )}
          </div>

          {/* Up Next Queue */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-1.5 px-1 mb-1">
              <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                आगे देखें ({filteredReels.length})
              </p>
              <div className="flex items-center gap-1">
                {filteredReels.length > 1 && (
                  <button
                    type="button"
                    onClick={handleShuffleReel}
                    title="रैंडम रील (R)"
                    className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-white border-slate-200 text-slate-600 hover:border-[#D71920] hover:text-[#D71920] cursor-pointer transition-colors"
                  >
                    <Shuffle className="w-2.5 h-2.5" />
                    रैंडम
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleAutoNext}
                  className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full border cursor-pointer transition-colors ${
                    autoNext
                      ? 'bg-red-50 border-red-200 text-[#D71920]'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <SkipForward className="w-3 h-3" />
                  Auto-Next {autoNext ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {filteredReels.map((item, idx) => {
              const isCurrent = idx === safeIndex;
              const dur = formatDuration(item.duration);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToIndex(idx)}
                  className={`w-full flex items-center gap-2.5 p-2 rounded-2xl text-left border transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-red-50/80 border-red-200 shadow-xs'
                      : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <div className="relative w-12 h-16 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                    <img
                      src={item.thumbnail_url || DEFAULT_REEL_FALLBACK_IMG}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    {isCurrent && (
                      <span className="absolute inset-0 bg-[#D71920]/40 flex items-center justify-center">
                        <Play className="w-4 h-4 text-white fill-white" />
                      </span>
                    )}
                    {dur && (
                      <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/70 text-white text-[8.5px] font-bold tabular-nums">
                        {dur}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="text-[9.5px] font-black uppercase text-[#D71920]">
                      {getReelCategoryLabel(item.category)}
                    </span>
                    <p
                      className={`text-xs font-bold line-clamp-2 leading-snug ${
                        isCurrent ? 'text-[#D71920]' : 'text-[#171A21]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500 tabular-nums flex items-center gap-2">
                      <span>{formatCompactCount(item.view_count)} views</span>
                      <span>· {formatCompactCount(item.likes_count)} likes</span>
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}
    </div>
  );
}
