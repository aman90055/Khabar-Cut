'use client';

import * as React from 'react';
import {
  Minus,
  Plus,
  RotateCcw,
  Copy,
  Check,
  Printer,
  Share2,
  MessageSquare,
  ArrowUp,
} from 'lucide-react';
import { AudioBriefingButton } from '@/components/public/audio-briefing-button';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import type { ReaderArticleItem } from '@/lib/reader-store';

interface ArticleReaderShellProps {
  title: string;
  canonicalUrl: string;
  audioItems?: string[];
  articleMeta?: Omit<ReaderArticleItem, 'timestamp'>;
  children: React.ReactNode;
}

const FONT_STEPS = [15, 17, 19, 21];
const FONT_STORAGE_KEY = 'kc_reader_font_idx';

export function ArticleReaderShell({
  title,
  canonicalUrl,
  audioItems,
  articleMeta,
  children,
}: ArticleReaderShellProps) {
  const [progress, setProgress] = React.useState(0);
  const [fontIdx, setFontIdx] = React.useState(1); // default 17px (comfortable Hindi reading)
  const [copied, setCopied] = React.useState(false);
  const contentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(FONT_STORAGE_KEY);
        if (saved !== null) {
          const parsed = Number(saved);
          if (Number.isInteger(parsed) && parsed >= 0 && parsed < FONT_STEPS.length) {
            setFontIdx(parsed);
          }
        }
      } catch {}
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  const updateFontIdx = (next: number) => {
    const clamped = Math.max(0, Math.min(FONT_STEPS.length - 1, next));
    setFontIdx(clamped);
    try {
      window.localStorage.setItem(FONT_STORAGE_KEY, String(clamped));
    } catch {}
  };

  React.useEffect(() => {
    const onScroll = () => {
      const el = contentRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = Math.max(1, el.offsetHeight - window.innerHeight * 0.5);
      const passed = Math.max(0, -rect.top + window.innerHeight * 0.25);
      setProgress(Math.min(100, Math.round((passed / total) * 100)));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const fontSize = FONT_STEPS[fontIdx];
  const showFloatingMobileBar = progress >= 10 && progress < 96;

  return (
    <div className="space-y-5">
      {/* Scroll Reading Progress Bar */}
      <div
        className="no-print fixed top-0 left-0 right-0 h-[3px] z-[260] bg-transparent pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full bg-[#D71920] transition-[width] duration-100 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Reader Utility Controls (Font size, Audio, Bookmark, Share, Copy link, Print, Comments) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45]">
        {/* Font Size Switcher + Listen Pill */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5" role="group" aria-label="फ़ॉन्ट साइज़ बदलें">
            <span className="text-[11px] font-bold text-[#727B89] dark:text-slate-400 mr-0.5 hidden sm:inline">
              अक्षर:
            </span>
            <button
              type="button"
              disabled={fontIdx === 0}
              onClick={() => updateFontIdx(fontIdx - 1)}
              aria-label="अक्षर छोटा करें"
              className="w-7 h-7 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] flex items-center justify-center text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-extrabold text-[#101A2C] dark:text-white w-9 text-center tabular-nums">
              {fontSize}px
            </span>
            <button
              type="button"
              disabled={fontIdx === FONT_STEPS.length - 1}
              onClick={() => updateFontIdx(fontIdx + 1)}
              aria-label="अक्षर बड़ा करें"
              className="w-7 h-7 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] flex items-center justify-center text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {fontIdx !== 1 && (
              <button
                type="button"
                onClick={() => updateFontIdx(1)}
                aria-label="डिफ़ॉल्ट फ़ॉन्ट"
                className="p-1.5 rounded-lg text-[#727B89] hover:text-[#D71920] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {audioItems && audioItems.length > 0 && (
            <AudioBriefingButton variant="pill" label="खबर सुनें" items={audioItems} />
          )}
        </div>

        {/* Bookmark / Share / Copy / Print / Comments */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {articleMeta && <BookmarkButton article={articleMeta} showLabel />}

          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${title} — ${canonicalUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition-colors"
            aria-label="WhatsApp पर शेयर करें"
          >
            <Share2 className="w-3 h-3" />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>

          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(canonicalUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg bg-[#D71920] hover:bg-[#D71920] text-white text-[11px] font-bold transition-colors"
            aria-label="X पर शेयर करें"
          >
            X
          </a>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] hover:text-[#D71920] text-[11px] font-bold cursor-pointer transition-colors"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
            <span>{copied ? 'कॉपी' : 'लिंक'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] text-[11px] font-bold cursor-pointer transition-colors"
            aria-label="आर्टिकल प्रिंट करें"
          >
            <Printer className="w-3 h-3" />
            <span className="hidden sm:inline">प्रिंट</span>
          </button>

          <a
            href="#comments"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] text-[11px] font-bold transition-colors"
          >
            <MessageSquare className="w-3 h-3" />
            <span className="hidden md:inline">टिप्पणी</span>
          </a>
        </div>
      </div>

      {/* Controlled Typography Body Wrapper */}
      <div
        ref={contentRef}
        className="article-body-content"
        style={{ fontSize: `${fontSize}px`, lineHeight: 1.85 }}
      >
        {children}
      </div>

      {/* Floating Compact Mobile Reader Action Pill (sits cleanly above MobileBottomNav, no overlap) */}
      {showFloatingMobileBar && (
        <div
          className="no-print lg:hidden fixed left-1/2 -translate-x-1/2 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[250] max-w-[calc(100%-24px)]"
          role="toolbar"
          aria-label="रीडर त्वरित एक्शन"
        >
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 dark:bg-[#0D1526]/95 backdrop-blur-md border border-[#E2E6ED] dark:border-[#24344F] shadow-[0_8px_28px_rgba(16,26,44,0.18)]">
            <span className="px-2 py-0.5 rounded-full bg-[#D71920]/10 text-[#D71920] text-[10px] font-black tabular-nums shrink-0">
              {progress}%
            </span>
            {articleMeta && (
              <BookmarkButton
                article={articleMeta}
                size="sm"
                className="rounded-full"
              />
            )}
            <QuickShareButton
              title={title}
              href={canonicalUrl}
              size="sm"
              className="rounded-full"
            />
            <a
              href="#comments"
              aria-label="टिप्पणियों पर जाएं"
              className="inline-flex items-center justify-center h-7 px-2 rounded-full border border-[#E2E6ED] dark:border-[#1F2D45] bg-white/90 dark:bg-[#101A2C]/90 text-[#727B89] dark:text-slate-300 hover:border-[#D71920] hover:text-[#D71920] transition-colors shrink-0"
            >
              <MessageSquare className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="शीर्ष पर जाएं"
              className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-[#D71920] dark:bg-white/15 text-white hover:bg-[#D71920] transition-colors cursor-pointer shrink-0"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
