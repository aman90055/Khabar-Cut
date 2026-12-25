'use client';

import * as React from 'react';
import { UserPlus, UserCheck } from 'lucide-react';
import { toast } from 'sonner';

interface AuthorFollowButtonProps {
  authorId: string;
  authorName: string;
  initialCount: number;
}

export function AuthorFollowButton({
  authorId,
  authorName,
  initialCount,
}: AuthorFollowButtonProps) {
  const [following, setFollowing] = React.useState(false);
  const [count, setCount] = React.useState(initialCount);
  const [busy, setBusy] = React.useState(false);
  const keyRef = React.useRef('');

  React.useEffect(() => {
    const t = setTimeout(() => {
      try {
        const map = JSON.parse(localStorage.getItem('kc_followed_authors') || '{}');
        if (map && typeof map === 'object' && map[authorId]) {
          setFollowing(true);
        }
        let fKey = localStorage.getItem('kc_follower_key') || '';
        if (!fKey) {
          fKey = `kcf_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
          localStorage.setItem('kc_follower_key', fKey);
        }
        keyRef.current = fKey;
      } catch {}

      fetch(
        `/api/authors/${encodeURIComponent(authorId)}/follow?followerKey=${encodeURIComponent(
          keyRef.current || 'guest-web'
        )}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.success) {
            setCount(Number(json.followerCount ?? initialCount));
            setFollowing(Boolean(json.isFollowing));
          }
        })
        .catch(() => {});
    }, 0);

    return () => clearTimeout(t);
  }, [authorId, initialCount]);

  const handleToggle = async () => {
    if (busy) return;
    setBusy(true);
    const next = !following;
    setFollowing(next);
    setCount((c) => Math.max(0, c + (next ? 1 : -1)));

    try {
      const saved = JSON.parse(localStorage.getItem('kc_followed_authors') || '{}');
      localStorage.setItem(
        'kc_followed_authors',
        JSON.stringify({ ...(saved && typeof saved === 'object' ? saved : {}), [authorId]: next })
      );
    } catch {}

    try {
      const res = await fetch(`/api/authors/${encodeURIComponent(authorId)}/follow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followerKey: keyRef.current || 'guest-web' }),
      });
      const json = await res.json();
      if (res.ok && json?.success) {
        setCount(Number(json.followerCount ?? 0));
        setFollowing(Boolean(json.isFollowing));
        toast.success(
          json.isFollowing ? `${authorName} को फॉलो किया!` : `${authorName} को अनफॉलो किया`
        );
      }
    } catch {
      toast.error('फ़ॉलो अपडेट नहीं हो सका');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
      disabled={busy}
      className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer active:scale-95 ${
        following
          ? 'bg-slate-100 border border-slate-200 text-[#171A21] hover:bg-slate-200'
          : 'bg-[#D71920] hover:bg-[#AE1218] text-white shadow-xs'
      }`}
    >
      {following ? (
        <>
          <UserCheck className="w-3.5 h-3.5 text-[#D71920]" />
          फॉलो किया · {count.toLocaleString('en-IN')}
        </>
      ) : (
        <>
          <UserPlus className="w-3.5 h-3.5" />
          फॉलो करें · {count.toLocaleString('en-IN')}
        </>
      )}
    </button>
  );
}
