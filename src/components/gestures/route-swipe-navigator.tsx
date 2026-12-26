'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Home, Flame, Film, Zap, Compass, ChevronLeft, ChevronRight } from 'lucide-react';
import { MOBILE_BOTTOM_NAV, getMainRouteIndex, type MobileNavRoute } from '@/lib/mobile-nav';

const ROUTE_ICONS: Record<MobileNavRoute['key'], React.ComponentType<{ className?: string }>> = {
  home: Home,
  trending: Flame,
  reels: Film,
  stories: Zap,
  explore: Compass,
};

const IGNORE_SELECTOR =
  'input, textarea, select, canvas, [contenteditable="true"], [role="slider"], [data-edge-handle="true"], [data-no-route-swipe="true"], [data-swipe-ignore="true"]';

function isScrollableHorizontally(el: EventTarget | null): boolean {
  let node = el instanceof HTMLElement ? el : null;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    const ox = style.overflowX;
    if ((ox === 'auto' || ox === 'scroll') && node.scrollWidth > node.clientWidth + 6) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Full-screen Instagram-style horizontal finger-swipe navigator between the 5 main tabs:
 * Home (/) <-> Trending (/trending) <-> Reels (/reels) <-> Stories (/web-stories) <-> Explore (/states)
 *
 * - Prefetches adjacent routes for instant feel
 * - Left edge (<= 34px) is reserved for the Hamburger SwipeDrawer
 * - Shows a floating White + Red Liquid UI preview pill on the edge while dragging
 * - Safely ignores inputs, horizontal carousels, and vertical scrolling
 */
export function RouteSwipeNavigator() {
  const pathname = usePathname();
  const router = useRouter();
  const routeIndex = getMainRouteIndex(pathname);

  const [dragState, setDragState] = React.useState<{
    dir: 'prev' | 'next';
    progress: number;
    committed: boolean;
  } | null>(null);

  // Prefetch adjacent main routes so swiping feels instantaneous
  React.useEffect(() => {
    if (routeIndex < 0) return;
    const prev = routeIndex > 0 ? MOBILE_BOTTOM_NAV[routeIndex - 1] : null;
    const next =
      routeIndex < MOBILE_BOTTOM_NAV.length - 1 ? MOBILE_BOTTOM_NAV[routeIndex + 1] : null;
    if (prev) router.prefetch(prev.href);
    if (next) router.prefetch(next.href);
  }, [routeIndex, router]);

  React.useEffect(() => {
    if (routeIndex < 0) return;
    // On /reels, ReelsFeed owns horizontal swipes with edge-passthrough!
    if (MOBILE_BOTTOM_NAV[routeIndex]?.key === 'reels') return;

    let active = false;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let axis: 'x' | 'y' | null = null;
    let navigated = false;

    const prevRoute = routeIndex > 0 ? MOBILE_BOTTOM_NAV[routeIndex - 1] : null;
    const nextRoute =
      routeIndex < MOBILE_BOTTOM_NAV.length - 1 ? MOBILE_BOTTOM_NAV[routeIndex + 1] : null;

    const reset = () => {
      active = false;
      axis = null;
      navigated = false;
      setDragState(null);
    };

    const handleTouchStart = (e: TouchEvent) => {
      // Only handle single-finger mobile/tablet gestures (lg desktop uses clicks)
      if (window.innerWidth >= 1024) return;
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      // Reserve left edge (<= 34px) so the sliding Hamburger Drawer stays easy to open
      if (touch.clientX <= 34) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(IGNORE_SELECTOR)) return;
      if (isScrollableHorizontally(target)) return;

      active = true;
      axis = null;
      navigated = false;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = performance.now();
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (!axis) {
        if (Math.abs(dx) < 14 && Math.abs(dy) < 14) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.4) {
          axis = 'x';
        } else {
          axis = 'y';
          active = false;
          setDragState(null);
          return;
        }
      }

      if (axis !== 'x') return;

      const dir: 'prev' | 'next' = dx > 0 ? 'prev' : 'next';
      const targetRoute = dir === 'prev' ? prevRoute : nextRoute;
      if (!targetRoute) {
        setDragState(null);
        return;
      }

      const progress = Math.min(1, Math.abs(dx) / 92);
      const dt = Math.max(1, performance.now() - startTime);
      const velocity = Math.abs(dx) / dt;
      const committed = Math.abs(dx) >= 72 || (Math.abs(dx) >= 42 && velocity >= 0.42);
      setDragState({ dir, progress, committed });
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!active || axis !== 'x' || navigated) {
        reset();
        return;
      }
      const touch = e.changedTouches[0];
      if (!touch) {
        reset();
        return;
      }
      const dx = touch.clientX - startX;
      const dt = Math.max(1, performance.now() - startTime);
      const velocity = Math.abs(dx) / dt;
      const targetRoute = dx > 0 ? prevRoute : nextRoute;

      if (
        targetRoute &&
        (Math.abs(dx) >= 72 || (Math.abs(dx) >= 42 && velocity >= 0.42))
      ) {
        navigated = true;
        try {
          navigator.vibrate?.(10);
        } catch {}
        setDragState(null);
        router.push(targetRoute.href);
        return;
      }
      reset();
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', reset, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', reset);
    };
  }, [routeIndex, router]);

  if (!dragState || routeIndex < 0) return null;

  const targetRoute =
    dragState.dir === 'prev'
      ? MOBILE_BOTTOM_NAV[routeIndex - 1]
      : MOBILE_BOTTOM_NAV[routeIndex + 1];

  if (!targetRoute) return null;

  const Icon = ROUTE_ICONS[targetRoute.key];
  const isPrev = dragState.dir === 'prev';
  const shift = (1 - dragState.progress) * (isPrev ? -36 : 36);

  return (
    <div
      aria-hidden="true"
      className={`lg:hidden pointer-events-none fixed top-1/2 -translate-y-1/2 z-[9000] ${
        isPrev ? 'left-3' : 'right-3'
      }`}
      style={{
        opacity: Math.max(0.25, dragState.progress),
        transform: `translate3d(${shift}px, -50%, 0) scale(${0.88 + dragState.progress * 0.14})`,
        transition: 'opacity 60ms linear',
      }}
    >
      <div
        className={`flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border shadow-[0_12px_32px_-8px_rgba(15,23,42,0.28)] backdrop-blur-md transition-colors ${
          dragState.committed
            ? 'bg-[#D71920] text-white border-[#D71920]'
            : 'bg-white/95 text-[#171A21] border-slate-200'
        }`}
      >
        {isPrev && (
          <ChevronLeft
            className={`w-4 h-4 shrink-0 ${
              dragState.committed ? 'text-white' : 'text-[#D71920]'
            }`}
          />
        )}
        <Icon
          className={`w-4 h-4 shrink-0 ${
            dragState.committed ? 'text-white' : 'text-[#D71920]'
          }`}
        />
        <span className="text-xs font-black whitespace-nowrap">{targetRoute.label}</span>
        {!isPrev && (
          <ChevronRight
            className={`w-4 h-4 shrink-0 ${
              dragState.committed ? 'text-white' : 'text-[#D71920]'
            }`}
          />
        )}
      </div>
    </div>
  );
}
