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

function canScrollInSwipeDirection(el: EventTarget | null, dx: number): boolean {
  let node = el instanceof HTMLElement ? el : null;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    const ox = style.overflowX;
    if ((ox === 'auto' || ox === 'scroll') && node.scrollWidth > node.clientWidth + 8) {
      // Allow passthrough if already at the edge matching the swipe direction
      if (dx < 0 && node.scrollLeft + node.clientWidth < node.scrollWidth - 4) return true;
      if (dx > 0 && node.scrollLeft > 4) return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Full-screen Instagram-style 1:1 sliding page navigator between the 5 main routes:
 * Home (/) <-> Trending (/trending) <-> Reels (/reels) <-> Stories (/web-stories) <-> Explore (/states)
 *
 * - Physically slides #kc-page-stage under your finger with spring snap-back
 * - Leaves Home right-swipe & 60px left edge cleanly owned by SwipeDrawer
 * - Uses non-passive touchmove lock on horizontal drag so Android Chrome never steals gestures
 * - Supports instant route prefetching + live White/Red preview pill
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

  const clearStageTransform = React.useCallback((animate = false) => {
    const stage = document.getElementById('kc-page-stage');
    if (!stage) return;
    if (animate) {
      stage.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
      stage.style.transform = 'translate3d(0px, 0, 0)';
      window.setTimeout(() => {
        if (stage.style.transform === 'translate3d(0px, 0, 0)') {
          stage.style.transform = '';
          stage.style.transition = '';
        }
      }, 240);
    } else {
      stage.style.transition = '';
      stage.style.transform = '';
    }
  }, []);

  // Reset stage transform cleanly after every route transition
  React.useEffect(() => {
    clearStageTransform(false);
    const t = window.setTimeout(() => setDragState(null), 0);
    return () => window.clearTimeout(t);
  }, [pathname, clearStageTransform]);

  // Prefetch adjacent main routes for near-instant sliding transitions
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
    // On /reels, ReelsFeed owns horizontal swipe with edge-passthrough
    if (MOBILE_BOTTOM_NAV[routeIndex]?.key === 'reels') return;

    let active = false;
    let navigated = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let startTime = 0;
    let startTarget: EventTarget | null = null;
    let axis: 'x' | 'y' | null = null;

    const prevRoute = routeIndex > 0 ? MOBILE_BOTTOM_NAV[routeIndex - 1] : null;
    const nextRoute =
      routeIndex < MOBILE_BOTTOM_NAV.length - 1 ? MOBILE_BOTTOM_NAV[routeIndex + 1] : null;

    const abortToRest = () => {
      active = false;
      axis = null;
      startTarget = null;
      setDragState(null);
      if (!navigated) clearStageTransform(true);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      // Leave 60px left edge for the sliding Hamburger Drawer (Home owns full-screen right swipe too)
      if (touch.clientX <= 60 && routeIndex > 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(IGNORE_SELECTOR)) return;

      active = true;
      navigated = false;
      axis = null;
      startTarget = target;
      startX = touch.clientX;
      lastX = touch.clientX;
      startY = touch.clientY;
      startTime = performance.now();
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!active || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      lastX = touch.clientX;

      if (!axis) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;

        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          // On Home (index 0), right swipe belongs to SwipeDrawer
          if (dx > 0 && !prevRoute) {
            active = false;
            axis = null;
            return;
          }
          // Let inner horizontal carousels scroll first until they hit their edge
          if (canScrollInSwipeDirection(startTarget, dx)) {
            active = false;
            axis = null;
            return;
          }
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
        // Gentle elastic pull when hitting the last route (Explore)
        const stage = document.getElementById('kc-page-stage');
        if (stage) {
          stage.style.transition = 'none';
          stage.style.transform = `translate3d(${Math.max(-44, dx * 0.18)}px, 0, 0)`;
        }
        setDragState(null);
        return;
      }

      // Lock out browser horizontal back/forward bounce while sliding page
      if (e.cancelable) e.preventDefault();

      const stage = document.getElementById('kc-page-stage');
      if (stage) {
        const clamped = Math.max(-135, Math.min(135, dx * 0.62));
        stage.style.transition = 'none';
        stage.style.transform = `translate3d(${clamped}px, 0, 0)`;
      }

      const progress = Math.min(1, Math.abs(dx) / 76);
      const dt = Math.max(1, performance.now() - startTime);
      const velocity = Math.abs(dx) / dt;
      const committed = Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && velocity >= 0.28);
      setDragState({ dir, progress, committed });
    };

    const handleTouchEnd = () => {
      if (!active || axis !== 'x' || navigated) {
        abortToRest();
        return;
      }
      const dx = lastX - startX;
      const dt = Math.max(1, performance.now() - startTime);
      const velocity = Math.abs(dx) / dt;
      const targetRoute = dx > 0 ? prevRoute : nextRoute;

      if (
        targetRoute &&
        (Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && velocity >= 0.28))
      ) {
        navigated = true;
        try {
          navigator.vibrate?.(10);
        } catch {}
        const stage = document.getElementById('kc-page-stage');
        if (stage) {
          stage.style.transition = 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)';
          stage.style.transform = `translate3d(${dx > 0 ? '36%' : '-36%'}, 0, 0)`;
        }
        setDragState(null);
        router.push(targetRoute.href);
        window.setTimeout(() => clearStageTransform(false), 650);
        return;
      }

      abortToRest();
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', abortToRest, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', abortToRest);
    };
  }, [routeIndex, router, clearStageTransform]);

  if (!dragState || routeIndex < 0) return null;

  const targetRoute =
    dragState.dir === 'prev'
      ? MOBILE_BOTTOM_NAV[routeIndex - 1]
      : MOBILE_BOTTOM_NAV[routeIndex + 1];

  if (!targetRoute) return null;

  const Icon = ROUTE_ICONS[targetRoute.key];
  const isPrev = dragState.dir === 'prev';
  const shift = (1 - dragState.progress) * (isPrev ? -32 : 32);

  return (
    <div
      aria-hidden="true"
      className={`lg:hidden pointer-events-none fixed top-1/2 -translate-y-1/2 z-[9000] ${
        isPrev ? 'left-3' : 'right-3'
      }`}
      style={{
        opacity: Math.max(0.3, dragState.progress),
        transform: `translate3d(${shift}px, -50%, 0) scale(${0.9 + dragState.progress * 0.12})`,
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
