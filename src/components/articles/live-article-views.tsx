'use client';

import * as React from 'react';
import { Eye } from 'lucide-react';
import { formatCompactCount } from '@/lib/reels-utils';

export function LiveArticleViews({
  articleId,
  initialViews = 0,
}: {
  articleId?: string;
  initialViews?: number;
}) {
  const [views, setViews] = React.useState<number>(Number(initialViews || 0));

  React.useEffect(() => {
    if (!articleId) return;
    let active = true;

    const refreshViews = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetch(`/api/articles/${encodeURIComponent(articleId)}/engage`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json: { views?: number } | null) => {
          if (active && typeof json?.views === 'number') {
            setViews(json.views);
          }
        })
        .catch(() => {});
    };

    const onViewed = (ev: Event) => {
      const detail = (ev as CustomEvent<{ articleId?: string; views?: number }>).detail;
      if (!detail?.articleId || detail.articleId === articleId) {
        if (typeof detail?.views === 'number') {
          setViews(detail.views);
        } else {
          setTimeout(refreshViews, 250);
        }
      }
    };

    const initialTimer = setTimeout(refreshViews, 1200);
    const poll = setInterval(refreshViews, 60_000);
    window.addEventListener('kc:article-viewed', onViewed);

    return () => {
      active = false;
      clearTimeout(initialTimer);
      clearInterval(poll);
      window.removeEventListener('kc:article-viewed', onViewed);
    };
  }, [articleId]);

  return (
    <span
      className="flex items-center gap-1.5 text-[#D90429] dark:text-rose-400 bg-red-500/10 px-2.5 py-0.5 rounded-full border border-red-500/20 font-bold tabular-nums"
      title="इस आर्टिकल के कुल व्यूज़"
    >
      <Eye className="w-3.5 h-3.5" />
      <span>{formatCompactCount(views)} व्यूज़</span>
    </span>
  );
}
