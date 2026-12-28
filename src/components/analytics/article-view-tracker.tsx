'use client';

import { useEffect, useRef } from 'react';

function getOrCreateSessionId(): string {
  try {
    let visitorId = localStorage.getItem('kc_visitor_id') || '';
    if (!visitorId) {
      visitorId =
        'kc_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
      localStorage.setItem('kc_visitor_id', visitorId);
    }
    return visitorId;
  } catch {
    try {
      let sessionId = sessionStorage.getItem('kc_session_id') || '';
      if (!sessionId) {
        sessionId =
          'kc_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
        sessionStorage.setItem('kc_session_id', sessionId);
      }
      return sessionId;
    } catch {
      return 'kc_' + Math.random().toString(36).substring(2, 10);
    }
  }
}

export function ArticleViewTracker({ articleId }: { articleId?: string }) {
  const trackedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!articleId || trackedIdRef.current === articleId) return;
    trackedIdRef.current = articleId;

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    if (typeof window !== 'undefined' && currentPath) {
      // Signal global PageViewTracker to skip emitting a duplicate article_id=null row
      (window as unknown as { __kcArticleTrackedPath?: string }).__kcArticleTrackedPath =
        currentPath;
    }

    const sessionId = getOrCreateSessionId();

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
      pagePath: currentPath,
      articleId,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
      sessionId,
      deviceType,
    });

    fetch('/api/analytics/pageview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { views?: number } | null) => {
        window.dispatchEvent(
          new CustomEvent('kc:article-viewed', {
            detail: { articleId, views: json?.views },
          })
        );
      })
      .catch(() => {});
  }, [articleId]);

  return null;
}
