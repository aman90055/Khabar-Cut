'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Home,
  KeyRound,
  Loader2,
  LogIn,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { OAuthAuthorizationDetails } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';

const SCOPE_LABELS: Record<string, { title: string; desc: string }> = {
  openid: {
    title: 'OpenID पहचान (OpenID Connect)',
    desc: 'आपकी विशिष्ट यूज़र आईडी की पुष्टि करने के लिए',
  },
  profile: {
    title: 'प्रोफ़ाइल जानकारी (Profile)',
    desc: 'आपका नाम और प्रोफ़ाइल अवतार देखने के लिए',
  },
  email: {
    title: 'ईमेल पता (Email Address)',
    desc: 'आपका पंजीकृत ईमेल पता देखने के लिए',
  },
  phone: {
    title: 'फ़ोन नंबर (Phone)',
    desc: 'आपका सत्यापित फ़ोन नंबर देखने के लिए',
  },
};

export function OAuthConsentClient({
  authorizationId,
}: {
  authorizationId: string | null;
}) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(Boolean(authorizationId));
  const [submitting, setSubmitting] = useState<'approve' | 'deny' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<OAuthAuthorizationDetails | null>(null);
  const [redirectingUrl, setRedirectingUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!authorizationId) return;

    let cancelled = false;

    async function loadConsent(authId: string) {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (cancelled) return;

        if (!user) {
          const nextPath = `/oauth/consent?authorization_id=${encodeURIComponent(
            authId
          )}`;
          router.replace(`/login?redirectTo=${encodeURIComponent(nextPath)}`);
          return;
        }

        const { data, error: oauthErr } =
          await supabase.auth.oauth.getAuthorizationDetails(authId);

        if (cancelled) return;

        if (oauthErr || !data) {
          setError(
            oauthErr?.message ||
              'OAuth अनुमति विवरण लोड नहीं हो सका। संभव है यह अनुरोध समाप्त (expire) हो गया हो।'
          );
          setLoading(false);
          return;
        }

        if ('redirect_url' in data && data.redirect_url) {
          setRedirectingUrl(data.redirect_url);
          window.location.assign(data.redirect_url);
          return;
        }

        if ('authorization_id' in data) {
          setDetails(data);
        } else {
          setError('अमान्य OAuth अनुमति डेटा प्राप्त हुआ।');
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'अनुरोध सत्यापित करने में त्रुटि हुई।'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadConsent(authorizationId);
    return () => {
      cancelled = true;
    };
  }, [authorizationId, router, supabase]);

  async function handleDecision(decision: 'approve' | 'deny') {
    if (!authorizationId || submitting) return;
    setSubmitting(decision);
    setError(null);
    try {
      const result =
        decision === 'approve'
          ? await supabase.auth.oauth.approveAuthorization(authorizationId, {
              skipBrowserRedirect: true,
            })
          : await supabase.auth.oauth.denyAuthorization(authorizationId, {
              skipBrowserRedirect: true,
            });

      if (result.error || !result.data?.redirect_url) {
        setError(
          result.error?.message ||
            'OAuth निर्णय सहेजने में त्रुटि हुई। कृपया पुनः प्रयास करें।'
        );
        setSubmitting(null);
        return;
      }

      setRedirectingUrl(result.data.redirect_url);
      window.location.assign(result.data.redirect_url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'OAuth निर्णय पूरा करने में समस्या आई।'
      );
      setSubmitting(null);
    }
  }

  const scopes = details?.scope
    ? details.scope
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#070B13] text-gray-900 dark:text-gray-100 flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#0F172A] shadow-xl overflow-hidden">
        {/* Top brand bar */}
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gray-50/70 dark:bg-white/[0.02]">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#D32F2F] text-white font-black text-sm shadow-sm">
              KC
            </span>
            <div className="leading-tight">
              <p className="text-sm font-extrabold tracking-tight text-gray-900 dark:text-white group-hover:text-[#D32F2F] transition-colors">
                KHABAR CUT
              </p>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                OAuth 2.1 Consent Portal
              </p>
            </div>
          </Link>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            Active
          </span>
        </div>

        <div className="p-6 sm:p-7">
          {loading ? (
            <div className="py-10 flex flex-col items-center text-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#D32F2F]" />
              <p className="text-sm font-semibold">
                OAuth अनुमति अनुरोध की जाँच की जा रही है…
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Verifying your session and authorization request
              </p>
            </div>
          ) : redirectingUrl ? (
            <div className="py-8 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400" />
              <p className="text-base font-bold">
                सत्यापन पूरा — वापस रीडायरेक्ट किया जा रहा है…
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 break-all max-w-full">
                {redirectingUrl}
              </p>
            </div>
          ) : !authorizationId ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-500/10 text-[#D32F2F] shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold">
                    OAuth 2.1 अनुमति पृष्ठ (Consent Endpoint)
                  </h1>
                  <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                    यह रूट (<code className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-xs">/oauth/consent</code>)
                    Supabase OAuth 2.1 Server के लिए सक्रिय है। जब कोई तृतीय-पक्ष ऐप
                    <code className="mx-1 px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-xs">
                      ?authorization_id=...
                    </code>
                    के साथ यूज़र को यहाँ भेजता है, तब अनुमति कार्ड दिखता है।
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 p-4 text-xs sm:text-sm space-y-2 text-amber-950 dark:text-amber-100">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  Google लॉगिन ऑन करने के लिए ध्यान दें:
                </p>
                <p className="text-xs leading-relaxed opacity-90">
                  Supabase Dashboard में <strong>OAuth Server</strong> (यह पेज) और{' '}
                  <strong>Sign In / Providers → Google</strong> अलग-अलग सेटिंग्स हैं। वेबसाइट पर
                  &ldquo;Continue with Google&rdquo; बटन चालू करने के लिए Supabase में{' '}
                  <strong>Authentication → Sign In / Providers → Google</strong> खोलकर अपना
                  Google Client ID व Client Secret सेव करें।
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D32F2F] hover:bg-[#B71C1C] text-white text-sm font-bold transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  लॉगिन पेज पर जाएँ
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-white/5 text-sm font-semibold transition-colors"
                >
                  <Home className="w-4 h-4" />
                  होम पेज
                </Link>
              </div>
            </div>
          ) : error ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-4 flex items-start gap-3">
                <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div>
                  <h1 className="text-base font-bold text-red-900 dark:text-red-200">
                    अनुमति अनुरोध मान्य नहीं है
                  </h1>
                  <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                    {error}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D32F2F] hover:bg-[#B71C1C] text-white text-sm font-bold transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  पुनः लॉगिन करें
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-white/5 text-sm font-semibold transition-colors"
                >
                  <Home className="w-4 h-4" />
                  होम पेज पर जाएँ
                </Link>
              </div>
            </div>
          ) : details ? (
            <div className="space-y-5">
              {/* Client Info */}
              <div className="flex items-center gap-3.5">
                {details.client.logo_uri ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={details.client.logo_uri}
                    alt={details.client.name}
                    className="w-12 h-12 rounded-xl object-cover border border-gray-200 dark:border-gray-700 bg-white"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#D32F2F]/10 text-[#D32F2F] flex items-center justify-center font-black text-lg border border-[#D32F2F]/20">
                    {details.client.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h1 className="text-lg font-extrabold truncate">
                    {details.client.name}
                  </h1>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    आपके Khabar Cut खाते तक पहुँच चाहता है
                  </p>
                  {details.client.uri && (
                    <a
                      href={details.client.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline mt-0.5 truncate max-w-full"
                    >
                      {details.client.uri}
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}
                </div>
              </div>

              {/* Signed in user */}
              <div className="rounded-xl bg-gray-50 dark:bg-white/[0.04] border border-gray-200 dark:border-gray-800 px-4 py-3 flex items-center gap-2.5 text-sm">
                <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs text-gray-500 dark:text-gray-400 block">
                    वर्तमान लॉगिन खाता:
                  </span>
                  <span className="font-semibold truncate block">
                    {details.user.email}
                  </span>
                </div>
              </div>

              {/* Requested Scopes */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
                  माँगी गई अनुमतियाँ (Requested Permissions)
                </p>
                {scopes.length > 0 ? (
                  <ul className="space-y-2">
                    {scopes.map((scope) => {
                      const info = SCOPE_LABELS[scope];
                      return (
                        <li
                          key={scope}
                          className="rounded-xl border border-gray-200 dark:border-gray-800 px-3.5 py-2.5 flex items-start gap-2.5"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold">
                              {info ? info.title : scope}
                            </p>
                            {info && (
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {info.desc}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    मूलभूत पहचान सत्यापन (Basic identity verification)
                  </p>
                )}
              </div>

              {/* Redirect URI info */}
              <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                अनुमति देने पर आपको{' '}
                <code className="px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800 break-all">
                  {details.redirect_uri}
                </code>{' '}
                पर भेजा जाएगा।
              </p>

              {/* Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => handleDecision('deny')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-white/5 text-sm font-bold disabled:opacity-60 transition-colors"
                >
                  {submitting === 'deny' && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  अस्वीकार करें (Deny)
                </button>
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => handleDecision('approve')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D32F2F] hover:bg-[#B71C1C] text-white text-sm font-bold disabled:opacity-60 transition-colors"
                >
                  {submitting === 'approve' && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  अनुमति दें (Approve)
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
