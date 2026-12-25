'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Heart,
  MessageCircle,
  Send,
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
  User,
  Music2,
  ArrowUpRight,
  Copy,
  Check,
  X,
  Loader2,
  SlidersHorizontal,
  Users,
  UserPlus,
  UserCheck,
  Flame,
  BadgeCheck,
  Share2,
} from 'lucide-react';
import type { ReelRecord } from '@/features/videos/types';
import type { EditorialAuthorCard } from '@/lib/db/reels';
import {
  formatCompactCount,
  getReelArticleHref,
  parseYouTubeId,
} from '@/lib/reels-utils';

interface ReelsFeedProps {
  reels: ReelRecord[];
  categories: Array<{ id: string; name: string; slug: string }>;
  staffAuthors?: EditorialAuthorCard[];
  initialCommentCounts?: Record<string, number>;
  initialSlugOrId?: string;
  initialCategory?: string;
}

interface ReelCommentItem {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
  is_staff?: boolean;
  role_name?: string | null;
}

const CATEGORY_LABELS_HI: Record<string, string> = {
  politics: 'राजनीति',
  national: 'भारत',
  economy: 'अर्थव्यवस्था',
  science: 'विज्ञान',
  technology: 'टेक्नोलॉजी',
  defense: 'रक्षा',
  sports: 'खेल',
  jharkhand: 'झारखंड',
  legal: 'कानून',
  automobile: 'ऑटो',
  world: 'विश्व',
  transport: 'परिवहन',
  business: 'बिज़नेस',
};

function hiCategory(cat?: { name: string; slug: string } | null): string {
  if (!cat) return 'खबर कट';
  return CATEGORY_LABELS_HI[cat.slug.toLowerCase()] || cat.name;
}

export function ReelsFeed({
  reels: initialReels,
  categories,
  staffAuthors = [],
  initialCommentCounts = {},
  initialSlugOrId,
  initialCategory,
}: ReelsFeedProps) {
  const searchParams = useSearchParams();
  const resolvedSlugOrId =
    initialSlugOrId || searchParams?.get('reel') || searchParams?.get('id') || undefined;
  const resolvedCategory =
    initialCategory || searchParams?.get('category') || 'all';

  const [selectedCategory, setSelectedCategory] = React.useState<string>(resolvedCategory);
  const [feedMode, setFeedMode] = React.useState<'forYou' | 'trending' | 'following'>('forYou');
  const [reels, setReels] = React.useState<ReelRecord[]>(initialReels);
  const [catMenuOpen, setCatMenuOpen] = React.useState(false);
  const [teamSheetOpen, setTeamSheetOpen] = React.useState(false);
  const [playbackRate, setPlaybackRate] = React.useState<1 | 1.5 | 2>(1);

  // Follow & Live Comments State
  const [followedAuthorIds, setFollowedAuthorIds] = React.useState<Record<string, boolean>>({});
  const [followerCounts, setFollowerCounts] = React.useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const a of staffAuthors) map[a.id] = a.follower_count;
    return map;
  });
  const [commentCounts, setCommentCounts] = React.useState<Record<string, number>>(initialCommentCounts);
  const followerKeyRef = React.useRef<string>('');

  const staffById = React.useMemo(() => {
    const map = new Map<string, EditorialAuthorCard>();
    for (const a of staffAuthors) map.set(a.id, a);
    return map;
  }, [staffAuthors]);

  const filteredReels = React.useMemo(() => {
    let list = selectedCategory === 'all'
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
    }
    return list;
  }, [reels, selectedCategory, feedMode, followedAuthorIds]);

  const initialIndex = React.useMemo(() => {
    if (!resolvedSlugOrId) return 0;
    const idx = filteredReels.findIndex(
      (r) => r.id === resolvedSlugOrId || r.slug === resolvedSlugOrId
    );
    return idx >= 0 ? idx : 0;
  }, [filteredReels, resolvedSlugOrId]);

  const [activeIndex, setActiveIndex] = React.useState<number>(initialIndex);
  const [isMuted, setIsMuted] = React.useState<boolean>(true);
  const [isPaused, setIsPaused] = React.useState<boolean>(false);
  const [likedIds, setLikedIds] = React.useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = React.useState<Record<string, boolean>>({});
  const [heartBurst, setHeartBurst] = React.useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);
  const [progress, setProgress] = React.useState<number>(0);
  const [videoErrors, setVideoErrors] = React.useState<Record<string, boolean>>({});
  const [expandedCaptionId, setExpandedCaptionId] = React.useState<string | null>(null);
  const [shareSheetReel, setShareSheetReel] = React.useState<ReelRecord | null>(null);
  const [commentSheetReel, setCommentSheetReel] = React.useState<ReelRecord | null>(null);
  const [copiedSlug, setCopiedSlug] = React.useState<string | null>(null);
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);

  // Comments Drawer State
  const [comments, setComments] = React.useState<ReelCommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = React.useState(false);
  const [commentInput, setCommentInput] = React.useState('');
  const [guestName, setGuestName] = React.useState('');
  const [postingComment, setPostingComment] = React.useState(false);
  const [sessionUser, setSessionUser] = React.useState<{
    fullName: string;
    email: string;
    avatarUrl?: string | null;
  } | null>(null);

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const slideRefs = React.useRef<Record<number, HTMLDivElement | null>>({});
  const videoRefs = React.useRef<Record<string, HTMLVideoElement | null>>({});
  const viewedIdsRef = React.useRef<Set<string>>(new Set());
  const lastTapRef = React.useRef<number>(0);

  const activeReel = filteredReels[activeIndex] || filteredReels[0];

  const showToast = React.useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2000);
  }, []);

  React.useEffect(() => {
    const t = setTimeout(() => {
      try {
        const savedLikes = JSON.parse(localStorage.getItem('kc_liked_reels') || '{}');
        const savedMarks = JSON.parse(localStorage.getItem('kc_saved_reels') || '{}');
        const savedFollows = JSON.parse(localStorage.getItem('kc_followed_authors') || '{}');
        let fKey = localStorage.getItem('kc_follower_key') || '';
        if (!fKey) {
          fKey = `kcf_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
          localStorage.setItem('kc_follower_key', fKey);
        }
        followerKeyRef.current = fKey;
        if (savedLikes && typeof savedLikes === 'object') setLikedIds(savedLikes);
        if (savedMarks && typeof savedMarks === 'object') setSavedIds(savedMarks);
        if (savedFollows && typeof savedFollows === 'object') setFollowedAuthorIds(savedFollows);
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

  const persistMap = (key: string, next: Record<string, boolean>) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  };

  React.useEffect(() => {
    const targetIdx = initialSlugOrId
      ? Math.max(
          0,
          filteredReels.findIndex(
            (r) => r.id === initialSlugOrId || r.slug === initialSlugOrId
          )
        )
      : 0;
    const t = setTimeout(() => {
      setActiveIndex(targetIdx);
      const el = slideRefs.current[targetIdx];
      if (el) {
        el.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'start' });
      }
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, initialSlugOrId]);

  const scrollToIndex = React.useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(index, filteredReels.length - 1));
      const el = slideRefs.current[clamped];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setActiveIndex(clamped);
      setIsPaused(false);
    },
    [filteredReels.length]
  );

  React.useEffect(() => {
    const root = containerRef.current;
    if (!root || filteredReels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            const idx = Number((entry.target as HTMLElement).dataset.index);
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
              setIsPaused(false);
              setProgress(0);
            }
          }
        }
      },
      { root, threshold: [0.65, 0.85] }
    );

    filteredReels.forEach((_, idx) => {
      const node = slideRefs.current[idx];
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [filteredReels]);

  const sendInteraction = React.useCallback(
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

  React.useEffect(() => {
    if (!activeReel) return;

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('reel', activeReel.slug);
      window.history.replaceState({}, '', url.toString());
    }

    const sheetsOpen = Boolean(commentSheetReel || shareSheetReel);

    Object.entries(videoRefs.current).forEach(([id, vid]) => {
      if (!vid) return;
      if (id === activeReel.id) {
        vid.muted = isMuted;
        vid.playbackRate = playbackRate;
        if (isPaused || sheetsOpen || teamSheetOpen) {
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
      const timer = setTimeout(() => {
        if (!viewedIdsRef.current.has(activeReel.id)) {
          viewedIdsRef.current.add(activeReel.id);
          void sendInteraction(activeReel.id, 'view');
        }
      }, 850);
      return () => clearTimeout(timer);
    }
  }, [activeReel, isMuted, isPaused, playbackRate, commentSheetReel, shareSheetReel, teamSheetOpen, sendInteraction]);

  const handleToggleLike = React.useCallback(
    (reel: ReelRecord, forceLikeOnly = false, coords?: { x: number; y: number }) => {
      const currentlyLiked = Boolean(likedIds[reel.id]);
      if (coords) {
        setHeartBurst({ id: reel.id, x: coords.x, y: coords.y });
        setTimeout(() => setHeartBurst(null), 700);
      } else if (!currentlyLiked) {
        setHeartBurst({ id: reel.id, x: 50, y: 50 });
        setTimeout(() => setHeartBurst(null), 700);
      }

      if (forceLikeOnly && currentlyLiked) return;

      const nextLiked = !currentlyLiked;
      const updatedMap = { ...likedIds, [reel.id]: nextLiked };
      setLikedIds(updatedMap);
      persistMap('kc_liked_reels', updatedMap);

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
      persistMap('kc_saved_reels', updated);
      showToast(nextSaved ? 'रील सेव की गई' : 'सेव से हटाया गया');
    },
    [savedIds, showToast]
  );

  const handleToggleFollow = React.useCallback(
    async (authorId: string, authorName?: string) => {
      if (!authorId) return;
      const wasFollowing = Boolean(followedAuthorIds[authorId]);
      const nextFollowing = !wasFollowing;
      const updated = { ...followedAuthorIds, [authorId]: nextFollowing };
      setFollowedAuthorIds(updated);
      persistMap('kc_followed_authors', updated);
      setFollowerCounts((prev) => ({
        ...prev,
        [authorId]: Math.max(0, (prev[authorId] ?? 0) + (nextFollowing ? 1 : -1)),
      }));
      showToast(
        nextFollowing
          ? `${authorName || 'क्रिएटर'} को फॉलो किया`
          : `${authorName || 'क्रिएटर'} को अनफॉलो किया`
      );

      try {
        const res = await fetch(`/api/authors/${encodeURIComponent(authorId)}/follow`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ followerKey: followerKeyRef.current || 'guest-web' }),
        });
        const json = await res.json();
        if (res.ok && json?.success) {
          setFollowerCounts((prev) => ({
            ...prev,
            [authorId]: Number(json.followerCount ?? prev[authorId] ?? 0),
          }));
          const synced = { ...updated, [authorId]: Boolean(json.isFollowing) };
          setFollowedAuthorIds(synced);
          persistMap('kc_followed_authors', synced);
        }
      } catch {}
    },
    [followedAuthorIds, showToast]
  );

  const openCommentsSheet = async (reel: ReelRecord) => {
    setCommentSheetReel(reel);
    setComments([]);
    setCommentsLoading(true);
    try {
      const res = await fetch(`/api/reels/${encodeURIComponent(reel.id)}/comments`);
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

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentSheetReel || !commentInput.trim()) return;

    const authorName = sessionUser?.fullName || guestName.trim() || 'पाठक';

    setPostingComment(true);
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
        setComments((prev) => [...prev, json.data]);
        setCommentCounts((prev) => ({
          ...prev,
          [commentSheetReel.id]: Number(json.count ?? (prev[commentSheetReel.id] ?? 0) + 1),
        }));
        setCommentInput('');
        showToast('टिप्पणी पोस्ट हो गई');
      } else {
        showToast(json?.error || 'टिप्पणी पोस्ट करने में त्रुटि आई');
      }
    } catch {
      showToast('नेटवर्क त्रुटि');
    } finally {
      setPostingComment(false);
    }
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

  const handleShare = (reel: ReelRecord) => {
    void sendInteraction(reel.id, 'share');
    setShareSheetReel(reel);
  };

  const handleCopyShareLink = async (reel: ReelRecord) => {
    const shareUrl = `${window.location.origin}/reels?reel=${encodeURIComponent(reel.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedSlug(reel.slug);
      showToast('रील लिंक कॉपी हो गया');
      setTimeout(() => setCopiedSlug(null), 1800);
    } catch {}
  };

  // Keyboard navigation
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        setCommentSheetReel(null);
        setShareSheetReel(null);
        setTeamSheetOpen(false);
        setCatMenuOpen(false);
      } else if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      } else if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        setIsPaused((p) => !p);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMuted((m) => !m);
      } else if ((e.key === 'l' || e.key === 'L') && activeReel) {
        e.preventDefault();
        handleToggleLike(activeReel);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, activeReel, handleToggleLike, scrollToIndex]);

  const handleSurfaceClick = (e: React.MouseEvent<HTMLElement>, reel: ReelRecord) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const now = e.timeStamp;

    if (now - lastTapRef.current < 270) {
      lastTapRef.current = 0;
      handleToggleLike(reel, true, { x, y });
      return;
    }
    lastTapRef.current = now;
    setTimeout(() => {
      if (lastTapRef.current === now) {
        setIsPaused((p) => !p);
      }
    }, 275);
  };

  const handleProgressSeek = (e: React.MouseEvent<HTMLDivElement>, reelId: string) => {
    e.stopPropagation();
    const vid = videoRefs.current[reelId];
    if (!vid || !vid.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    vid.currentTime = ratio * vid.duration;
    setProgress(ratio * 100);
  };

  return (
    <div className="h-[100dvh] w-full bg-black text-white flex overflow-hidden select-none">
      {/* Desktop Instagram-Style Left Sidebar */}
      <aside className="hidden lg:flex w-[76px] xl:w-[230px] h-full border-r border-white/10 flex-col justify-between py-6 px-3 xl:px-5 bg-black shrink-0">
        <div className="space-y-8">
          <Link href="/" className="flex items-center gap-3 px-2 group">
            <img
              src="/logo.png"
              alt="Khabar Cut"
              className="w-8 h-8 rounded-lg object-contain shrink-0"
            />
            <span className="hidden xl:block text-lg font-black tracking-tight text-white">
              Khabar Cut
            </span>
          </Link>

          <nav className="space-y-2">
            {[
              { label: 'होम', href: '/', icon: Home, active: false },
              { label: 'खोजें', href: '/search', icon: Search, active: false },
              { label: 'ताज़ा खबरें', href: '/national', icon: Compass, active: false },
              { label: 'रील्स', href: '/reels', icon: Film, active: true },
              { label: 'वेब स्टोरीज़', href: '/web-stories', icon: Zap, active: false },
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
                  className={`flex items-center gap-4 px-3 py-3 rounded-xl transition-colors ${
                    item.active
                      ? 'bg-white/10 text-white font-black'
                      : 'text-zinc-300 hover:bg-white/5 hover:text-white font-medium'
                  }`}
                >
                  <Icon className={`w-6 h-6 shrink-0 ${item.active ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                  <span className="hidden xl:block text-[15px]">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden xl:block rounded-2xl bg-zinc-950 border border-white/10 p-3.5 text-[11px] text-zinc-400 space-y-1">
          <p className="text-white font-bold">कीबोर्ड कंट्रोल्स</p>
          <p>↑ / ↓ अगली-पिछली रील</p>
          <p>Space प्ले/पॉज़ · M म्यूट · L लाइक</p>
        </div>
      </aside>

      {/* Main Stage (Edge-to-Edge on Mobile, Centered Phone Frame on Desktop) */}
      <div className="flex-1 h-full flex flex-col lg:flex-row items-center justify-center relative bg-black overflow-hidden">
        <div className="relative w-full lg:w-auto h-[calc(100dvh-56px)] lg:h-[calc(100dvh-28px)] lg:max-h-[860px] lg:aspect-[9/16] lg:rounded-2xl overflow-hidden bg-black lg:border lg:border-white/10 shadow-2xl">
          {/* Floating Top Overlay: Viral Tabs + Category + Team + Speed + Mute */}
          <div className="pointer-events-none absolute top-0 inset-x-0 z-30 p-3 flex flex-col gap-2 bg-gradient-to-b from-black/75 via-black/30 to-transparent">
            <div className="flex items-center justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-2 min-w-0">
                <Link
                  href="/"
                  className="lg:hidden w-8 h-8 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white shrink-0"
                  aria-label="Back to Home"
                >
                  <ArrowLeft className="w-4.5 h-4.5" />
                </Link>
                <span className="text-base font-black tracking-tight text-white drop-shadow shrink-0">
                  Reels
                </span>
                <button
                  type="button"
                  onClick={() => setCatMenuOpen((o) => !o)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-[11px] font-bold text-white border border-white/15 transition cursor-pointer shrink-0"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  <span className="truncate max-w-[84px]">
                    {selectedCategory === 'all'
                      ? 'श्रेणी'
                      : CATEGORY_LABELS_HI[selectedCategory.toLowerCase()] || selectedCategory}
                  </span>
                </button>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                {staffAuthors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTeamSheetOpen(true)}
                    className="xl:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-[10px] font-black shadow-md cursor-pointer"
                    aria-label="संपादकीय टीम"
                  >
                    <Users className="w-3 h-3" />
                    टीम
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setPlaybackRate((r) => (r === 1 ? 1.5 : r === 1.5 ? 2 : 1))
                  }
                  aria-label="Playback speed"
                  className="px-2 py-1 rounded-full bg-black/45 backdrop-blur-md text-[10px] font-black text-white border border-white/15 hover:bg-black/65 transition cursor-pointer"
                >
                  {playbackRate}x
                </button>
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/65 transition cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Viral Feed Mode Pills: For You · Trending · Following */}
            <div className="pointer-events-auto flex items-center gap-1.5">
              {[
                { id: 'forYou', label: 'आपके लिए' },
                { id: 'trending', label: 'ट्रेंडिंग', icon: Flame },
                { id: 'following', label: 'फॉलो किए' },
              ].map((m) => {
                const active = feedMode === m.id;
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFeedMode(m.id as 'forYou' | 'trending' | 'following')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer backdrop-blur-md ${
                      active
                        ? 'bg-[#D71920] text-white shadow-sm'
                        : 'bg-black/35 text-white/85 hover:bg-black/55 border border-white/10'
                    }`}
                  >
                    {Icon && <Icon className="w-3 h-3" />}
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Dropdown Popover */}
          {catMenuOpen && (
            <div
              className="absolute top-14 left-3.5 right-3.5 z-40 rounded-2xl bg-zinc-900/95 backdrop-blur-xl border border-white/15 p-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold text-zinc-300">श्रेणी चुनें</span>
                <button
                  onClick={() => setCatMenuOpen(false)}
                  className="text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => {
                    setSelectedCategory('all');
                    setCatMenuOpen(false);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    selectedCategory === 'all'
                      ? 'bg-white text-black'
                      : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                  }`}
                >
                  सभी रील्स
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setSelectedCategory(cat.slug);
                      setCatMenuOpen(false);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      selectedCategory.toLowerCase() === cat.slug.toLowerCase()
                        ? 'bg-white text-black'
                        : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                    }`}
                  >
                    {hiCategory(cat)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Empty state for filtered category / following feed */}
          {filteredReels.length === 0 ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <Film className="w-12 h-12 text-zinc-500 mb-3" />
              <p className="text-sm font-bold text-zinc-200 mb-3">
                {feedMode === 'following'
                  ? 'अभी आपने किसी संपादकीय टीम सदस्य को फॉलो नहीं किया है।'
                  : 'इस श्रेणी में कोई रील नहीं है'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setFeedMode('forYou');
                }}
                className="px-4 py-2 rounded-full bg-[#D71920] text-white text-xs font-black cursor-pointer"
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
                const isActive = idx === activeIndex;
                const ytId = parseYouTubeId(reel.video_url);
                const hasError = Boolean(videoErrors[reel.id]);
                const articleHref = getReelArticleHref(reel.article);
                const isLiked = Boolean(likedIds[reel.id]);
                const isSaved = Boolean(savedIds[reel.id]);
                const isExpanded = expandedCaptionId === reel.id;

                return (
                  <div
                    key={reel.id}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                    data-index={idx}
                    className="w-full h-full snap-start snap-always relative bg-black overflow-hidden"
                  >
                    {/* Pure Full-Bleed Media (Zero Native Browser Controls) */}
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
                        loop
                        muted={isMuted}
                        preload={Math.abs(idx - activeIndex) <= 1 ? 'auto' : 'metadata'}
                        onClick={(e) => handleSurfaceClick(e, reel)}
                        onTimeUpdate={(e) => {
                          if (!isActive) return;
                          const v = e.currentTarget;
                          if (v.duration) {
                            setProgress((v.currentTime / v.duration) * 100);
                          }
                        }}
                        onError={() =>
                          setVideoErrors((prev) => ({ ...prev, [reel.id]: true }))
                        }
                      />
                    ) : (
                      <img
                        src={
                          reel.thumbnail_url ||
                          'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=900&q=80'
                        }
                        alt={reel.title}
                        onClick={(e) => handleSurfaceClick(e, reel)}
                        className="w-full h-full object-cover cursor-pointer"
                      />
                    )}

                    {/* Smooth Instagram Bottom Dark Gradient Scrim */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                    {/* Center Translucent Pause Play Circle */}
                    {isActive && isPaused && !ytId && (
                      <button
                        type="button"
                        onClick={() => setIsPaused(false)}
                        className="absolute inset-0 z-10 flex items-center justify-center"
                        aria-label="Play Reel"
                      >
                        <span className="w-16 h-16 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                          <Play className="w-8 h-8 text-white/90 fill-white/90 ml-1" />
                        </span>
                      </button>
                    )}

                    {/* Double-Tap Heart Pop at Tap Coordinates */}
                    {heartBurst && heartBurst.id === reel.id && (
                      <div
                        className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2"
                        style={{ left: `${heartBurst.x}%`, top: `${heartBurst.y}%` }}
                      >
                        <Heart className="w-24 h-24 text-[#FF2D55] fill-[#FF2D55] animate-ping drop-shadow-[0_4px_24px_rgba(255,45,85,0.85)]" />
                      </div>
                    )}

                    {/* Signature Right Vertical Instagram Action Column */}
                    <div className="absolute right-3 bottom-4 z-20 flex flex-col items-center gap-5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleLike(reel);
                        }}
                        className="flex flex-col items-center gap-1 group cursor-pointer"
                      >
                        <Heart
                          className={`w-7 h-7 transition-transform active:scale-125 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] ${
                            isLiked ? 'text-[#FF2D55] fill-[#FF2D55]' : 'text-white'
                          }`}
                        />
                        <span className="text-[11px] font-semibold text-white drop-shadow">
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
                      >
                        <MessageCircle className="w-7 h-7 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] active:scale-110 transition-transform" />
                        <span className="text-[11px] font-semibold text-white drop-shadow">
                          {formatCompactCount(commentCounts[reel.id] ?? 0)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleShare(reel);
                        }}
                        className="flex flex-col items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-6 h-6 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] active:scale-110 transition-transform -rotate-12" />
                        <span className="text-[11px] font-semibold text-white drop-shadow">
                          {formatCompactCount(reel.shares_count)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSave(reel.id);
                        }}
                        className="flex flex-col items-center cursor-pointer"
                        aria-label="Save Reel"
                      >
                        <Bookmark
                          className={`w-6 h-6 drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] transition-transform active:scale-110 ${
                            isSaved ? 'text-amber-400 fill-amber-400' : 'text-white'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleShare(reel);
                        }}
                        className="cursor-pointer"
                        aria-label="More options"
                      >
                        <MoreHorizontal className="w-6 h-6 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]" />
                      </button>

                      {/* Spinning Instagram Square Audio Thumbnail */}
                      <div className="w-7 h-7 rounded-md border-[1.5px] border-white overflow-hidden shadow-md bg-zinc-900">
                        <img
                          src={
                            reel.thumbnail_url ||
                            'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=120&q=80'
                          }
                          alt="Audio"
                          className={`w-full h-full object-cover ${
                            isActive && !isPaused ? 'animate-[spin_6s_linear_infinite]' : ''
                          }`}
                        />
                      </div>
                    </div>

                    {/* Bottom-Left Real Editorial Team / Staff Creator & News Overlay */}
                    {(() => {
                      const creator = staffById.get(reel.author_id);
                      const creatorName = creator?.display_name || reel.author?.display_name || 'Khabar Cut Desk';
                      const creatorSlug = creator?.slug || reel.author?.slug;
                      const creatorAvatar = creator?.avatar_url || reel.author?.avatar_url;
                      const creatorRole = creator?.role_name || 'संपादकीय टीम';
                      const isCreatorVerified = Boolean(creator?.is_verified || reel.author?.is_verified);
                      const isFollowingCreator = Boolean(followedAuthorIds[reel.author_id]);

                      return (
                        <div className="absolute bottom-4 left-3.5 right-14 z-20 space-y-2.5">
                          {/* Creator Avatar + Verified Name + Staff Role + Real Follow Pill */}
                          <div className="flex items-center gap-2 flex-wrap">
                            {creatorSlug ? (
                              <Link
                                href={`/authors/${encodeURIComponent(creatorSlug)}`}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-2 group/author min-w-0"
                              >
                                <div className="w-8 h-8 rounded-full p-[1.5px] bg-gradient-to-tr from-[#D71920] to-rose-400 shrink-0">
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
                                  <span className="block text-[9.5px] font-bold text-rose-200 leading-none">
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
                                  void handleToggleFollow(reel.author_id, creatorName);
                                }}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black transition-all cursor-pointer active:scale-95 ${
                                  isFollowingCreator
                                    ? 'bg-white/20 backdrop-blur-md border border-white/60 text-white'
                                    : 'bg-[#D71920] hover:bg-[#AE1218] text-white shadow-md'
                                }`}
                              >
                                {isFollowingCreator ? (
                                  <>
                                    <UserCheck className="w-3 h-3" /> फॉलो किया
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
                                onClick={(e) => e.stopPropagation()}
                                className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/40 text-white text-[10.5px] font-bold hover:bg-white hover:text-[#171A21] transition-colors flex items-center gap-0.5"
                              >
                                <span>{reel.cta_label || 'पूरी खबर'}</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </Link>
                            )}
                          </div>

                      {/* Expandable Instagram Caption */}
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedCaptionId(isExpanded ? null : reel.id);
                        }}
                        className="cursor-pointer space-y-1"
                      >
                        <p
                          className={`text-[13px] text-white font-semibold leading-snug drop-shadow ${
                            isExpanded ? '' : 'line-clamp-2'
                          }`}
                        >
                          {reel.title}{' '}
                          {isExpanded && reel.description ? (
                            <span className="font-normal text-zinc-200">
                              — {reel.description}
                            </span>
                          ) : null}
                        </p>
                      </div>

                      {/* Scrolling Audio / Category Pill Row */}
                      <div className="flex items-center gap-2 text-[11px] text-zinc-200 font-medium">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-sm border border-white/10 max-w-[230px] truncate">
                          <Music2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            Khabar Cut · {hiCategory(reel.category)} बुलेटिन
                          </span>
                        </span>
                        <span className="text-[11px] text-zinc-300 font-semibold">
                          {formatCompactCount(reel.view_count)} views
                        </span>
                      </div>
                    </div>
                        );
                      })()}

                    {/* Instagram Razor-Thin Bottom Edge Progress Line */}
                    {isActive && !ytId && (
                      <div
                        onClick={(e) => handleProgressSeek(e, reel.id)}
                        className="absolute bottom-0 inset-x-0 z-30 h-2 flex items-end cursor-pointer group"
                      >
                        <div className="w-full h-[2.5px] group-hover:h-[4px] bg-white/30 transition-all">
                          <div
                            className="h-full bg-white transition-all duration-100"
                            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Clean White + Red Slide-Up Comments Sheet (Works for EVERY Reel!) */}
          {commentSheetReel && (
            <div
              className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end"
              onClick={() => setCommentSheetReel(null)}
            >
              <div
                className="h-[72%] rounded-t-3xl bg-white text-[#171A21] border-t border-slate-200 flex flex-col overflow-hidden shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="pt-2.5 pb-3 px-4 border-b border-slate-200 flex flex-col items-center relative bg-white">
                  <span className="w-10 h-1 rounded-full bg-slate-300 mb-2.5" />
                  <h3 className="text-sm font-black text-[#171A21]">
                    टिप्पणियाँ ({commentCounts[commentSheetReel.id] ?? comments.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCommentSheetReel(null)}
                    aria-label="Close comments"
                    className="absolute right-3.5 top-4 text-slate-400 hover:text-[#D71920] cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>

                {/* Linked Story Banner inside Comments Sheet */}
                {getReelArticleHref(commentSheetReel.article) && (
                  <Link
                    href={getReelArticleHref(commentSheetReel.article)!}
                    className="mx-3.5 mt-3 p-3 rounded-2xl bg-red-50 hover:bg-red-100/70 border border-red-200 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase text-[#D71920]">
                        पूरी रिपोर्ट पढ़ें
                      </p>
                      <p className="text-xs font-bold text-[#171A21] line-clamp-1">
                        {commentSheetReel.article?.title}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#D71920] shrink-0" />
                  </Link>
                )}

                <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
                  {commentsLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-5 h-5 animate-spin text-[#D71920]" />
                    </div>
                  ) : comments.length === 0 ? (
                    <div className="text-center py-10 space-y-1">
                      <p className="text-sm font-extrabold text-[#171A21]">अभी कोई टिप्पणी नहीं</p>
                      <p className="text-xs text-slate-500">
                        इस रील पर सबसे पहले अपनी राय लिखें!
                      </p>
                    </div>
                  ) : (
                    comments.map((c) => (
                      <div key={c.id} className="flex items-start gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                            c.is_staff
                              ? 'bg-[#D71920] text-white'
                              : 'bg-red-50 text-[#D71920] border border-red-200'
                          }`}
                        >
                          {c.author_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold text-[#171A21]">
                              {c.author_name}
                            </span>
                            {c.is_staff && (
                              <span className="px-1.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[9px] font-black uppercase">
                                {c.role_name || 'Staff'}
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400">
                              {new Date(c.created_at).toLocaleDateString('hi-IN', {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed break-words">
                            {c.body}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handlePostComment}
                  className="p-3 border-t border-slate-200 bg-slate-50 space-y-2"
                >
                  {!sessionUser && (
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="आपका नाम (वैकल्पिक)"
                        className="flex-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920]"
                      />
                      <Link
                        href={`/login?redirectTo=${encodeURIComponent(
                          `/reels?reel=${commentSheetReel.slug}`
                        )}`}
                        className="text-[11px] font-bold text-[#D71920] hover:underline shrink-0"
                      >
                        लॉगिन
                      </Link>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder="अपनी टिप्पणी लिखें..."
                      className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920]"
                    />
                    <button
                      type="submit"
                      disabled={postingComment || !commentInput.trim()}
                      className="px-4 py-2 rounded-full bg-[#D71920] hover:bg-[#AE1218] disabled:opacity-40 text-white text-xs font-black shrink-0 cursor-pointer"
                    >
                      {postingComment ? '...' : 'पोस्ट'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Clean White + Red Share Sheet */}
          {shareSheetReel && (
            <div
              className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end"
              onClick={() => setShareSheetReel(null)}
            >
              <div
                className="rounded-t-3xl bg-white text-[#171A21] border-t border-slate-200 p-5 space-y-4 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex flex-col items-center relative">
                  <span className="w-10 h-1 rounded-full bg-slate-300 mb-3" />
                  <h3 className="text-sm font-black text-[#171A21]">शेयर करें (Share Reel)</h3>
                  <button
                    type="button"
                    onClick={() => setShareSheetReel(null)}
                    aria-label="Close share sheet"
                    className="absolute right-0 top-2 text-slate-400 hover:text-[#D71920] cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2 text-center font-medium">
                  {shareSheetReel.title}
                </p>

                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `${shareSheetReel.title} — ${
                        typeof window !== 'undefined'
                          ? window.location.origin
                          : 'https://khabarcut.in'
                      }/reels?reel=${encodeURIComponent(shareSheetReel.slug)}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleNativeShare(shareSheetReel)}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-bold cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" /> शेयर
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink(shareSheetReel)}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-[#171A21] text-xs font-bold border border-slate-200 cursor-pointer"
                  >
                    {copiedSlug === shareSheetReel.slug ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" /> कॉपी
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> लिंक
                      </>
                    )}
                  </button>
                </div>

                {getReelArticleHref(shareSheetReel.article) && (
                  <Link
                    href={getReelArticleHref(shareSheetReel.article)!}
                    className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl border border-red-200 bg-red-50 text-[#D71920] text-xs font-extrabold hover:bg-red-100 transition"
                  >
                    पूरी खबर पढ़ें <ArrowUpRight className="w-4 h-4" />
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* Mobile Editorial Team / Staff Accounts Sheet */}
          {teamSheetOpen && (
            <div
              className="absolute inset-0 z-40 bg-black/55 flex flex-col justify-end xl:hidden"
              onClick={() => setTeamSheetOpen(false)}
            >
              <div
                className="max-h-[75%] rounded-t-3xl bg-white text-[#171A21] border-t border-slate-200 flex flex-col overflow-hidden shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="pt-2.5 pb-3 px-4 border-b border-slate-200 flex flex-col items-center relative">
                  <span className="w-10 h-1 rounded-full bg-slate-300 mb-2.5" />
                  <h3 className="text-sm font-black text-[#171A21]">
                    संपादकीय टीम / Staff Accounts
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTeamSheetOpen(false)}
                    className="absolute right-3.5 top-4 text-slate-400 hover:text-[#D71920] cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-4 py-2">
                  {staffAuthors.map((member) => {
                    const isFollowing = Boolean(followedAuthorIds[member.id]);
                    const fCount = followerCounts[member.id] ?? member.follower_count;
                    return (
                      <div key={member.id} className="py-3 flex items-center justify-between gap-3">
                        <Link
                          href={`/authors/${encodeURIComponent(member.slug)}`}
                          onClick={() => setTeamSheetOpen(false)}
                          className="flex items-center gap-2.5 min-w-0"
                        >
                          <div className="w-10 h-10 rounded-full overflow-hidden border border-red-200 bg-red-50 flex items-center justify-center text-xs font-black text-[#D71920] shrink-0">
                            {member.avatar_url ? (
                              <img src={member.avatar_url} alt={member.display_name} className="w-full h-full object-cover object-top" />
                            ) : (
                              member.display_name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#171A21] flex items-center gap-1 truncate">
                              {member.display_name}
                              {member.is_verified && <BadgeCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                            </p>
                            <p className="text-[10.5px] font-semibold text-slate-500 truncate">
                              {member.role_name} · {formatCompactCount(fCount)} फॉलोअर्स
                            </p>
                          </div>
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleToggleFollow(member.id, member.display_name)}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-black shrink-0 cursor-pointer ${
                            isFollowing
                              ? 'bg-slate-100 border border-slate-200 text-slate-700'
                              : 'bg-[#D71920] text-white'
                          }`}
                        >
                          {isFollowing ? 'फॉलो किया' : 'फॉलो'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Floating Up/Down Arrows (Right of Phone Frame) */}
        {filteredReels.length > 1 && (
          <div className="hidden lg:flex flex-col gap-3 ml-5">
            <button
              type="button"
              onClick={() => scrollToIndex(activeIndex - 1)}
              disabled={activeIndex <= 0}
              aria-label="Previous Reel"
              className="w-11 h-11 rounded-full bg-zinc-900 hover:bg-[#D71920] disabled:opacity-30 border border-white/10 flex items-center justify-center transition cursor-pointer"
            >
              <ChevronUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollToIndex(activeIndex + 1)}
              disabled={activeIndex >= filteredReels.length - 1}
              aria-label="Next Reel"
              className="w-11 h-11 rounded-full bg-zinc-900 hover:bg-[#D71920] disabled:opacity-30 border border-white/10 flex items-center justify-center transition cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Desktop Clean White + Red Editorial Team / Staff Accounts Panel */}
        {staffAuthors.length > 0 && (
          <aside className="hidden xl:flex flex-col w-[300px] max-h-[84dvh] ml-6 rounded-2xl bg-white text-[#171A21] border border-slate-200 shadow-2xl overflow-hidden shrink-0">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D71920]" />
                <h2 className="text-xs font-black uppercase tracking-wider text-[#171A21]">
                  संपादकीय टीम / Staff
                </h2>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[10px] font-black">
                {staffAuthors.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-3.5 py-1.5">
              {staffAuthors.map((member) => {
                const isFollowing = Boolean(followedAuthorIds[member.id]);
                const fCount = followerCounts[member.id] ?? member.follower_count;
                return (
                  <div key={member.id} className="py-2.5 flex items-center justify-between gap-2.5">
                    <Link
                      href={`/authors/${encodeURIComponent(member.slug)}`}
                      className="flex items-center gap-2.5 min-w-0 group"
                    >
                      <div className="w-9 h-9 rounded-full overflow-hidden border border-red-200 bg-red-50 flex items-center justify-center text-xs font-black text-[#D71920] shrink-0">
                        {member.avatar_url ? (
                          <img src={member.avatar_url} alt={member.display_name} className="w-full h-full object-cover object-top" />
                        ) : (
                          member.display_name.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#171A21] group-hover:text-[#D71920] flex items-center gap-1 truncate">
                          {member.display_name}
                          {member.is_verified && <BadgeCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        </p>
                        <p className="text-[10px] font-semibold text-slate-500 truncate">
                          {member.role_name} · {formatCompactCount(fCount)} फॉलोअर्स
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleToggleFollow(member.id, member.display_name)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 cursor-pointer transition-colors ${
                        isFollowing
                          ? 'bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200'
                          : 'bg-[#D71920] hover:bg-[#AE1218] text-white'
                      }`}
                    >
                      {isFollowing ? 'फॉलो किया' : 'फॉलो'}
                    </button>
                  </div>
                );
              })}
            </div>

            <Link
              href="/authors"
              className="px-4 py-2.5 border-t border-slate-200 text-center text-[11px] font-black text-[#D71920] hover:bg-red-50 transition-colors"
            >
              पूरी पत्रकार टीम देखें →
            </Link>
          </aside>
        )}

        {/* Mobile Bottom Bar (56px, Zero Overlap!) */}
        <nav className="lg:hidden w-full h-14 bg-black border-t border-white/15 flex items-center justify-around px-2 z-40 shrink-0">
          <Link href="/" className="p-2 text-zinc-400 hover:text-white" aria-label="Home">
            <Home className="w-6 h-6" />
          </Link>
          <Link href="/search" className="p-2 text-zinc-400 hover:text-white" aria-label="Search">
            <Search className="w-6 h-6" />
          </Link>
          <Link href="/reels" className="p-2 text-white" aria-label="Reels">
            <Film className="w-6 h-6 stroke-[2.5]" />
          </Link>
          <Link
            href="/web-stories"
            className="p-2 text-zinc-400 hover:text-white"
            aria-label="Web Stories"
          >
            <Zap className="w-6 h-6" />
          </Link>
          <Link
            href={sessionUser ? '/profile' : '/login'}
            className="p-2 text-zinc-400 hover:text-white"
            aria-label="Profile"
          >
            {sessionUser?.avatarUrl ? (
              <img
                src={sessionUser.avatarUrl}
                alt={sessionUser.fullName}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover border border-white/40"
              />
            ) : (
              <User className="w-6 h-6" />
            )}
          </Link>
        </nav>
      </div>

      {/* Minimal Toast */}
      {toastMsg && (
        <div className="fixed top-20 sm:top-28 left-1/2 -translate-x-1/2 z-[9500] px-4 py-1.5 rounded-full bg-white text-black text-xs font-extrabold shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
