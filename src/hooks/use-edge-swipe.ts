'use client';

import * as React from 'react';

const IGNORE_SELECTOR =
  'input, textarea, select, canvas, [contenteditable="true"], [data-no-swipe], [data-swipe-ignore], [role="slider"]';

export interface EdgeSwipeOptions {
  /** Whether the drawer/panel is currently open */
  open: boolean;
  /** Called when gesture commits to opening */
  onOpen: () => void;
  /** Called when gesture commits to closing */
  onClose: () => void;
  /** Drawer width in px used to normalize drag progress (default: 320) */
  width?: number;
  /** Left-edge zone width in px for extra-forgiving thumb-arc detection (default: 68) */
  edgeWidth?: number;
  /** Allow swipe-right from ANYWHERE on the screen to open (ignores horizontal scrollers & inputs) */
  fullScreenOpen?: boolean;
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
    if (node.dataset.edgeHandle === 'true') return false;
    const style = window.getComputedStyle(node);
    const overflowX = style.overflowX;
    if (
      (overflowX === 'auto' || overflowX === 'scroll') &&
      node.scrollWidth > node.clientWidth + 6
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Unified Pointer + Touch axis-locked horizontal edge-swipe hook.
 * Works reliably on Android, iOS, touch laptops, stylus, and desktop mouse drag.
 */
export function useEdgeSwipe({
  open,
  onOpen,
  onClose,
  width = 320,
  edgeWidth = 68,
  fullScreenOpen = true,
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
    let pointerId: number | null = null;
    let fromHandle = false;
    let fromEdge = false;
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
      pointerId = null;
      fromHandle = false;
      fromEdge = false;
      mode = null;
      axisLocked = null;
      velocity = 0;
      setState({ isDragging: false, progress: openRef.current ? 1 : 0 });
    };

    const startGesture = (clientX: number, clientY: number, target: HTMLElement | null, pid: number | null) => {
      if (target?.closest(IGNORE_SELECTOR)) return;

      const isEdgeHandle = Boolean(target?.closest('[data-edge-handle="true"]'));
      const isLeftEdge = clientX <= edgeWidth;
      const isOpenNow = openRef.current;

      if (!isOpenNow) {
        if (!enableEdgeOpen) return;
        if (!fullScreenOpen && !isEdgeHandle && !isLeftEdge) return;
        if (!isEdgeHandle && isScrollableHorizontally(target)) return;
        mode = 'open';
      } else {
        if (!enableSwipeClose) return;
        mode = 'close';
      }

      active = true;
      pointerId = pid;
      fromHandle = isEdgeHandle;
      fromEdge = isLeftEdge || isEdgeHandle;
      axisLocked = isEdgeHandle ? 'x' : null;
      startX = clientX;
      startY = clientY;
      lastX = clientX;
      lastTime = performance.now();
      velocity = 0;
      currentProgress = isOpenNow ? 1 : 0;
    };

    const moveGesture = (clientX: number, clientY: number, cancelable: boolean, preventDefault: () => void) => {
      if (!active || !mode) return;
      const dx = clientX - startX;
      const dy = clientY - startY;

      if (!axisLocked) {
        // Require slightly clearer movement when starting in the middle of the screen
        const minMove = mode === 'open' && !fromEdge ? 12 : 6;
        if (Math.abs(dx) < minMove && Math.abs(dy) < minMove) return;

        // Forgiving lock near the edge, stricter mid-screen so vertical reading stays 100% smooth
        const horizontalThreshold =
          mode === 'open' ? (fromEdge ? 0.72 : 1.35) : 1.05;
        if (Math.abs(dx) >= Math.abs(dy) * horizontalThreshold) {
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
          pointerId = null;
          return;
        }
      }

      if (axisLocked !== 'x') return;

      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      velocity = (clientX - lastX) / dt; // px / ms
      lastX = clientX;
      lastTime = now;

      const raw = mode === 'open' ? dx / width : 1 + dx / width;
      currentProgress = Math.max(0, Math.min(1, raw));

      if (cancelable) preventDefault();
      setState({ isDragging: true, progress: currentProgress });
    };

    const endGesture = () => {
      if (!active || !mode) return;
      const dxTotal = Math.abs(lastX - startX);

      // If user tapped the edge handle cleanly without dragging, let its onClick handle opening
      if (fromHandle && dxTotal < 6) {
        reset();
        return;
      }

      if (axisLocked === 'x') {
        const shouldOpen =
          mode === 'open'
            ? currentProgress >= 0.24 || velocity >= 0.32
            : !(currentProgress <= 0.74 || velocity <= -0.32);

        if (shouldOpen && !openRef.current) {
          onOpenRef.current();
        } else if (!shouldOpen && openRef.current) {
          onCloseRef.current();
        }
      }
      reset();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startGesture(e.clientX, e.clientY, e.target as HTMLElement | null, e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (pointerId !== null && e.pointerId !== pointerId) return;
      // Avoid accidental hover-drag with mouse if button released
      if (e.pointerType === 'mouse' && e.buttons === 0 && active) {
        endGesture();
        return;
      }
      moveGesture(e.clientX, e.clientY, e.cancelable, () => e.preventDefault());
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pointerId !== null && e.pointerId !== pointerId) return;
      endGesture();
    };

    const onTouchMoveLock = (e: TouchEvent) => {
      // Stop native browser horizontal scroll/bounce while actively dragging drawer
      if (active && axisLocked === 'x' && e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', reset, { passive: true });
    window.addEventListener('touchmove', onTouchMoveLock, { passive: false });

    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', reset);
      window.removeEventListener('touchmove', onTouchMoveLock);
    };
  }, [enabled, enableEdgeOpen, enableSwipeClose, fullScreenOpen, width, edgeWidth]);

  return state;
}
