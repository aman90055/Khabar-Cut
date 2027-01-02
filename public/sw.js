const CACHE_VERSION = 'v4';
const SHELL_CACHE = `khabarcut-shell-${CACHE_VERSION}`;
const STATIC_CACHE = `khabarcut-static-${CACHE_VERSION}`;
const OFFLINE_URL = '/offline.html';

const PRECACHE_ASSETS = [
  OFFLINE_URL,
  '/logo.png',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-192-maskable.png',
  '/icons/icon-512.png',
];

const BYPASS_PREFIXES = [
  '/api/',
  '/admin',
  '/login',
  '/register',
  '/forgot-password',
  '/auth',
  '/oauth',
  '/profile',
  '/_next/data/',
];

const STATIC_PREFIXES = [
  '/_next/static/',
  '/icons/',
  '/screenshots/',
];

const STATIC_EXACT = new Set([
  '/logo.png',
  '/favicon.ico',
  '/manifest.json',
  '/icon.png',
  '/apple-icon.png',
  OFFLINE_URL,
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if ('navigationPreload' in self.registration) {
        try {
          await self.registration.navigationPreload.enable();
        } catch {
          // Ignore browsers that block navigation preload
        }
      }
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== STATIC_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only handle same-origin http(s) requests
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Never intercept Next.js RSC payloads, APIs, auth or admin routes
  if (url.searchParams.has('_rsc') || url.searchParams.has('redirectTo')) return;
  if (BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;

  // Network-first for HTML page navigations with retry + branded offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const preloadResponse = await event.preloadResponse;
          if (preloadResponse && preloadResponse.status < 500) return preloadResponse;
        } catch {
          // Ignore failed navigation preload and fall through to live fetch
        }
        try {
          return await fetch(request);
        } catch {
          try {
            return await fetch(request.url, { cache: 'no-store', credentials: 'same-origin' });
          } catch {
            const cache = await caches.open(SHELL_CACHE);
            const fallback = await cache.match(OFFLINE_URL);
            if (fallback) return fallback;
            return new Response(
              '<!doctype html><html lang="hi"><head><meta charset="utf-8"><title>Offline - Khabar Cut</title></head><body style="font-family:sans-serif;text-align:center;padding:48px"><h1>आप ऑफ़लाइन हैं</h1><p>कृपया इंटरनेट कनेक्शन जांचकर पुनः प्रयास करें।</p></body></html>',
              { headers: { 'Content-Type': 'text/html; charset=utf-8' }, status: 503 }
            );
          }
        }
      })()
    );
    return;
  }

  // Stale-while-revalidate for immutable static assets only
  const isStaticAsset =
    STATIC_EXACT.has(url.pathname) ||
    STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));

  if (isStaticAsset) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await caches.match(request);
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              cache.put(request, response.clone()).catch(() => undefined);
            }
            return response;
          })
          .catch(() => undefined);

        return cached || (await networkPromise) || Response.error();
      })()
    );
  }
});

// Push notification handler (ready for Web Push / FCM notifications)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Khabar Cut News',
    body: 'नई ताज़ा खबर पढ़ें',
    url: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || payload.url,
        icon: parsed.icon || '/icons/icon-192.png',
        image: parsed.image || undefined,
        tag: parsed.tag || 'khabarcut-news',
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/icons/icon-192.png',
      badge: '/icons/icon-192-maskable.png',
      ...(payload.image ? { image: payload.image } : {}),
      tag: payload.tag || 'khabarcut-news',
      data: { url: payload.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/';

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          await client.focus();
          if ('navigate' in client) {
            await client.navigate(targetUrl).catch(() => undefined);
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});

// Background sync hook for retrying offline shell warm-up
self.addEventListener('sync', (event) => {
  if (event.tag === 'khabarcut-sync-shell') {
    event.waitUntil(
      caches.open(SHELL_CACHE).then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
    );
  }
});

// Periodic background sync hook to keep app shell and manifest fresh
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'khabarcut-refresh-shell') {
    event.waitUntil(
      caches.open(SHELL_CACHE).then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
    );
  }
});
