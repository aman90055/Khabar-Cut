'use client';

import * as React from 'react';
import { MessageCircle, ArrowUpRight, X } from 'lucide-react';
import { siteConfig } from '@/config/site';

const DISMISS_KEY = 'kc_wa_pill_dismissed_v1';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface WhatsappChannelBannerProps {
  variant?: 'card' | 'floating';
  className?: string;
}

export function WhatsappChannelBanner({
  variant = 'card',
  className = '',
}: WhatsappChannelBannerProps) {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    if (variant !== 'floating') return;
    try {
      const raw = window.localStorage.getItem(DISMISS_KEY);
      if (raw) {
        const ts = Number(raw);
        if (Number.isFinite(ts) && Date.now() - ts < DISMISS_TTL_MS) {
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    const timer = setTimeout(() => setVisible(true), 2500);
    return () => clearTimeout(timer);
  }, [variant]);

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  if (variant === 'floating') {
    if (!visible) return null;
    return (
      <div
        className={`lg:hidden fixed right-3 bottom-[76px] z-30 flex items-center gap-1 rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-950/30 border border-emerald-400/40 pl-3 pr-1.5 py-1.5 ${className}`}
        role="region"
        aria-label="WhatsApp Channel"
      >
        <a
          href={siteConfig.social.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold whitespace-nowrap"
        >
          <MessageCircle className="w-3.5 h-3.5 shrink-0 fill-current" />
          WhatsApp चैनल से जुड़ें
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label="बंद करें"
          className="h-6 w-6 rounded-full inline-flex items-center justify-center hover:bg-emerald-700/80 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 bg-gradient-to-r from-emerald-50 via-white to-emerald-50/70 dark:from-[#0B1F1B] dark:via-[#0D1A22] dark:to-[#0B1F1B] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${className}`}
    >
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
        <div className="h-11 w-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
          <MessageCircle className="w-5 h-5 fill-current" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <span className="inline-block text-[10px] font-black uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">
            Official WhatsApp Channel
          </span>
          <h3 className="text-[15px] sm:text-base font-extrabold text-[#101A2C] dark:text-white leading-snug">
            ताज़ा और ब्रेकिंग खबरें सीधे अपने WhatsApp पर पाएँ
          </h3>
          <p className="text-xs text-[#556070] dark:text-slate-300 leading-relaxed">
            झारखंड, बिहार, UP और देश की सत्यापित खबरों का तेज़ अपडेट — बिल्कुल मुफ्त, बिना स्पैम।
          </p>
        </div>
      </div>
      <a
        href={siteConfig.social.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors shadow-sm"
      >
        चैनल फॉलो करें
        <ArrowUpRight className="w-3.5 h-3.5" />
      </a>
    </div>
  );
}
