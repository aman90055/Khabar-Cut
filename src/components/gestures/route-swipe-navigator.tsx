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
      if (dx < 0 && node.scrollLeft + node.clientWidth < node.scrollWidth - 4) return true;
      if (dx > 0 && node.scrollLeft > 4) return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Universal 1:1 sliding page navigator across the 5 main routes:
 * Home (/) <-> Trending (/trending) <-> Reels (/reels) <-> Stories (/web-stories) <-> Explore (/states)
 *
 * Works smoothly with:
 * - Touch finger gestures (Android / iOS)
 * - Stylus & Mouse drag (Desktop / Laptop testing & touchscreens)
 * - Capture-phase click suppression so finishing a swipe never clicks an article link underneath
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

  React.useEffect(() => {
    clearStageTransform(false);
    const t = window.setTimeout(() => setDragState(null), 0);
    return () => window.clearTimeout(t);
  }, [pathname, clearStageTransform]);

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
    if (MOBILE_BOTTOM_NAV[routeIndex]?.key === 'reels') return;

    let active = false;
    let source: 'touch' | 'pointer' | null = null;
    let pointerId: number | null = null;
    let navigated = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let startTime = 0;
    let startTarget: EventTarget | null = null;
    let axis: 'x' | 'y' | null = null;
    let suppressClickUntil = 0;

    const prevRoute = routeIndex > 0 ? MOBILE_BOTTOM_NAV[routeIndex - 1] : null;
    const nextRoute =
      routeIndex < MOBILE_BOTTOM_NAV.length - 1 ? MOBILE_BOTTOM_NAV[routeIndex + 1] : null;

    const abortToRest = () => {
      active = false;
      source = null;
      pointerId = null;
      axis = null;
      startTarget = null;
      setDragState(null);
      if (!navigated) clearStageTransform(true);
    };

    const startGesture = (
      clientX: number,
      clientY: number,
      target: HTMLElement | null,
      src: 'touch' | 'pointer',
      pid: number | null
    ) => {
      if (source && source !== src) return;
      if (clientX <= 60 && routeIndex > 0) return;
      if (target?.closest(IGNORE_SELECTOR)) return;

      active = true;
      source = src;
      pointerId = pid;
      navigated = false;
      axis = null;
      startTarget = target;
      startX = clientX;
      lastX = clientX;
      startY = clientY;
      startTime = performance.now();
    };

    const moveGesture = (
      clientX: number,
      clientY: number,
      cancelable: boolean,
      preventDefault: () => void,
      src: 'touch' | 'pointer'
    ) => {
      if (!active || source !== src) return;
      const dx = clientX - startX;
      const dy = clientY - startY;
      lastX = clientX;

      if (!axis) {
        const minMove = src === 'pointer' ? 12 : 9;
        if (Math.abs(dx) < minMove && Math.abs(dy) < minMove) return;

        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          if (dx > 0 && !prevRoute) {
            active = false;
            source = null;
            pointerId = null;
            axis = null;
            return;
          }
          if (canScrollInSwipeDirection(startTarget, dx)) {
            active = false;
            source = null;
            pointerId = null;
            axis = null;
            return;
          }
          axis = 'x';
        } else {
          axis = 'y';
          active = false;
          source = null;
          pointerId = null;
          setDragState(null);
          return;
        }
      }

      if (axis !== 'x') return;

      const dir: 'prev' | 'next' = dx > 0 ? 'prev' : 'next';
      const targetRoute = dir === 'prev' ? prevRoute : nextRoute;
      if (!targetRoute) {
        const stage = document.getElementById('kc-page-stage');
        if (stage) {
          stage.style.transition = 'none';
          stage.style.transform = `translate3d(${Math.max(-44, dx * 0.18)}px, 0, 0)`;
        }
        setDragState(null);
        return;
      }

      if (cancelable) preventDefault();

      const stage = document.getElementById('kc-page-stage');
      if (stage) {
        const clamped = Math.max(-140, Math.min(140, dx * 0.62));
        stage.style.transition = 'none';
        stage.style.transform = `translate3d(${clamped}px, 0, 0)`;
      }

      const threshold = src === 'pointer' ? 76 : 48;
      const progress = Math.min(1, Math.abs(dx) / Math.max(64, threshold + 16));
      const dt = Math.max(1, performance.now() - startTime);
      const velocity = Math.abs(dx) / dt;
      const committed =
        Math.abs(dx) >= threshold || (src === 'touch' && Math.abs(dx) >= 24 && velocity >= 0.28);
      setDragState({ dir, progress, committed });
    };

    const endGesture = (src: 'touch' | 'pointer') => {
      if (!active || source !== src) return;
      if (axis !== 'x' || navigated) {
        abortToRest();
        return;
      }
      const dx = lastX - startX;
      const dt = Math.max(1, performance.now() - startTime);
      const velocity = Math.abs(dx) / dt;
      const targetRoute = dx > 0 ? prevRoute : nextRoute;
      const threshold = src === 'pointer' ? 76 : 48;

      if (Math.abs(dx) >= 16) {
        suppressClickUntil = performance.now() + 420;
      }

      if (
        targetRoute &&
        (Math.abs(dx) >= threshold ||
          (src === 'touch' && Math.abs(dx) >= 24 && velocity >= 0.28))
      ) {
        navigated = true;
        suppressClickUntil = performance.now() + 500;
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
        active = false;
        source = null;
        pointerId = null;
        axis = null;
        return;
      }

      abortToRest();
    };

    // Suppress accidental link navigation right after completing a horizontal drag
    const onCaptureClick = (e: MouseEvent) => {
      if (performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      startGesture(t.clientX, t.clientY, e.target as HTMLElement | null, 'touch', null);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (source !== 'touch' || e.touches.length !== 1) return;
      const t = e.touches[0];
      moveGesture(t.clientX, t.clientY, e.cancelable, () => e.preventDefault(), 'touch');
    };
    const onTouchEnd = () => endGesture('touch');

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startGesture(e.clientX, e.clientY, e.target as HTMLElement | null, 'pointer', e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (source !== 'pointer') return;
      if (pointerId !== null && e.pointerId !== pointerId) return;
      if (e.pointerType === 'mouse' && e.buttons === 0 && active) {
        endGesture('pointer');
        return;
      }
      moveGesture(e.clientX, e.clientY, e.cancelable, () => e.preventDefault(), 'pointer');
    };
    const onPointerUp = (e: PointerEvent) => {
      if (source !== 'pointer') return;
      if (pointerId !== null && e.pointerId !== pointerId) return;
      endGesture('pointer');
    };

    window.addEventListener('click', onCaptureClick, { capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', abortToRest, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', abortToRest, { passive: true });

    return () => {
      window.removeEventListener('click', onCaptureClick, { capture: true });
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', abortToRest);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', abortToRest);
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
      className={`pointer-events-none fixed top-1/2 -translate-y-1/2 z-[9000] ${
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
