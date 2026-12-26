'use client';

import * as React from 'react';
import { Portal } from '@/components/ui/portal';
import { useEdgeSwipe } from '@/hooks/use-edge-swipe';

interface SwipeDrawerProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  /** Width of the drawer in px (clamped cleanly to max-w-[86vw] on small screens) */
  width?: number;
  /** ARIA label for the dialog */
  ariaLabel: string;
  /** Enable left-edge swipe to open when closed */
  enableEdgeOpen?: boolean;
  /** Allow swipe-right from anywhere on screen (set false on main bottom-nav pages so page-swipe works!) */
  fullScreenOpen?: boolean;
  /** Show a subtle tactile pull-tab pill along the left screen edge */
  showEdgeHandle?: boolean;
  /** Optional class override for edge handle visibility (e.g. 'md:hidden') */
  edgeHandleClassName?: string;
  /** z-index class for the overlay container */
  zIndexClassName?: string;
  /** Content rendered inside the sliding panel */
  children: React.ReactNode;
}

/**
 * Tough, 60fps GPU-accelerated left sliding navigation drawer with:
 * - Wide, forgiving left-edge swipe-to-open (touch, mouse, stylus, trackpad)
 * - Generous invisible thumb grip hot-zone around the visible red pull-handle pill
 * - Real-time swipe-left-to-close with velocity flick detection
 * - Scrubbed backdrop opacity tied directly to drag progress
 * - Scroll lock + Escape key + accessible dialog semantics
 */
export function SwipeDrawer({
  open,
  onOpen,
  onClose,
  width = 320,
  ariaLabel,
  enableEdgeOpen = true,
  fullScreenOpen = true,
  showEdgeHandle = true,
  edgeHandleClassName = 'lg:hidden',
  zIndexClassName = 'z-[9100]',
  children,
}: SwipeDrawerProps) {
  const { isDragging, progress } = useEdgeSwipe({
    open,
    onOpen,
    onClose,
    width,
    edgeWidth: fullScreenOpen ? 68 : 34,
    fullScreenOpen,
    enableEdgeOpen,
    enableSwipeClose: true,
    enabled: true,
  });

  // Keep mounted while animating close or during active drag-open
  const [rendered, setRendered] = React.useState(open);
  const [entered, setEntered] = React.useState(open);

  React.useEffect(() => {
    if (open || isDragging) {
      const enterTimer = requestAnimationFrame(() => {
        setRendered(true);
        requestAnimationFrame(() => setEntered(true));
      });
      return () => cancelAnimationFrame(enterTimer);
    }

    const hideTimer = setTimeout(() => {
      setEntered(false);
    }, 0);
    const unmountTimer = setTimeout(() => {
      setRendered(false);
    }, 280);
    return () => {
      clearTimeout(hideTimer);
      clearTimeout(unmountTimer);
    };
  }, [open, isDragging]);

  const effectiveProgress = isDragging
    ? progress
    : open && entered
    ? 1
    : 0;

  const translatePct = (1 - effectiveProgress) * -100;
  const backdropOpacity = effectiveProgress * 0.45;
  const shouldShowOverlay = open || isDragging || rendered;

  return (
    <>
      {/* Generous left-edge thumb drag hot-zone + visible red pull-handle pill */}
      {showEdgeHandle && enableEdgeOpen && !open && !isDragging && (
        <button
          type="button"
          data-edge-handle="true"
          onClick={onOpen}
          aria-label={`Open ${ariaLabel}`}
          title="दाएँ स्वाइप या टैप करके मेनू खोलें"
          className={`fixed left-0 top-1/2 -translate-y-1/2 z-[220] w-7 h-28 flex items-center justify-start cursor-grab active:cursor-grabbing touch-none group ${edgeHandleClassName}`}
        >
          <span className="w-1.5 h-16 rounded-r-full bg-[#D71920]/60 group-hover:bg-[#D71920] group-hover:w-2 group-active:bg-[#AE1218] group-active:w-2.5 transition-all shadow-sm" />
        </button>
      )}

      {shouldShowOverlay && (
        <Portal lockScroll={open} onEscape={onClose}>
          <div
            className={`fixed inset-0 ${zIndexClassName} flex justify-start ${
              open || isDragging ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            {/* Scrubbed Backdrop */}
            <div
              aria-hidden="true"
              onClick={onClose}
              style={{
                opacity: backdropOpacity,
                transition: isDragging ? 'none' : 'opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="absolute inset-0 bg-slate-950 backdrop-blur-[2px]"
            />

            {/* Sliding Drawer Panel */}
            <aside
              role="dialog"
              aria-modal="true"
              aria-label={ariaLabel}
              style={{
                width: `${width}px`,
                maxWidth: '86vw',
                transform: `translate3d(${translatePct}%, 0, 0)`,
                transition: isDragging
                  ? 'none'
                  : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="relative h-[100dvh] bg-white shadow-2xl border-r border-slate-200 flex flex-col overflow-hidden overscroll-contain touch-pan-y pb-[env(safe-area-inset-bottom)] will-change-transform select-none"
            >
              {children}

              {/* Subtle right-side drag grip indicator inside the drawer */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-12 rounded-full bg-slate-300/80"
              />
            </aside>
          </div>
        </Portal>
      )}
    </>
  );
}
