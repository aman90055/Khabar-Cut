'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, Megaphone } from 'lucide-react';
import { GoogleAd } from '@/components/ads/google-ad';
import { AdsterraBanner } from '@/components/ads/adsterra-banner';
import type { ReelAdItem } from '@/lib/db/reel-ads';

interface ReelDirectAdSlideProps {
  ad: ReelAdItem;
  isActive: boolean;
  isMuted: boolean;
  onSkip?: () => void;
}

export function ReelDirectAdSlide({
  ad,
  isActive,
  isMuted,
  onSkip,
}: ReelDirectAdSlideProps) {
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const trackedRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (isActive) {
      vid.muted = isMuted;
      vid.play().catch(() => {
        vid.muted = true;
        vid.play().catch(() => {});
      });
    } else {
      vid.pause();
      vid.currentTime = 0;
    }
  }, [isActive, isMuted]);

  React.useEffect(() => {
    if (!isActive || trackedRef.current) return;
    trackedRef.current = true;
    fetch('/api/reels/ads/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adId: ad.id, action: 'impression' }),
    }).catch(() => {});
  }, [isActive, ad.id]);

  const handleClick = () => {
    fetch('/api/reels/ads/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ adId: ad.id, action: 'click' }),
    }).catch(() => {});
  };

  return (
    <div className="w-full h-full snap-start snap-always relative bg-slate-950 overflow-hidden">
      {ad.mediaUrl ? (
        ad.mediaType === 'video' ? (
          <video
            ref={videoRef}
            src={ad.mediaUrl}
            playsInline
            loop
            muted={isMuted}
            preload="metadata"
            className="w-full h-full object-cover"
          />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={ad.mediaUrl}
            alt={ad.title}
            className="w-full h-full object-cover"
          />
        )
      ) : (
        <div className="w-full h-full bg-white flex flex-col items-center justify-center p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center mb-3">
            <Megaphone className="w-8 h-8 text-[#D71920]" />
          </div>
          <p className="text-xs font-black uppercase tracking-widest text-[#D71920]">
            Sponsored
          </p>
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/45" />

      {/* Top Sponsored Label + Skip */}
      <div className="absolute top-24 inset-x-3.5 z-20 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 text-[#D71920] text-[10px] font-black uppercase tracking-wider shadow-sm">
          <Megaphone className="w-3 h-3" />
          विज्ञापन • Sponsored
        </span>
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/20 text-white text-[10.5px] font-bold cursor-pointer hover:bg-black/70"
          >
            आगे बढ़ें <ChevronDown className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Bottom Ad Copy + CTA */}
      <div className="absolute bottom-6 inset-x-4 z-20 space-y-3">
        <div className="space-y-1">
          <p className="text-[11px] font-black uppercase tracking-wider text-rose-200 drop-shadow">
            {ad.sponsor}
          </p>
          <h3 className="text-xl font-black text-white leading-snug drop-shadow">
            {ad.title}
          </h3>
          {ad.description && (
            <p className="text-xs text-white/90 leading-relaxed line-clamp-2 drop-shadow">
              {ad.description}
            </p>
          )}
        </div>

        <a
          href={ad.targetUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={handleClick}
          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-[#D71920] hover:bg-[#AE1218] text-white text-sm font-black shadow-xl transition-colors"
        >
          <span>{ad.ctaLabel || 'और जानें'}</span>
          <ArrowUpRight className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}

interface ReelNetworkAdSlideProps {
  adsenseSlot?: string;
  onSkip?: () => void;
}

export function ReelNetworkAdSlide({ adsenseSlot, onSkip }: ReelNetworkAdSlideProps) {
  const hasRealAdsenseSlot = Boolean(adsenseSlot && adsenseSlot.trim().length > 0);

  return (
    <div className="w-full h-full snap-start snap-always relative bg-[#F8F9FB] text-[#171A21] flex flex-col items-center justify-center p-5 text-center">
      <div className="absolute top-24 inset-x-4 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[10px] font-black uppercase tracking-wider">
          Advertisement
        </span>
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[#171A21] text-[10.5px] font-bold hover:border-[#D71920]/40 hover:text-[#D71920] cursor-pointer"
          >
            आगे बढ़ें <ChevronDown className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="w-full max-w-[332px] space-y-4">
        {hasRealAdsenseSlot ? (
          <GoogleAd
            adSlot={adsenseSlot!.trim()}
            adFormat="auto"
            className="w-full"
            style={{ minHeight: '250px' }}
          />
        ) : process.env.NEXT_PUBLIC_ENABLE_ADSTERRA === 'true' &&
          process.env.NEXT_PUBLIC_DISABLE_ADSTERRA !== 'true' ? (
          <AdsterraBanner variant="300x250" className="w-full shadow-sm" />
        ) : null}

        <div className="space-y-1">
          <p className="text-xs font-extrabold text-[#171A21]">
            अपने ब्रांड को Khabar Cut Reels पर दिखाएं
          </p>
          <Link
            href="/advertise"
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D71920] hover:underline"
          >
            विज्ञापन देने के लिए संपर्क करें <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
