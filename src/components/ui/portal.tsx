'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';

const emptySubscribe = () => () => {};

let scrollLockCount = 0;
let prevBodyOverflow = '';

interface PortalProps {
  children: React.ReactNode;
  lockScroll?: boolean;
  onEscape?: () => void;
}

/**
 * Renders overlay content directly under document.body so sticky headers,
 * sidebars, backdrop-blur, overflow-hidden, or transforms can never trap
 * or overlap modals, drawers, lightboxes, or fullscreen viewers.
 *
 * Global Z-Index Hierarchy:
 * - z-10:      In-card badges / media overlays
 * - z-20:      In-page sticky toolbars (below shell headers)
 * - z-30:      Floating triggers (AI button, Top 10 handle) & ePaper bar
 * - z-40:      Admin sticky topbar (AdminHeader)
 * - z-50:      Public mobile bottom nav
 * - z-[200]:   Public sticky header
 * - z-[250]:   Public header dropdowns & mega menu
 * - z-[260]:   Article reading progress bar
 * - z-[9000]:  Standard portaled modals, drawers, fullscreen viewers
 * - z-[9050]:  AI Assistant slide-out drawer
 * - z-[9500]:  Floating transient feedback (toasts inside viewers)
 * - z-[9900]:  High-priority overlays (Press ID Card Studio)
 * - z-[9950]:  Nested picker overlay (Media Library Picker)
 * - z-[9999]:  Top route navigation progress bar
 */
export function Portal({ children, lockScroll = false, onEscape }: PortalProps) {
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  React.useEffect(() => {
    if (!mounted || !lockScroll) return;
    if (scrollLockCount === 0) {
      prevBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    scrollLockCount += 1;
    return () => {
      scrollLockCount = Math.max(0, scrollLockCount - 1);
      if (scrollLockCount === 0) {
        document.body.style.overflow = prevBodyOverflow;
      }
    };
  }, [mounted, lockScroll]);

  React.useEffect(() => {
    if (!mounted || !onEscape) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEscape();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mounted, onEscape]);

  if (!mounted) return null;
  return createPortal(children, document.body);
}
