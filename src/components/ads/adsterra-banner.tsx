'use client';

import * as React from 'react';
import Link from 'next/link';

export type AdsterraVariant = '320x50' | '300x250' | '728x90';

interface UnitConfig {
  key: string;
  width: number;
  height: number;
  scriptSrc: string;
}

const ADSTERRA_UNITS: Record<AdsterraVariant, UnitConfig> = {
  '320x50': {
    key: '33f45b26a9e9795d90313cadcf55bf1e',
    width: 320,
    height: 50,
    scriptSrc: 'https://bauval.org/22/33f45b26a9e9795d90313cadcf55bf1e',
  },
  '300x250': {
    key: 'ee66068aca5e5c9e4d63f59bc023e009',
    width: 300,
    height: 250,
    scriptSrc: 'https://bauval.org/22/ee66068aca5e5c9e4d63f59bc023e009',
  },
  '728x90': {
    key: '4a2936e5444e0dd01e43b0de26c6782a',
    width: 728,
    height: 90,
    scriptSrc: 'https://bauval.org/22/4a2936e5444e0dd01e43b0de26c6782a',
  },
};

function buildBannerHtml(unit: UnitConfig): string {
  const optionsJson = JSON.stringify({
    key: unit.key,
    format: 'iframe',
    height: unit.height,
    width: unit.width,
    params: {},
  });
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer-when-downgrade"><base target="_blank"><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent;display:flex;align-items:center;justify-content:center;width:100%;height:100%;}</style></head><body><script type="text/javascript">window.atOptions=${optionsJson};</script><script type="text/javascript" data-cfasync="false" src="${unit.scriptSrc}"></script></body></html>`;
}

function subscribeDesktop(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(min-width: 768px)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getIsDesktopSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(min-width: 768px)').matches;
}

interface AdsterraBannerProps {
  variant?: AdsterraVariant;
  className?: string;
}

/**
 * Renders each Adsterra iframe unit inside its own same-origin iframe window
 * so `window.atOptions` never collides across banners AND the real khabarcut.in
 * origin/referrer is preserved (opaque srcDoc sandboxes cause Adsterra to return blank).
 */
export function AdsterraBanner({
  variant = '300x250',
  className = '',
}: AdsterraBannerProps) {
  const iframeRef = React.useRef<HTMLIFrameElement>(null);
  const unit = ADSTERRA_UNITS[variant];
  const disabled =
    process.env.NEXT_PUBLIC_ENABLE_ADSTERRA !== 'true' ||
    process.env.NEXT_PUBLIC_DISABLE_ADSTERRA === 'true';

  React.useEffect(() => {
    if (disabled) return;
    const iframe = iframeRef.current;
    if (!iframe) return;

    try {
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return;
      doc.open();
      doc.write(buildBannerHtml(unit));
      doc.close();
    } catch {
      // Fallback safely if browser blocks iframe document access
    }
  }, [disabled, unit]);

  if (disabled) {
    return null;
  }

  return (
    <div
      className={`no-print flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0D1526]/80 px-3 py-3 text-center overflow-hidden max-w-full ${className}`}
      aria-label="Advertisement"
    >
      <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400 mb-2">
        Advertisement
      </span>
      <div
        className="flex items-center justify-center overflow-hidden rounded-lg bg-slate-100/60 dark:bg-white/[0.03] max-w-full"
        style={{ width: unit.width, height: unit.height }}
      >
        <iframe
          key={variant}
          ref={iframeRef}
          title={`Khabar Cut Advertisement ${variant}`}
          width={unit.width}
          height={unit.height}
          loading="eager"
          scrolling="no"
          referrerPolicy="no-referrer-when-downgrade"
          className="border-0 overflow-hidden bg-transparent"
          style={{ width: unit.width, height: unit.height }}
        />
      </div>
      <Link
        href="/advertise"
        prefetch={false}
        className="mt-2 text-[10px] font-semibold text-slate-400 hover:text-[#D71920] transition-colors"
      >
        Khabar Cut पर विज्ञापन दें • Advertise With Us
      </Link>
    </div>
  );
}

/**
 * Loads only ONE iframe per device: 728x90 on desktop (>=768px), 320x50 on mobile.
 */
export function ResponsiveAdsterraLeaderboard({
  className = '',
}: {
  className?: string;
}) {
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const isDesktop = React.useSyncExternalStore(
    subscribeDesktop,
    getIsDesktopSnapshot,
    () => true
  );

  if (!mounted) {
    return (
      <div
        className={`no-print flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0D1526]/80 px-3 py-3 text-center overflow-hidden max-w-full min-h-[108px] ${className}`}
        aria-label="Advertisement"
      >
        <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">
          Advertisement
        </span>
      </div>
    );
  }

  return (
    <AdsterraBanner
      variant={isDesktop ? '728x90' : '320x50'}
      className={className}
    />
  );
}

const NATIVE_KEY = 'c3e0228be88257e48b688bb0a92559be';
const NATIVE_SRC = `https://bauval.org/21/${NATIVE_KEY}`;

/**
 * Official Adsterra Native Banner integration directly inside the host DOM
 * so Adsterra reads the verified khabarcut.in domain and auto-sizes properly.
 */
export function AdsterraNativeBanner({
  className = '',
}: {
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const disabled =
    process.env.NEXT_PUBLIC_ENABLE_ADSTERRA !== 'true' ||
    process.env.NEXT_PUBLIC_DISABLE_ADSTERRA === 'true';

  React.useEffect(() => {
    if (disabled) return;
    const container = containerRef.current;
    if (!container) return;

    // Avoid duplicate script injection across client navigations
    const existingScript = document.querySelector(
      `script[data-kc-adsterra-native="${NATIVE_KEY}"]`
    );
    if (existingScript) {
      existingScript.remove();
    }
    container.innerHTML = '';

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.setAttribute('data-kc-adsterra-native', NATIVE_KEY);
    script.src = NATIVE_SRC;
    container.parentElement?.appendChild(script);

    return () => {
      script.remove();
    };
  }, [disabled]);

  if (disabled) {
    return null;
  }

  return (
    <div
      className={`no-print w-full rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0D1526]/80 p-3 sm:p-4 overflow-hidden ${className}`}
      aria-label="Sponsored Content"
    >
      <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400 mb-2 text-center">
        Advertisement
      </p>
      <div
        ref={containerRef}
        id={`container-${NATIVE_KEY}`}
        className="w-full min-h-[120px]"
      />
    </div>
  );
}
