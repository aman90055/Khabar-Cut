'use client';

import * as React from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = React.useState(false);

  const routeKey = `${pathname || ''}?${searchParams?.toString() || ''}`;

  React.useEffect(() => {
    const t = setTimeout(() => setNavigating(false), 0);
    return () => clearTimeout(t);
  }, [routeKey]);

  React.useEffect(() => {
    if (!navigating) return;
    const failSafe = setTimeout(() => setNavigating(false), 12000);
    return () => clearTimeout(failSafe);
  }, [navigating]);

  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      try {
        const dest = new URL(rawHref, window.location.origin);
        if (dest.origin !== window.location.origin) return;
        const current = `${window.location.pathname}${window.location.search}`;
        const next = `${dest.pathname}${dest.search}`;
        if (current !== next) {
          setNavigating(true);
        }
      } catch {
        // Ignore invalid URLs
      }
    };

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  if (!navigating) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[9999] h-1 bg-transparent pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      <div className="h-full bg-gradient-to-r from-[#D90429] via-rose-500 to-amber-400 animate-[pulse_0.9s_ease-in-out_infinite] w-[82%] transition-all duration-300 shadow-[0_0_10px_#D90429]" />
    </div>
  );
}
