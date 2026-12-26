'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Home, Flame, Film, Zap, Compass } from 'lucide-react';
import {
  MOBILE_BOTTOM_NAV,
  getBottomNavActiveIndex,
  type MobileNavRoute,
} from '@/lib/mobile-nav';

const NAV_ICONS: Record<MobileNavRoute['key'], React.ComponentType<{ className?: string }>> = {
  home: Home,
  trending: Flame,
  reels: Film,
  stories: Zap,
  explore: Compass,
};

export function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const swipeRef = React.useRef<{
    x: number;
    y: number;
    t: number;
    moved: boolean;
  } | null>(null);
  const justSwipedRef = React.useRef(false);
  const [scrubShiftPx, setScrubShiftPx] = React.useState(0);

  const activeIndex = getBottomNavActiveIndex(pathname);

  const fireTapHaptic = () => {
    if (typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(8);
    } catch {}
  };

  // Prefetch sibling tabs so bottom-bar thumb swipes feel instant
  React.useEffect(() => {
    if (activeIndex < 0) return;
    if (activeIndex > 0) router.prefetch(MOBILE_BOTTOM_NAV[activeIndex - 1].href);
    if (activeIndex < MOBILE_BOTTOM_NAV.length - 1) {
      router.prefetch(MOBILE_BOTTOM_NAV[activeIndex + 1].href);
    }
  }, [activeIndex, router]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    swipeRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      t: performance.now(),
      moved: false,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    const s = swipeRef.current;
    const touch = e.touches[0];
    if (!s || !touch || activeIndex < 0) return;
    const dx = touch.clientX - s.x;
    const dy = touch.clientY - s.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      s.moved = true;
      setScrubShiftPx(Math.max(-68, Math.min(68, dx * 0.65)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = swipeRef.current;
    swipeRef.current = null;
    setScrubShiftPx(0);
    if (!start || activeIndex < 0) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 32 || Math.abs(dx) < Math.abs(dy) * 1.15) return;

    const targetIdx = dx < 0 ? activeIndex + 1 : activeIndex - 1;
    const target = MOBILE_BOTTOM_NAV[targetIdx];
    if (target) {
      justSwipedRef.current = true;
      window.setTimeout(() => {
        justSwipedRef.current = false;
      }, 220);
      fireTapHaptic();
      router.push(target.href);
    }
  };

  return (
    <nav
      aria-label="Mobile quick navigation"
      data-swipe-ignore="true"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        swipeRef.current = null;
        setScrubShiftPx(0);
      }}
      className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1.5 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(15,23,42,0.07)] no-print touch-none select-none"
    >
      <div className="relative flex items-center justify-around h-16">
        {/* Smooth sliding active red top liquid pill indicator (follows thumb live!) */}
        {activeIndex >= 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 h-[3px] flex justify-center"
            style={{
              width: `${100 / MOBILE_BOTTOM_NAV.length}%`,
              transform: `translate3d(calc(${activeIndex * 100}% + ${-scrubShiftPx * 0.55}px), 0, 0)`,
              transition:
                scrubShiftPx !== 0
                  ? 'none'
                  : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <span className="w-9 h-full rounded-b-full bg-[#D71920] shadow-[0_2px_8px_rgba(215,25,32,0.45)]" />
          </span>
        )}

        {MOBILE_BOTTOM_NAV.map((item, idx) => {
          const Icon = NAV_ICONS[item.key];
          const isActive = idx === activeIndex;

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              onClick={(e) => {
                if (justSwipedRef.current || swipeRef.current?.moved) {
                  e.preventDefault();
                  return;
                }
                fireTapHaptic();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 w-full h-full transition-all touch-manipulation active:scale-95 ${
                isActive
                  ? 'text-[#D71920] font-black'
                  : 'text-slate-500 hover:text-[#171A21] font-semibold'
              }`}
            >
              <span
                className={`flex items-center justify-center rounded-full px-3 py-1 transition-all duration-200 ${
                  isActive ? 'bg-red-50 text-[#D71920]' : ''
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
              </span>
              <span className="text-[10px] leading-tight tracking-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
