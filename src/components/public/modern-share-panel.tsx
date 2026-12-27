'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  X,
  Copy,
  Check,
  MessageSquareText,
  Mail,
  Share2,
  ArrowUpRight,
  BadgeCheck,
} from 'lucide-react';

interface ModernSharePanelProps {
  title: string;
  shareUrl: string;
  thumbnailUrl?: string | null;
  eyebrow?: string;
  copied: boolean;
  onCopyLink: () => void;
  onNativeShare?: () => void;
  articleHref?: string | null;
  articleLabel?: string;
  onClose: () => void;
}

function WhatsAppLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 fill-white" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.82 14.01c-.24.68-1.41 1.31-1.95 1.39-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.37-.14-.19-1.18-1.57-1.18-2.99 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.3-.13.6.17.29.76 1.25 1.63 2.02 1.12.99 2.06 1.3 2.35 1.45.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
    </svg>
  );
}

function TelegramLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 fill-white -ml-0.5" aria-hidden="true">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
    </svg>
  );
}

function FacebookLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 fill-white" aria-hidden="true">
      <path d="M13.5 21v-7.5h2.5l.5-3h-3V8.75c0-.87.28-1.5 1.56-1.5H16.6V4.54c-.27-.04-1.2-.12-2.28-.12-2.26 0-3.82 1.38-3.82 3.92V10.5H8v3h2.5V21h3z" />
    </svg>
  );
}

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function ModernSharePanel({
  title,
  shareUrl,
  thumbnailUrl,
  eyebrow = 'Khabar Cut',
  copied,
  onCopyLink,
  onNativeShare,
  articleHref,
  articleLabel = 'पूरी खबर पढ़ें',
  onClose,
}: ModernSharePanelProps) {
  const shareText = `${title}\n${shareUrl}`;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);
  const encodedText = encodeURIComponent(`${title} — ${shareUrl}`);

  const appItems: Array<{
    key: string;
    label: string;
    bg: string;
    icon: React.ReactNode;
    href?: string;
    onClick?: () => void;
    external?: boolean;
  }> = [
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      bg: 'bg-[#25D366] shadow-[0_6px_16px_-4px_rgba(37,211,102,0.55)]',
      icon: <WhatsAppLogo />,
      href: `https://wa.me/?text=${encodedText}`,
      external: true,
    },
    {
      key: 'telegram',
      label: 'Telegram',
      bg: 'bg-[#229ED9] shadow-[0_6px_16px_-4px_rgba(34,158,217,0.55)]',
      icon: <TelegramLogo />,
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
      external: true,
    },
    {
      key: 'facebook',
      label: 'Facebook',
      bg: 'bg-[#1877F2] shadow-[0_6px_16px_-4px_rgba(24,119,242,0.55)]',
      icon: <FacebookLogo />,
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      external: true,
    },
    {
      key: 'x',
      label: 'X',
      bg: 'bg-[#111827] shadow-[0_6px_16px_-4px_rgba(17,24,39,0.45)]',
      icon: <XLogo />,
      href: `https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`,
      external: true,
    },
    {
      key: 'sms',
      label: 'SMS',
      bg: 'bg-emerald-600 shadow-[0_6px_16px_-4px_rgba(5,150,105,0.45)]',
      icon: <MessageSquareText className="w-5.5 h-5.5 text-white" />,
      href: `sms:?body=${encodeURIComponent(shareText)}`,
    },
    {
      key: 'email',
      label: 'ईमेल',
      bg: 'bg-[#D71920] shadow-[0_6px_16px_-4px_rgba(215,25,32,0.45)]',
      icon: <Mail className="w-5.5 h-5.5 text-white" />,
      href: `mailto:?subject=${encodedTitle}&body=${encodeURIComponent(shareText)}`,
    },
    {
      key: 'copy',
      label: copied ? 'कॉपी हुआ' : 'कॉपी लिंक',
      bg: copied
        ? 'bg-emerald-600 shadow-[0_6px_16px_-4px_rgba(5,150,105,0.45)]'
        : 'bg-slate-800 shadow-[0_6px_16px_-4px_rgba(30,41,59,0.35)]',
      icon: copied ? (
        <Check className="w-5.5 h-5.5 text-white" />
      ) : (
        <Copy className="w-5.5 h-5.5 text-white" />
      ),
      onClick: onCopyLink,
    },
    {
      key: 'more',
      label: 'अन्य ऐप्स',
      bg: 'bg-gradient-to-br from-[#D71920] to-[#AE1218] shadow-[0_6px_16px_-4px_rgba(215,25,32,0.45)]',
      icon: <Share2 className="w-5.5 h-5.5 text-white" />,
      onClick: onNativeShare || onCopyLink,
    },
  ];

  const handleFallbackNative = () => {
    if (onNativeShare) {
      onNativeShare();
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      void navigator.share({ title, text: title, url: shareUrl }).catch(() => {});
      return;
    }
    onCopyLink();
  };

  return (
    <div
      className="fixed inset-0 z-[9500] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="शेयर करें"
    >
      <div
        className="w-full sm:max-w-[430px] rounded-t-[28px] sm:rounded-[28px] bg-white text-[#171A21] border border-slate-200/90 shadow-[0_24px_80px_-16px_rgba(15,23,42,0.35)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] space-y-4 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle + Header */}
        <div className="flex flex-col items-center relative">
          <span className="sm:hidden w-10 h-1 rounded-full bg-slate-300 mb-3" />
          <div className="w-full flex items-center justify-between gap-3">
            <h3 className="text-[15px] font-black text-[#171A21] tracking-tight">
              शेयर करें
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="बंद करें"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-50 hover:text-[#D71920] text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Branded Preview Card */}
        <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#F7F8FA] border border-slate-200/80">
          <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-900 shrink-0">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={title}
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src="/logo.png"
                alt="Khabar Cut"
                className="w-full h-full object-contain bg-white p-1.5"
              />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1">
              <img src="/logo.png" alt="" className="w-3.5 h-3.5 object-contain shrink-0" />
              <span className="text-[10.5px] font-black text-[#D71920] truncate">
                {eyebrow}
              </span>
              <BadgeCheck className="w-3 h-3 text-sky-500 shrink-0" />
              <span className="text-[10px] text-slate-400 font-semibold shrink-0">
                · khabarcut.in
              </span>
            </div>
            <p className="text-xs font-extrabold text-[#171A21] line-clamp-2 leading-snug">
              {title}
            </p>
          </div>
        </div>

        {/* Authentic Branded Apps Grid (4×2) */}
        <div className="grid grid-cols-4 gap-y-4 gap-x-2 pt-1">
          {appItems.map((item) => {
            const tile = (
              <>
                <span
                  className={`w-13 h-13 rounded-2xl flex items-center justify-center transition-transform duration-150 group-hover:scale-105 group-active:scale-95 ${item.bg}`}
                >
                  {item.icon}
                </span>
                <span className="text-[11px] font-bold text-[#171A21] text-center leading-tight line-clamp-1">
                  {item.label}
                </span>
              </>
            );

            if (item.href) {
              return (
                <a
                  key={item.key}
                  href={item.href}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener noreferrer' : undefined}
                  onClick={onClose}
                  className="group flex flex-col items-center gap-1.5"
                >
                  {tile}
                </a>
              );
            }

            return (
              <button
                key={item.key}
                type="button"
                onClick={item.key === 'more' ? handleFallbackNative : item.onClick}
                className="group flex flex-col items-center gap-1.5 cursor-pointer"
              >
                {tile}
              </button>
            );
          })}
        </div>

        {/* Modern Copy Link Input Bar */}
        <div className="flex items-center gap-2 p-1.5 pl-3.5 rounded-full bg-[#F7F8FA] border border-slate-200 focus-within:border-[#D71920]/60 transition-colors">
          <input
            type="text"
            readOnly
            value={shareUrl}
            aria-label="शेयर लिंक"
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 bg-transparent text-[11.5px] font-semibold text-slate-600 outline-none truncate"
          />
          <button
            type="button"
            onClick={onCopyLink}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer shrink-0 active:scale-95 ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-[#D71920] hover:bg-[#AE1218] text-white'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'कॉपी हुआ' : 'कॉपी'}</span>
          </button>
        </div>

        {articleHref && (
          <Link
            href={articleHref}
            onClick={onClose}
            className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-2xl border border-red-200 bg-red-50 text-[#D71920] text-xs font-extrabold hover:bg-red-100/70 transition-colors"
          >
            {articleLabel} <ArrowUpRight className="w-4 h-4" />
          </Link>
        )}
      </div>
    </div>
  );
}
