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
    let source: 'touch' | 'pointer' | null = null;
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
    let suppressClickUntil = 0;

    const reset = () => {
      active = false;
      source = null;
      pointerId = null;
      fromHandle = false;
      fromEdge = false;
      mode = null;
      axisLocked = null;
      velocity = 0;
      setState({ isDragging: false, progress: openRef.current ? 1 : 0 });
    };

    const startGesture = (
      clientX: number,
      clientY: number,
      target: HTMLElement | null,
      pid: number | null,
      src: 'touch' | 'pointer'
    ) => {
      if (source && source !== src) return;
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
      source = src;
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
        const minMove = mode === 'open' && !fromEdge ? 10 : 6;
        if (Math.abs(dx) < minMove && Math.abs(dy) < minMove) return;

        // Forgiving lock near the edge, balanced mid-screen so vertical reading stays smooth
        const horizontalThreshold =
          mode === 'open' ? (fromEdge ? 0.65 : 1.15) : 0.95;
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
          source = null;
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
        if (dxTotal >= 14) {
          suppressClickUntil = performance.now() + 420;
        }
        const shouldOpen =
          mode === 'open'
            ? currentProgress >= 0.2 || velocity >= 0.26
            : !(currentProgress <= 0.78 || velocity <= -0.26);

        if (shouldOpen && !openRef.current) {
          suppressClickUntil = performance.now() + 450;
          try {
            navigator.vibrate?.(8);
          } catch {}
          onOpenRef.current();
        } else if (!shouldOpen && openRef.current) {
          suppressClickUntil = performance.now() + 450;
          try {
            navigator.vibrate?.(8);
          } catch {}
          onCloseRef.current();
        }
      }
      reset();
    };

    const onCaptureClick = (e: MouseEvent) => {
      if (performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      startGesture(touch.clientX, touch.clientY, e.target as HTMLElement | null, null, 'touch');
    };

    const onTouchMove = (e: TouchEvent) => {
      if (source !== 'touch' || e.touches.length !== 1) return;
      const touch = e.touches[0];
      moveGesture(touch.clientX, touch.clientY, e.cancelable, () => e.preventDefault());
    };

    const onTouchEnd = () => {
      if (source !== 'touch') return;
      endGesture();
    };

    const onPointerDown = (e: PointerEvent) => {
      // Touch is handled directly by touchstart/move/end for maximum Android/iOS reliability
      if (e.pointerType === 'touch') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startGesture(e.clientX, e.clientY, e.target as HTMLElement | null, e.pointerId, 'pointer');
    };

    const onPointerMove = (e: PointerEvent) => {
      if (source !== 'pointer') return;
      if (pointerId !== null && e.pointerId !== pointerId) return;
      if (e.pointerType === 'mouse' && e.buttons === 0 && active) {
        endGesture();
        return;
      }
      moveGesture(e.clientX, e.clientY, e.cancelable, () => e.preventDefault());
    };

    const onPointerUp = (e: PointerEvent) => {
      if (source !== 'pointer') return;
      if (pointerId !== null && e.pointerId !== pointerId) return;
      endGesture();
    };

    const onPointerCancel = () => {
      if (source === 'pointer') reset();
    };

    window.addEventListener('click', onCaptureClick, { capture: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { passive: true });

    return () => {
      window.removeEventListener('click', onCaptureClick, { capture: true });
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [enabled, enableEdgeOpen, enableSwipeClose, fullScreenOpen, width, edgeWidth]);

  return state;
}
