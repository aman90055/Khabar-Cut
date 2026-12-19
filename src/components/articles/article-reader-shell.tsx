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
} from 'lucide-react';
import { toast } from 'sonner';

interface ArticleReaderShellProps {
  title: string;
  canonicalUrl: string;
  children: React.ReactNode;
}

const FONT_STEPS = [15, 17, 19, 21];

export function ArticleReaderShell({
  title,
  canonicalUrl,
  children,
}: ArticleReaderShellProps) {
  const [progress, setProgress] = React.useState(0);
  const [fontIdx, setFontIdx] = React.useState(1); // default 17px (comfortable Hindi reading)
  const [copied, setCopied] = React.useState(false);
  const contentRef = React.useRef<HTMLDivElement>(null);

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
      toast.success('आर्टिकल लिंक कॉपी हो गया!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('लिंक कॉपी नहीं हो सका');
    }
  };

  const fontSize = FONT_STEPS[fontIdx];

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

      {/* Reader Utility Controls (Font size, Copy link, Share, Print, Comments) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45]">
        {/* Font Size Switcher */}
        <div className="flex items-center gap-1.5" role="group" aria-label="फ़ॉन्ट साइज़ बदलें">
          <span className="text-[11px] font-bold text-[#727B89] dark:text-slate-400 mr-1 hidden sm:inline">
            अक्षर:
          </span>
          <button
            type="button"
            disabled={fontIdx === 0}
            onClick={() => setFontIdx((i) => Math.max(0, i - 1))}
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
            onClick={() => setFontIdx((i) => Math.min(FONT_STEPS.length - 1, i + 1))}
            aria-label="अक्षर बड़ा करें"
            className="w-7 h-7 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] flex items-center justify-center text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          {fontIdx !== 1 && (
            <button
              type="button"
              onClick={() => setFontIdx(1)}
              aria-label="डिफ़ॉल्ट फ़ॉन्ट"
              className="p-1.5 rounded-lg text-[#727B89] hover:text-[#D71920] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Share / Copy / Print / Comments */}
        <div className="flex items-center gap-1.5 flex-wrap">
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
            className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg bg-[#101A2C] hover:bg-[#1B2A44] text-white text-[11px] font-bold transition-colors"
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
    </div>
  );
}
