'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { siteConfig } from '@/config/site';

const DISMISS_KEY = 'kc_wa_pill_dismissed_v1';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function WhatsAppIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="16" cy="16" r="16" fill="#25D366" />
      <path
        d="M23.2 8.8A10.1 10.1 0 0 0 7.3 20.9L6 26l5.2-1.3A10.1 10.1 0 0 0 26 16a10 10 0 0 0-2.8-7.2Zm-7.2 15.6a8.4 8.4 0 0 1-4.3-1.2l-.3-.2-3.1.8.8-3-.2-.3a8.4 8.4 0 1 1 7.1 3.9Zm4.6-6.3c-.3-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.3-.7.8-.8 1-.1.2-.3.2-.5.1a6.9 6.9 0 0 1-2-1.3 7.6 7.6 0 0 1-1.4-1.7c-.2-.2 0-.4.1-.5l.4-.4.2-.4c.1-.2 0-.3 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.1s.9 2.5 1 2.6c.1.2 1.8 2.8 4.4 3.9.6.3 1.1.4 1.5.5.6.2 1.2.2 1.6.1.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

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
        className={`lg:hidden fixed right-3 bottom-[76px] z-30 inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#101A2C] border-2 border-[#25D366] shadow-lg shadow-black/15 pl-2 pr-1.5 py-1.5 ${className}`}
        role="region"
        aria-label="WhatsApp Channel"
      >
        <a
          href={siteConfig.social.whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-[11.5px] font-extrabold text-[#101A2C] dark:text-white whitespace-nowrap"
        >
          <WhatsAppIcon className="w-5 h-5 shrink-0" />
          Follow Khabar Cut WhatsApp Channel
        </a>
        <button
          type="button"
          onClick={dismiss}
          aria-label="बंद करें"
          className="h-5 w-5 rounded-full inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div className={`flex justify-center ${className}`}>
      <a
        href={siteConfig.social.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className="group inline-flex items-center justify-center gap-3 rounded-full bg-white dark:bg-[#101A2C] border-2 border-[#25D366] hover:bg-[#25D366]/5 dark:hover:bg-[#25D366]/10 px-5 sm:px-7 py-2.5 sm:py-3 shadow-sm hover:shadow-md transition-all max-w-full"
      >
        <WhatsAppIcon className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 transition-transform group-hover:scale-105" />
        <span className="text-sm sm:text-[16px] font-extrabold tracking-tight text-[#101A2C] dark:text-white whitespace-nowrap truncate">
          Follow Khabar Cut WhatsApp Channel
        </span>
      </a>
    </div>
  );
}
