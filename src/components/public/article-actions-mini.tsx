'use client';

import * as React from 'react';
import { Bookmark, Share2, Check, Copy, X } from 'lucide-react';
import { toast } from 'sonner';
import { Portal } from '@/components/ui/portal';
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
    toast.success(result.saved ? 'खबर सहेजी गई (Saved)' : 'सहेजी सूची से हटाया गया');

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
          ? 'bg-[#C8A45D]/15 border-[#C8A45D] text-[#8F6F2C] dark:text-[#DEC285]'
          : 'bg-white/90 dark:bg-[#101A2C]/90 border-[#E2E6ED] dark:border-[#1F2D45] text-[#727B89] dark:text-slate-300 hover:border-[#D71920] hover:text-[#D71920]'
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
  size?: 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export function QuickShareButton({
  title,
  href,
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

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const fullUrl = getFullUrl();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && window.innerWidth < 768) {
      try {
        await navigator.share({ title, url: fullUrl });
        return;
      } catch {
        // Fallback to modal menu
      }
    }
    setOpen(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getFullUrl());
      setCopied(true);
      toast.success('लिंक कॉपी हो गया!');
      setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 900);
    } catch {
      toast.error('लिंक कॉपी नहीं हो सका');
    }
  };

  const fullUrl = open ? getFullUrl() : href;
  const dim = size === 'md' ? 'h-9 px-3 text-xs gap-1.5' : 'h-7 px-2 text-[11px] gap-1';

  return (
    <>
      <button
        type="button"
        onClick={(e) => void handleClick(e)}
        aria-label="खबर शेयर करें"
        className={`inline-flex items-center justify-center rounded-lg border bg-white/90 dark:bg-[#101A2C]/90 border-[#E2E6ED] dark:border-[#1F2D45] text-[#727B89] dark:text-slate-300 hover:border-[#101A2C] hover:text-[#101A2C] dark:hover:border-[#C8A45D] dark:hover:text-[#DEC285] transition-colors cursor-pointer shrink-0 ${dim} ${className}`}
      >
        <Share2 className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} />
        {showLabel && <span className="font-bold">शेयर</span>}
      </button>

      {open && (
        <Portal lockScroll onEscape={() => setOpen(false)}>
          <div
            className="fixed inset-0 z-[9500] bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0D1526] border border-[#E2E6ED] dark:border-[#1F2D45] shadow-2xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#D71920]">
                    Share Story
                  </p>
                  <p className="text-sm font-bold text-[#101A2C] dark:text-white line-clamp-2 mt-0.5">
                    {title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="बंद करें"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${title} — ${fullUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(fullUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#101A2C] hover:bg-[#1B2A44] text-white text-xs font-bold transition-colors"
                >
                  X (Twitter)
                </a>
              </div>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#E2E6ED] dark:border-[#24344F] bg-[#F7F8FA] dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 hover:border-[#D71920] text-xs font-bold transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'लिंक कॉपी हो गया!' : 'लिंक कॉपी करें'}
              </button>
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}
