import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

const AUTH_REQUIRED_PREFIXES = ['/admin', '/profile'];
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const TRUSTED_ORIGINS = new Set(['https://khabarcut.in', 'https://www.khabarcut.in']);

const AD_SAFE_CSP = [
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "form-action 'self' https://*.supabase.co https://accounts.google.com https://api.razorpay.com",
  ...(process.env.NODE_ENV === 'production' ? ['upgrade-insecure-requests'] : []),
].join('; ');

const NON_CACHEABLE_PREFIXES = [
  '/admin',
  '/api',
  '/login',
  '/register',
  '/forgot-password',
  '/auth',
  '/oauth',
  '/profile',
  '/saved',
  '/search',
  '/verify-press',
  '/set-password',
];

function shouldEdgeCachePublicHtml(request: NextRequest, pathname: string): boolean {
  if (request.method !== 'GET') return false;
  if (request.nextUrl.search) return false;
  if (request.headers.get('rsc') || request.headers.get('next-router-state-tree')) return false;
  if (
    NON_CACHEABLE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return false;
  }
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-') || c.name.includes('auth-token'));
  return !hasAuthCookie;
}

function applySecurityHeaders(response: NextResponse, pathname: string) {
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(self), interest-cohort=()'
  );
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=63072000; includeSubDomains; preload'
  );
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  response.headers.set('Content-Security-Policy', AD_SAFE_CSP);

  if (pathname.startsWith('/api/admin') || pathname.startsWith('/api/auth/session')) {
    response.headers.set('Cache-Control', 'no-store, max-age=0');
    response.headers.set('Pragma', 'no-cache');
  }
}

function isCrossOriginApiAttack(request: NextRequest): boolean {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith('/api/') || pathname.startsWith('/api/webhooks/')) {
    return false;
  }
  if (!STATE_CHANGING_METHODS.has(request.method.toUpperCase())) {
    return false;
  }

  // Block explicit cross-site admin API requests from browsers
  const fetchSite = request.headers.get('sec-fetch-site')?.toLowerCase();
  if (fetchSite === 'cross-site' && pathname.startsWith('/api/admin/')) {
    return true;
  }

  const originHeader = request.headers.get('origin');
  if (!originHeader) {
    // Allow non-browser/server-to-server requests that do not send Origin
    return false;
  }

  try {
    const parsedOrigin = new URL(originHeader).origin;
    if (parsedOrigin === request.nextUrl.origin || TRUSTED_ORIGINS.has(parsedOrigin)) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isCrossOriginApiAttack(request)) {
    const forbidden = NextResponse.json(
      { error: 'Cross-origin request blocked for security reasons.' },
      { status: 403 }
    );
    applySecurityHeaders(forbidden, pathname);
    return forbidden;
  }

  const needsSessionCheck = AUTH_REQUIRED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  let response = NextResponse.next({
    request: { headers: request.headers },
  });
  let user = null;

  if (needsSessionCheck) {
    const updated = await updateSession(request);
    response = updated.response;
    user = updated.user;
  }

  applySecurityHeaders(response, pathname);

  // Tell Cloudflare CDN edge to cache anonymous public HTML briefly (keeps browsers fresh & admin/API uncached)
  if (shouldEdgeCachePublicHtml(request, pathname)) {
    response.headers.set(
      'Cloudflare-CDN-Cache-Control',
      'public, max-age=120, stale-while-revalidate=300'
    );
  }

  // Guard Admin Dashboard routes
  if (pathname.startsWith('/admin') && !user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirectTo', pathname);
    const redirectRes = NextResponse.redirect(loginUrl);
    applySecurityHeaders(redirectRes, pathname);
    return redirectRes;
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!api/health|api/analytics|api/breaking-news|api/auth/providers|api/public/live-market|api/public/trending|_next/static|_next/image|favicon.ico|sitemap.xml|news-sitemap.xml|robots.txt|ads.txt|a28929cfeb8519ed5d0f4aced5d1dcc9.txt|sw.js|manifest.json|\\.well-known|screenshots|images|icons|offline.html).*)',
  ],
};
