'use client';

import * as React from 'react';

const IGNORE_SELECTOR =
  'input, textarea, select, canvas, [contenteditable="true"], [data-no-swipe], [role="slider"]';

export interface EdgeSwipeOptions {
  /** Whether the drawer/panel is currently open */
  open: boolean;
  /** Called when gesture commits to opening */
  onOpen: () => void;
  /** Called when gesture commits to closing */
  onClose: () => void;
  /** Drawer width in px used to normalize drag progress (default: 320) */
  width?: number;
  /** Left-edge zone width in px where swipe-to-open can begin (default: 28) */
  edgeWidth?: number;
  /** Disable edge-open gesture (e.g. when desktop sidebar is pinned open) */
  enableEdgeOpen?: boolean;
  /** Disable swipe-to-close gesture */
  enableSwipeClose?: boolean;
  /** Whether gestures are active at all */
  enabled?: boolean;
}

export interface EdgeSwipeState {
  isDragging: boolean;
  /** 0 = fully closed, 1 = fully open */
  progress: number;
}

function isScrollableHorizontally(el: EventTarget | null): boolean {
  let node = el instanceof HTMLElement ? el : null;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    const overflowX = style.overflowX;
    if (
      (overflowX === 'auto' || overflowX === 'scroll') &&
      node.scrollWidth > node.clientWidth + 4
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Axis-locked horizontal edge-swipe gesture hook.
 * Tracks real-time finger drag without interfering with native vertical scroll.
 */
export function useEdgeSwipe({
  open,
  onOpen,
  onClose,
  width = 320,
  edgeWidth = 28,
  enableEdgeOpen = true,
  enableSwipeClose = true,
  enabled = true,
}: EdgeSwipeOptions): EdgeSwipeState {
  const [state, setState] = React.useState<EdgeSwipeState>({
    isDragging: false,
    progress: open ? 1 : 0,
  });

  const openRef = React.useRef(open);
  const onOpenRef = React.useRef(onOpen);
  const onCloseRef = React.useRef(onClose);

  React.useEffect(() => {
    openRef.current = open;
    onOpenRef.current = onOpen;
    onCloseRef.current = onClose;
  }, [open, onOpen, onClose]);

  React.useEffect(() => {
    if (!enabled) return;

    let active = false;
    let mode: 'open' | 'close' | null = null;
    let axisLocked: 'x' | 'y' | null = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastTime = 0;
    let velocity = 0;
    let currentProgress = 0;

    const reset = () => {
      active = false;
      mode = null;
      axisLocked = null;
      velocity = 0;
      setState({ isDragging: false, progress: openRef.current ? 1 : 0 });
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(IGNORE_SELECTOR)) return;

      const touch = e.touches[0];
      const isOpenNow = openRef.current;

      if (!isOpenNow) {
        if (!enableEdgeOpen) return;
        if (touch.clientX > edgeWidth) return;
        if (isScrollableHorizontally(target)) return;
        mode = 'open';
      } else {
        if (!enableSwipeClose) return;
        mode = 'close';
      }

      active = true;
      axisLocked = null;
      startX = touch.clientX;
      startY = touch.clientY;
      lastX = touch.clientX;
      lastTime = performance.now();
      velocity = 0;
      currentProgress = isOpenNow ? 1 : 0;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!active || !mode || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (!axisLocked) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        // Require stronger horizontal intent so vertical scrolling always wins
        if (Math.abs(dx) > Math.abs(dy) * 1.25) {
          if (mode === 'open' && dx <= 0) {
            reset();
            return;
          }
          if (mode === 'close' && dx >= 0) {
            reset();
            return;
          }
          axisLocked = 'x';
        } else {
          axisLocked = 'y';
          active = false;
          return;
        }
      }

      if (axisLocked !== 'x') return;

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocity = (touch.clientX - lastX) / dt; // px / ms
      lastX = touch.clientX;
      lastTime = now;

      const raw =
        mode === 'open' ? dx / width : 1 + dx / width;
      currentProgress = Math.max(0, Math.min(1, raw));

      // Prevent browser rubber-band scroll during confirmed horizontal drawer drag
      if (e.cancelable) e.preventDefault();
      setState({ isDragging: true, progress: currentProgress });
    };

    const handleTouchEnd = () => {
      if (!active || !mode) return;
      if (axisLocked === 'x') {
        const shouldOpen =
          mode === 'open'
            ? currentProgress >= 0.3 || velocity >= 0.42
            : !(currentProgress <= 0.68 || velocity <= -0.42);

        if (shouldOpen && !openRef.current) {
          onOpenRef.current();
        } else if (!shouldOpen && openRef.current) {
          onCloseRef.current();
        }
      }
      reset();
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', reset, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', reset);
    };
  }, [enabled, enableEdgeOpen, enableSwipeClose, width, edgeWidth]);

  return state;
}
