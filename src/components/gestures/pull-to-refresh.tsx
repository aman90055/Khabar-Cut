'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';

const IGNORE_SELECTOR =
  'input, textarea, select, canvas, [contenteditable="true"], [data-no-swipe], [role="dialog"]';
const MAX_PULL = 96;
const TRIGGER_PULL = 66;

/**
 * Lightweight native-feeling mobile Pull-to-Refresh gesture.
 * Activates only when pulling downward from the very top (scrollY <= 0).
 */
export function PullToRefresh() {
  const router = useRouter();
  const [pullY, setPullY] = React.useState(0);
  const [refreshing, setRefreshing] = React.useState(false);

  const refreshingRef = React.useRef(false);
  React.useEffect(() => {
    refreshingRef.current = refreshing;
  }, [refreshing]);

  React.useEffect(() => {
    let tracking = false;
    let startY = 0;
    let startX = 0;
    let currentPull = 0;

    const reset = () => {
      tracking = false;
      currentPull = 0;
      if (!refreshingRef.current) setPullY(0);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 2) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(IGNORE_SELECTOR)) return;

      tracking = true;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      currentPull = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking || e.touches.length !== 1) return;
      if (window.scrollY > 2) {
        reset();
        return;
      }

      const dy = e.touches[0].clientY - startY;
      const dx = e.touches[0].clientX - startX;

      // Cancel if user is dragging sideways (e.g. edge swipe drawer) or scrolling down
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy) * 0.9) {
        if (currentPull === 0) reset();
        return;
      }

      // Rubber-band damping
      currentPull = Math.min(MAX_PULL, dy * 0.5);
      setPullY(currentPull);
    };

    const onTouchEnd = () => {
      if (!tracking) return;
      tracking = false;

      if (currentPull >= TRIGGER_PULL) {
        setRefreshing(true);
        setPullY(54);
        router.refresh();
        setTimeout(() => {
          setRefreshing(false);
          setPullY(0);
        }, 700);
      } else {
        setPullY(0);
      }
      currentPull = 0;
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', reset, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', reset);
    };
  }, [router]);

  const visible = pullY > 6 || refreshing;
  if (!visible) return null;

  const progress = Math.min(1, pullY / TRIGGER_PULL);

  return (
    <div
      aria-live="polite"
      style={{
        transform: `translate3d(-50%, ${Math.round(pullY) - 42}px, 0)`,
        opacity: refreshing ? 1 : Math.min(1, progress * 1.25),
      }}
      className="lg:hidden pointer-events-none fixed left-1/2 top-0 z-[260] flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-[11px] font-black text-[#D71920] shadow-lg transition-transform duration-150"
    >
      <RefreshCw
        style={refreshing ? undefined : { transform: `rotate(${Math.round(progress * 270)}deg)` }}
        className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
      />
      <span>
        {refreshing
          ? 'ताज़ा हो रहा है…'
          : progress >= 1
          ? 'छोड़कर रिफ्रेश करें'
          : 'नीचे खींचें'}
      </span>
    </div>
  );
}
