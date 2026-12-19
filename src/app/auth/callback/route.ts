import crypto from 'crypto';
import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { AuthService } from '@/server/services/auth-service';
import { createAuditLog } from '@/middleware/audit';

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://wpqpcdqgovgflrpusgkx.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

function sanitizeRedirectPath(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  if (trimmed.startsWith('/login') || trimmed.startsWith('/register')) {
    return null;
  }
  return trimmed;
}

function redirectNoStore(target: URL, cookiesToCopy: Array<{ name: string; value: string; options?: Record<string, unknown> }>) {
  const res = NextResponse.redirect(target);
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.headers.set('Pragma', 'no-cache');
  for (const { name, value, options } of cookiesToCopy) {
    res.cookies.set(name, value, options);
  }
  return res;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as 'email' | 'magiclink' | 'recovery' | 'invite' | null;
  const oauthError = searchParams.get('error');
  const oauthErrorDesc = searchParams.get('error_description');
  const requestedRedirect = sanitizeRedirectPath(
    searchParams.get('redirectTo') || searchParams.get('next')
  );

  // Buffer cookies directly so NextResponse.redirect NEVER drops Supabase session cookies
  const pendingCookies: Array<{ name: string; value: string; options?: Record<string, unknown> }> = [];

  if (oauthError) {
    const loginUrl = new URL('/login', origin);
    loginUrl.searchParams.set('error', oauthErrorDesc || oauthError);
    if (requestedRedirect) loginUrl.searchParams.set('redirectTo', requestedRedirect);
    return redirectNoStore(loginUrl, pendingCookies);
  }

  try {
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>) {
          pendingCookies.push(...cookiesToSet);
        },
      },
    });

    let authUser = null;
    let accessToken: string | null = null;
    let expiresAt: number | null = null;

    if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error || !data.user) {
        const msg = error?.message || 'Google login failed';
        // Handle duplicate / race callback requests where the first request already consumed the PKCE code
        if (/flow state|code verifier|already been used|invalid grant/i.test(msg)) {
          const {
            data: { user: existingUser },
          } = await supabase.auth.getUser();
          if (existingUser) {
            authUser = existingUser;
          } else {
            const loginUrl = new URL('/login', origin);
            loginUrl.searchParams.set(
              'error',
              'लॉगिन सेशन की समय-सीमा समाप्त हो गई है — कृपया दोबारा Google से साइन इन करें।'
            );
            if (requestedRedirect) loginUrl.searchParams.set('redirectTo', requestedRedirect);
            return redirectNoStore(loginUrl, pendingCookies);
          }
        } else {
          const loginUrl = new URL('/login', origin);
          loginUrl.searchParams.set('error', msg);
          if (requestedRedirect) loginUrl.searchParams.set('redirectTo', requestedRedirect);
          return redirectNoStore(loginUrl, pendingCookies);
        }
      } else {
        authUser = data.user;
        accessToken = data.session?.access_token || null;
        expiresAt = data.session?.expires_at ?? null;
      }
    } else if (tokenHash && type) {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (error || !data.user) {
        const loginUrl = new URL('/login', origin);
        loginUrl.searchParams.set('error', error?.message || 'Verification failed');
        return redirectNoStore(loginUrl, pendingCookies);
      }
      authUser = data.user;
      accessToken = data.session?.access_token || null;
      expiresAt = data.session?.expires_at ?? null;
    } else {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      authUser = user;
    }

    if (!authUser) {
      const loginUrl = new URL('/login', origin);
      loginUrl.searchParams.set('error', 'No active session found after sign-in');
      return redirectNoStore(loginUrl, pendingCookies);
    }

    const dbUser = await AuthService.handleAuthCallback(authUser);

    if (accessToken) {
      const adminSupabase = createAdminClient();
      const userAgent = request.headers.get('user-agent') || 'unknown';
      const ipAddress =
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
      const tokenHashSha = crypto.createHash('sha256').update(accessToken).digest('hex');

      // Log session and audit asynchronously so redirect completes immediately without browser retry
      void Promise.allSettled([
        adminSupabase.from('sessions').insert({
          id: crypto.randomUUID(),
          user_id: dbUser.id,
          token_hash: tokenHashSha,
          expires_at: new Date(
            (expiresAt ?? Math.floor(Date.now() / 1000) + 3600) * 1000
          ).toISOString(),
          ip_address: ipAddress,
          device_info: { userAgent, provider: authUser.app_metadata?.provider || 'google' },
        }),
        createAuditLog({
          userId: dbUser.id,
          action: 'USER_LOGIN',
          entityType: 'session',
          entityId: dbUser.id,
          newValues: {
            email: dbUser.email,
            provider: authUser.app_metadata?.provider || 'google',
            ipAddress,
          },
        }),
      ]);
    }

    const roleSlug = dbUser.role?.slug || 'reader';
    const destination =
      requestedRedirect || (roleSlug !== 'reader' && roleSlug !== 'guest' ? '/admin' : '/');

    return redirectNoStore(new URL(destination, origin), pendingCookies);
  } catch (err: unknown) {
    const loginUrl = new URL('/login', origin);
    loginUrl.searchParams.set(
      'error',
      err instanceof Error ? err.message : 'Authentication callback failed'
    );
    return redirectNoStore(loginUrl, pendingCookies);
  }
}
