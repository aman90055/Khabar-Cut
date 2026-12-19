'use client';

import * as React from 'react';
import { Loader2, AlertCircle, Copy, Check, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';

interface GoogleSignInButtonProps {
  redirectTo?: string | null;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function GoogleSignInButton({
  redirectTo,
  label = 'Google से लॉगिन करें (Continue with Google)',
  compact = false,
  className = '',
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = React.useState(false);
  const [configNotice, setConfigNotice] = React.useState<string | null>(null);
  const [callbackUrl, setCallbackUrl] = React.useState<string | null>(null);
  const [showAdminSetup, setShowAdminSetup] = React.useState(false);
  const [copiedCallback, setCopiedCallback] = React.useState(false);
  const [googleEnabled, setGoogleEnabled] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    let active = true;
    fetch('/api/auth/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { google?: boolean; callbackUrl?: string } | null) => {
        if (!active || !json) return;
        setGoogleEnabled(Boolean(json.google));
        if (json.callbackUrl) setCallbackUrl(json.callbackUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setConfigNotice(null);

    try {
      if (googleEnabled === false) {
        setConfigNotice(
          'Google लॉगिन अभी सेटअप मोड में है — कृपया नीचे ईमेल पासवर्ड या One-Time OTP से तुरंत लॉगिन करें।'
        );
        toast.info('कृपया नीचे ईमेल या OTP से लॉगिन करें');
        setLoading(false);
        return;
      }

      const supabase = createClient();
      const targetCallback = new URL('/auth/callback', window.location.origin);
      if (redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')) {
        targetCallback.searchParams.set('redirectTo', redirectTo);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: targetCallback.toString(),
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        if (/unsupported provider|not enabled/i.test(error.message)) {
          setGoogleEnabled(false);
          setConfigNotice(
            'Google लॉगिन अभी सेटअप मोड में है — कृपया नीचे ईमेल पासवर्ड या One-Time OTP से तुरंत लॉगिन करें।'
          );
          setLoading(false);
          return;
        }
        throw error;
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Google लॉगिन शुरू करने में त्रुटि आई');
      setLoading(false);
    }
  };

  const handleCopyCallback = async () => {
    if (!callbackUrl) return;
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      toast.success('Callback URL कॉपी हो गया');
      setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      toast.error('कॉपी नहीं हो सका');
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading}
        className={`w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#070C18] hover:bg-slate-50 dark:hover:bg-white/5 text-slate-800 dark:text-slate-100 font-extrabold shadow-sm hover:shadow transition-all cursor-pointer disabled:opacity-60 ${
          compact ? 'h-9 px-3.5 text-xs' : 'h-11 px-4 text-sm'
        } ${className}`}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />
        ) : (
          <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.225 1.18-3.24 0-5.99-2.19-6.975-5.13H1.015v3.14C3.035 21.19 7.215 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.025 14.04A7.2 7.2 0 0 1 4.65 12c0-.71.13-1.4.375-2.04V6.82H1.015A11.98 11.98 0 0 0 0 12c0 1.94.465 3.77 1.015 5.18l4.01-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.8 0 3.415.62 4.685 1.84l3.51-3.51C18.075 1.19 15.295 0 12 0 7.215 0 3.035 2.81 1.015 6.82l4.01 3.14C6.01 7.02 8.76 4.75 12 4.75Z"
            />
          </svg>
        )}
        <span>{loading ? 'Google से जुड़ रहे हैं...' : label}</span>
      </button>

      {configNotice && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-left text-[11px] font-medium text-amber-800 dark:text-amber-300 space-y-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{configNotice}</span>
          </div>

          {callbackUrl && (
            <div className="pt-1 border-t border-amber-200/70 dark:border-amber-900/50">
              <button
                type="button"
                onClick={() => setShowAdminSetup((v) => !v)}
                className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
              >
                <span>Admin Setup Info</span>
                <ChevronDown className={`w-3 h-3 transition-transform ${showAdminSetup ? 'rotate-180' : ''}`} />
              </button>

              {showAdminSetup && (
                <div className="mt-2 space-y-1.5 text-[10px] text-amber-900/90 dark:text-amber-200">
                  <p>
                    Supabase Dashboard → Authentication → Providers → Google में Client ID व Secret जोड़कर ऑन करें और Google Console में यह Authorized Redirect URI डालें:
                  </p>
                  <div className="flex items-center gap-1.5 bg-white/80 dark:bg-zinc-900/80 border border-amber-200 dark:border-amber-800 rounded-lg px-2 py-1.5">
                    <code className="flex-1 truncate font-mono text-[10px] select-all">
                      {callbackUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyCallback()}
                      className="p-1 rounded hover:bg-amber-100 dark:hover:bg-amber-900/40 shrink-0"
                      title="Copy callback URL"
                    >
                      {copiedCallback ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
