'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

function matchesTrackedArticlePath(pathname: string): boolean {
  if (typeof window === 'undefined') return false;
  const tracked = (window as unknown as { __kcArticleTrackedPath?: string }).__kcArticleTrackedPath;
  if (!tracked) return false;
  if (tracked === pathname) return true;
  try {
    return decodeURIComponent(tracked) === decodeURIComponent(pathname);
  } catch {
    return false;
  }
}

export function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    // Avoid tracking admin, auth, profile or internal API routes
    if (
      !pathname ||
      pathname.startsWith('/admin') ||
      pathname.startsWith('/api') ||
      pathname.startsWith('/login') ||
      pathname.startsWith('/signup') ||
      pathname.startsWith('/profile') ||
      pathname.startsWith('/verify-press')
    ) {
      return;
    }

    const fullPath = searchParams?.toString()
      ? `${pathname}?${searchParams.toString()}`
      : pathname;

    if (lastPath.current === fullPath) return;

    // Defer briefly so ArticleViewTracker (when mounted on article pages) claims the route
    // with its articleId first, preventing duplicate pageview rows in analytics.
    const timer = setTimeout(() => {
      if (matchesTrackedArticlePath(pathname)) {
        lastPath.current = fullPath;
        return;
      }

      lastPath.current = fullPath;

      let sessionId = '';
      try {
        sessionId = localStorage.getItem('kc_visitor_id') || '';
        if (!sessionId) {
          sessionId =
            'kc_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
          localStorage.setItem('kc_visitor_id', sessionId);
        }
      } catch {
        try {
          sessionId = sessionStorage.getItem('kc_session_id') || '';
          if (!sessionId) {
            sessionId =
              'kc_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
            sessionStorage.setItem('kc_session_id', sessionId);
          }
        } catch {
          sessionId = 'kc_' + Math.random().toString(36).substring(2, 10);
        }
      }

      let deviceType = 'Desktop';
      if (typeof window !== 'undefined' && window.navigator) {
        const ua = navigator.userAgent.toLowerCase();
        if (/tablet|ipad|playbook|silk/i.test(ua)) {
          deviceType = 'Tablet';
        } else if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) {
          deviceType = 'Mobile';
        }
      }

      const payload = JSON.stringify({
        pagePath: fullPath,
        referrer: typeof document !== 'undefined' ? document.referrer : '',
        sessionId,
        deviceType,
      });

      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        navigator.sendBeacon(
          '/api/analytics/pageview',
          new Blob([payload], { type: 'application/json' })
        );
      } else {
        fetch('/api/analytics/pageview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [pathname, searchParams]);

  return null;
}
