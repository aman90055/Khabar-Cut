'use client';

import { useEffect, useRef } from 'react';
import {
  AdsterraBanner,
  ResponsiveAdsterraLeaderboard,
  AdsterraNativeBanner,
} from './adsterra-banner';

interface GoogleAdProps {
  adSlot: string;
  adFormat?: 'auto' | 'horizontal' | 'vertical' | 'rectangle' | 'fluid' | 'autorelaxed';
  adLayout?: string;
  adLayoutKey?: string;
  style?: React.CSSProperties;
  className?: string;
  fullWidthResponsive?: boolean;
}

declare global {
  interface Window {
    adsbygoogle: unknown[];
  }
}

const RAW_ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim();
const ADSENSE_CLIENT =
  RAW_ADSENSE_CLIENT &&
  RAW_ADSENSE_CLIENT !== 'ca-pub-XXXXXXXXXXXXXXXX' &&
  RAW_ADSENSE_CLIENT.startsWith('ca-pub-')
    ? RAW_ADSENSE_CLIENT
    : 'ca-pub-4830449684268109';

const PLACEHOLDER_SLOTS = new Set([
  '1234567890',
  '0987654321',
  '1122334455',
  '9988776655',
  '',
]);

// Adsterra stays OFF by default (AdSense-safe mode; removes bauval.org / boroka.org clutter).
// Set NEXT_PUBLIC_ENABLE_ADSTERRA=true ONLY after you intentionally want Adsterra fallbacks.
const ENABLE_ADSTERRA =
  process.env.NEXT_PUBLIC_ENABLE_ADSTERRA === 'true' &&
  process.env.NEXT_PUBLIC_DISABLE_ADSTERRA !== 'true';

export function GoogleAd({
  adSlot,
  adFormat = 'auto',
  adLayout,
  adLayoutKey,
  style,
  className = '',
  fullWidthResponsive = true,
}: GoogleAdProps) {
  const adRef = useRef<HTMLModElement>(null);
  const initialized = useRef(false);
  const hasRealSlot = Boolean(adSlot && !PLACEHOLDER_SLOTS.has(adSlot));

  useEffect(() => {
    if (!hasRealSlot || initialized.current) return;
    initialized.current = true;
    try {
      if (typeof window !== 'undefined') {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      }
    } catch {
      // Silently handle ad errors
    }
  }, [hasRealSlot]);

  if (!hasRealSlot) {
    if (ENABLE_ADSTERRA) {
      if (adFormat === 'horizontal') {
        return <ResponsiveAdsterraLeaderboard className={className} />;
      }
      if (adFormat === 'autorelaxed') {
        return <AdsterraNativeBanner className={className} />;
      }
      return <AdsterraBanner variant="300x250" className={className} />;
    }
    // Clean empty render during AdSense Review / Auto Ads (no dummy 400 errors)
    return null;
  }

  return (
    <div className={`ad-container no-print ${className}`} aria-label="Advertisement">
      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest text-center mb-1">
        Advertisement
      </p>
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: 'block', ...style }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={adSlot}
        data-ad-format={adFormat}
        data-full-width-responsive={fullWidthResponsive ? 'true' : 'false'}
        {...(adLayout ? { 'data-ad-layout': adLayout } : {})}
        {...(adLayoutKey ? { 'data-ad-layout-key': adLayoutKey } : {})}
      />
    </div>
  );
}

// Pre-configured ad units (replace env vars or slot IDs after AdSense approval)
export function InArticleAd() {
  return (
    <GoogleAd
      adSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE || ''}
      adFormat="fluid"
      adLayout="in-article"
      className="my-8"
      style={{ minHeight: '250px' }}
    />
  );
}

export function SidebarAd() {
  return (
    <GoogleAd
      adSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR || ''}
      adFormat="auto"
      className="sticky-ad"
      style={{ minHeight: '250px', minWidth: '300px' }}
    />
  );
}

export function HeaderBannerAd() {
  return (
    <GoogleAd
      adSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HEADER || ''}
      adFormat="horizontal"
      className="w-full"
      style={{ minHeight: '90px' }}
    />
  );
}

export function MultiplexAd() {
  return (
    <GoogleAd
      adSlot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_MULTIPLEX || ''}
      adFormat="autorelaxed"
      className="my-6"
    />
  );
}
