'use client';

import * as React from 'react';
import { Bookmark, Share2 } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { ModernSharePanel } from '@/components/public/modern-share-panel';
import {
  isLocallyBookmarked,
  READER_STORE_EVENT,
  toggleLocalBookmark,
  type ReaderArticleItem,
} from '@/lib/reader-store';

interface BookmarkButtonProps {
  article: Omit<ReaderArticleItem, 'timestamp'>;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export function BookmarkButton({
  article,
  size = 'sm',
  showLabel = false,
  className = '',
}: BookmarkButtonProps) {
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    const sync = () => setSaved(isLocallyBookmarked(article.id));
    const t = setTimeout(sync, 0);
    window.addEventListener(READER_STORE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener(READER_STORE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [article.id]);

  const handleToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const result = toggleLocalBookmark(article);
    setSaved(result.saved);

    // Best-effort sync to DB when user is logged in; guests keep localStorage seamlessly
    try {
      await fetch('/api/public/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId: article.id }),
      });
    } catch {
      // Guest or offline — local bookmark already saved
    }
  };

  const dim = size === 'md' ? 'h-9 px-3 text-xs gap-1.5' : 'h-7 px-2 text-[11px] gap-1';

  return (
    <button
      type="button"
      onClick={(e) => void handleToggle(e)}
      aria-label={saved ? 'सहेजी खबर हटाएं' : 'बाद के लिए सहेजें'}
      aria-pressed={saved}
      className={`inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 ${dim} ${
        saved
          ? 'bg-[#D71920]/10 border-[#D71920] text-[#D71920]'
          : 'bg-white border-[#E2E6ED] text-[#64748B] hover:border-[#D71920] hover:text-[#D71920]'
      } ${className}`}
    >
      <Bookmark className={`${size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} ${saved ? 'fill-current' : ''}`} />
      {showLabel && <span className="font-bold">{saved ? 'सहेजा' : 'सहेजें'}</span>}
    </button>
  );
}

interface QuickShareButtonProps {
  title: string;
  href: string;
  thumbnailUrl?: string | null;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export function QuickShareButton({
  title,
  href,
  thumbnailUrl,
  size = 'sm',
  showLabel = false,
  className = '',
}: QuickShareButtonProps) {
  const [open, setOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const getFullUrl = () => {
    if (href.startsWith('http')) return href;
    if (typeof window !== 'undefined') return `${window.location.origin}${href}`;
    return `https://khabarcut.in${href}`;
  };

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  };

  const handleCopy = async () => {
    const targetUrl = getFullUrl();
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    const targetUrl = getFullUrl();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text: title, url: targetUrl });
        setOpen(false);
        return;
      } catch {
        // User dismissed or unsupported — fall back to copy
      }
    }
    await handleCopy();
  };

  const fullUrl = open ? getFullUrl() : href;
  const dim = size === 'md' ? 'h-9 px-3 text-xs gap-1.5' : 'h-7 px-2 text-[11px] gap-1';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="खबर शेयर करें"
        className={`inline-flex items-center justify-center rounded-lg border bg-white/95 border-[#E2E6ED] text-[#64748B] hover:border-[#D71920] hover:text-[#D71920] transition-colors cursor-pointer shrink-0 ${dim} ${className}`}
      >
        <Share2 className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} strokeWidth={2.2} />
        {showLabel && <span className="font-bold">शेयर</span>}
      </button>

      {open && (
        <Portal lockScroll onEscape={() => setOpen(false)}>
          <ModernSharePanel
            title={title}
            shareUrl={fullUrl}
            thumbnailUrl={thumbnailUrl}
            eyebrow="Khabar Cut"
            copied={copied}
            onCopyLink={() => void handleCopy()}
            onNativeShare={() => void handleNativeShare()}
            onClose={() => setOpen(false)}
          />
        </Portal>
      )}
    </>
  );
}
