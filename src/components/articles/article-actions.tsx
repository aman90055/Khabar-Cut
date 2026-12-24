'use client';

import * as React from 'react';
import { Share2, Bookmark, Check } from 'lucide-react';
import { toast } from 'sonner';

type ReactionKey = 'love' | 'happy' | 'sad' | 'wow';

interface ArticleActionsProps {
  articleId?: string;
  articleTitle: string;
  articleHref?: string;
  initialReactions?: Record<ReactionKey, number>;
  initialShares?: number;
}

const REACTION_META: Array<{ key: ReactionKey; emoji: string; label: string }> = [
  { key: 'love', emoji: '❤️', label: 'पसंद' },
  { key: 'happy', emoji: '🔥', label: 'ज़बरदस्त' },
  { key: 'sad', emoji: '😢', label: 'दुखद' },
  { key: 'wow', emoji: '😮', label: 'हैरान' },
];

function getOrCreateVisitorSession(): string {
  if (typeof window === 'undefined') return '';
  try {
    let sid = localStorage.getItem('kc_visitor_sid') || sessionStorage.getItem('kc_session_id') || '';
    if (!sid) {
      sid = `kc_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    }
    localStorage.setItem('kc_visitor_sid', sid);
    return sid;
  } catch {
    return '';
  }
}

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
    const sid = getOrCreateVisitorSession();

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
    const nextActive = !activeMap[type];
    setActiveMap((prev) => ({ ...prev, [type]: nextActive }));
    setCounts((prev) => ({
      ...prev,
      [type]: Math.max(0, prev[type] + (nextActive ? 1 : -1)),
    }));

    if (!articleId) return;
    const sid = getOrCreateVisitorSession();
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
        toast.error('प्रतिक्रिया सेव नहीं हो सकी। कृपया दोबारा प्रयास करें।');
      }
    } catch {
      setActiveMap((prev) => ({ ...prev, [type]: !nextActive }));
      setCounts((prev) => ({
        ...prev,
        [type]: Math.max(0, prev[type] + (nextActive ? -1 : 1)),
      }));
      toast.error('नेटवर्क त्रुटि: प्रतिक्रिया सेव नहीं हो सकी।');
    }
  };

  const recordShare = () => {
    setSharesCount((c) => c + 1);
    if (!articleId) return;
    const sid = getOrCreateVisitorSession();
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
      toast.success('लिंक कॉपी हो गया');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('लिंक कॉपी नहीं हो सका');
    }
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
          toast.success(json.saved ? 'खबर आपकी प्रोफाइल में सेव हुई!' : 'बुकमार्क से हटाया गया');
          return;
        }
      } catch {
        // fallback to local toast below
      } finally {
        setSavingBookmark(false);
      }
    }

    toast.success(nextLocal ? 'ब्राउज़र बुकमार्क में सेव हुई' : 'बुकमार्क से हटाया गया');
  };

  return (
    <div className="space-y-6 pt-6 border-t border-slate-200/80 dark:border-white/10">
      {/* Real Database Reactions */}
      <div>
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3.5">
          अपनी प्रतिक्रिया दें (Live Reactions)
        </h4>
        <div className="flex gap-2.5 flex-wrap">
          {REACTION_META.map(({ key, emoji, label }) => {
            const isActive = activeMap[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => void handleReaction(key)}
                title={label}
                className={`reaction-btn ${isActive ? 'active' : ''}`}
              >
                <span>{emoji}</span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 mt-1 tabular-nums">
                  {counts[key]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Real Share / Bookmark Actions */}
      <div className="flex flex-wrap gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className="kc-btn kc-btn-outline flex-1 sm:flex-none justify-center"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-[#00C853]" />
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
          className={`kc-btn flex-1 sm:flex-none justify-center ${
            saved
              ? 'bg-[#0057FF]/10 text-[#0057FF] border border-[#0057FF]/20 hover:bg-[#0057FF]/15'
              : 'kc-btn-outline'
          }`}
        >
          <Bookmark className={`w-4 h-4 ${saved ? 'fill-[#0057FF]' : ''}`} />
          {saved ? 'सेव्ड (Saved)' : 'बुकमार्क'}
          {bookmarksCount > 0 ? ` (${bookmarksCount})` : ''}
        </button>
      </div>
    </div>
  );
}
