'use client';

import * as React from 'react';
import { Share2, Bookmark, Check, Heart } from 'lucide-react';
import { getOrCreateCommentVisitorId } from '@/lib/comment-reactions';

type ReactionKey = 'love' | 'happy' | 'sad' | 'wow';

interface ArticleActionsProps {
  articleId?: string;
  articleTitle: string;
  articleHref?: string;
  initialReactions?: Record<ReactionKey, number>;
  initialShares?: number;
}

const EXTRA_REACTION_META: Array<{
  key: Exclude<ReactionKey, 'love'>;
  emoji: string;
  label: string;
}> = [
  { key: 'happy', emoji: '🔥', label: 'ज़बरदस्त' },
  { key: 'wow', emoji: '😮', label: 'हैरान' },
  { key: 'sad', emoji: '😢', label: 'दुखद' },
];

export function ArticleActions({
  articleId,
  articleTitle,
  articleHref,
  initialReactions,
  initialShares = 0,
}: ArticleActionsProps) {
  const [saved, setSaved] = React.useState(false);
  const [savingBookmark, setSavingBookmark] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [poppingKey, setPoppingKey] = React.useState<ReactionKey | null>(null);
  const [sharesCount, setSharesCount] = React.useState<number>(initialShares);
  const [bookmarksCount, setBookmarksCount] = React.useState<number>(0);
  const [counts, setCounts] = React.useState<Record<ReactionKey, number>>({
    love: initialReactions?.love ?? 0,
    happy: initialReactions?.happy ?? 0,
    sad: initialReactions?.sad ?? 0,
    wow: initialReactions?.wow ?? 0,
  });
  const [activeMap, setActiveMap] = React.useState<Record<ReactionKey, boolean>>({
    love: false,
    happy: false,
    sad: false,
    wow: false,
  });

  React.useEffect(() => {
    if (!articleId) return;
    let active = true;
    const sid = getOrCreateCommentVisitorId();

    const t = setTimeout(() => {
      try {
        const localMap = JSON.parse(localStorage.getItem('kc_saved_articles') || '{}');
        if (active && localMap && localMap[articleId]) {
          setSaved(true);
        }
      } catch {}
    }, 0);

    fetch(
      `/api/articles/${encodeURIComponent(articleId)}/engage?sessionId=${encodeURIComponent(sid)}`,
      { cache: 'no-store' }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          json: {
            shares?: number;
            bookmarksCount?: number;
            reactions?: Record<ReactionKey, number>;
            userReactions?: string[];
          } | null
        ) => {
          if (!active || !json) return;
          if (json.reactions) setCounts(json.reactions);
          if (typeof json.shares === 'number') setSharesCount(json.shares);
          if (typeof json.bookmarksCount === 'number') setBookmarksCount(json.bookmarksCount);
          if (Array.isArray(json.userReactions)) {
            setActiveMap({
              love: json.userReactions.includes('love'),
              happy: json.userReactions.includes('happy'),
              sad: json.userReactions.includes('sad'),
              wow: json.userReactions.includes('wow'),
            });
          }
        }
      )
      .catch(() => {});

    fetch(`/api/public/bookmarks?articleId=${encodeURIComponent(articleId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && typeof json?.saved === 'boolean') {
          setSaved(json.saved);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [articleId]);

  const handleReaction = async (type: ReactionKey) => {
    try {
      navigator.vibrate?.(10);
    } catch {}
    setPoppingKey(type);
    setTimeout(() => {
      setPoppingKey((prev) => (prev === type ? null : prev));
    }, 320);

    const nextActive = !activeMap[type];
    setActiveMap((prev) => ({ ...prev, [type]: nextActive }));
    setCounts((prev) => ({
      ...prev,
      [type]: Math.max(0, prev[type] + (nextActive ? 1 : -1)),
    }));

    if (!articleId) return;
    const sid = getOrCreateCommentVisitorId();
    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(articleId)}/engage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'react', type, sessionId: sid }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.reactions) setCounts(json.reactions);
        if (Array.isArray(json?.userReactions)) {
          setActiveMap({
            love: json.userReactions.includes('love'),
            happy: json.userReactions.includes('happy'),
            sad: json.userReactions.includes('sad'),
            wow: json.userReactions.includes('wow'),
          });
        }
      } else {
        setActiveMap((prev) => ({ ...prev, [type]: !nextActive }));
        setCounts((prev) => ({
          ...prev,
          [type]: Math.max(0, prev[type] + (nextActive ? -1 : 1)),
        }));
      }
    } catch {
      setActiveMap((prev) => ({ ...prev, [type]: !nextActive }));
      setCounts((prev) => ({
        ...prev,
        [type]: Math.max(0, prev[type] + (nextActive ? -1 : 1)),
      }));
    }
  };

  const recordShare = () => {
    setSharesCount((c) => c + 1);
    if (!articleId) return;
    const sid = getOrCreateCommentVisitorId();
    fetch(`/api/articles/${encodeURIComponent(articleId)}/engage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'share', sessionId: sid }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (typeof json?.shares === 'number') setSharesCount(json.shares);
      })
      .catch(() => {});
  };

  const handleCopyLink = async () => {
    if (typeof window === 'undefined') return;
    const shareUrl = articleHref
      ? new URL(articleHref, window.location.origin).toString()
      : window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: articleTitle, url: shareUrl });
        recordShare();
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      recordShare();
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleToggleBookmark = async () => {
    const nextLocal = !saved;
    setSaved(nextLocal);
    if (articleId) {
      try {
        const localMap = JSON.parse(localStorage.getItem('kc_saved_articles') || '{}');
        localMap[articleId] = nextLocal
          ? { id: articleId, title: articleTitle, href: articleHref || window.location.pathname }
          : undefined;
        localStorage.setItem('kc_saved_articles', JSON.stringify(localMap));
      } catch {}

      setSavingBookmark(true);
      try {
        const res = await fetch('/api/public/bookmarks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ articleId }),
        });
        if (res.ok) {
          const json = await res.json();
          setSaved(Boolean(json.saved));
          setBookmarksCount((prev) => Math.max(0, prev + (json.saved ? 1 : -1)));
        }
      } catch {
        // local state already updated
      } finally {
        setSavingBookmark(false);
      }
    }
  };

  const totalReactions = counts.love + counts.happy + counts.wow + counts.sad;
  const isLiked = activeMap.love;

  return (
    <div className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">
          अपनी प्रतिक्रिया दें (Live Reactions)
        </h4>
        {totalReactions > 0 && (
          <span className="px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[11px] font-black tabular-nums">
            {totalReactions} कुल रिएक्शन
          </span>
        )}
      </div>

      {/* Upgraded Primary Like + Live Emoji Reactions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void handleReaction('love')}
          aria-pressed={isLiked}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full border font-black text-sm transition-all cursor-pointer active:scale-95 ${
            isLiked
              ? 'bg-[#D71920] text-white border-[#D71920] shadow-sm'
              : 'bg-red-50/70 text-[#D71920] border-red-200 hover:bg-[#D71920] hover:text-white hover:border-[#D71920]'
          }`}
        >
          <Heart
            className={`w-4 h-4 transition-transform duration-200 ${
              poppingKey === 'love' ? 'scale-135' : ''
            } ${isLiked ? 'fill-white text-white' : ''}`}
          />
          <span>{isLiked ? 'पसंद किया' : 'लाइक'}</span>
          <span className="tabular-nums font-black">{counts.love}</span>
        </button>

        {EXTRA_REACTION_META.map(({ key, emoji, label }) => {
          const isActive = activeMap[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => void handleReaction(key)}
              aria-pressed={isActive}
              title={label}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-extrabold transition-all cursor-pointer active:scale-95 ${
                isActive
                  ? 'bg-red-50 text-[#D71920] border-[#D71920]/60 shadow-xs'
                  : 'bg-[#F7F8FA] text-[#171A21] border-slate-200 hover:border-red-200 hover:bg-red-50/50'
              }`}
            >
              <span
                className={`text-base leading-none transition-transform duration-200 ${
                  poppingKey === key ? 'scale-135' : ''
                }`}
              >
                {emoji}
              </span>
              <span className="hidden sm:inline">{label}</span>
              <span className="tabular-nums font-black text-[#D71920]">{counts[key]}</span>
            </button>
          );
        })}
      </div>

      {/* Clean White + Red Share & Bookmark Actions */}
      <div className="flex flex-wrap gap-2.5 pt-3 border-t border-slate-100">
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] text-xs font-extrabold transition-all cursor-pointer active:scale-95"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-[#D71920]" />
              लिंक कॉपी हो गया
            </>
          ) : (
            <>
              <Share2 className="w-4 h-4" />
              शेयर करें{sharesCount > 0 ? ` (${sharesCount})` : ''}
            </>
          )}
        </button>

        <button
          type="button"
          disabled={savingBookmark}
          onClick={() => void handleToggleBookmark()}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border text-xs font-extrabold transition-all cursor-pointer active:scale-95 ${
            saved
              ? 'bg-red-50 text-[#D71920] border-red-200 hover:bg-red-100'
              : 'bg-white text-[#171A21] border-slate-200 hover:border-[#D71920] hover:text-[#D71920]'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${saved ? 'fill-[#D71920] text-[#D71920]' : ''}`} />
          {saved ? 'सेव्ड (Saved)' : 'बुकमार्क'}
          {bookmarksCount > 0 ? ` (${bookmarksCount})` : ''}
        </button>
      </div>
    </div>
  );
}
