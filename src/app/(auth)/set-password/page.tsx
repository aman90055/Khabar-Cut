'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, KeyRound, CheckCircle2, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';

export default function SetPasswordPage() {
  const router = useRouter();
  const [checking, setChecking] = React.useState(true);
  const [hasSession, setHasSession] = React.useState(false);
  const [userEmail, setUserEmail] = React.useState<string>('');
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [password, setPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showPass, setShowPass] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const supabase = createClient();

    async function initSession() {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get('code');
        const tokenHash = url.searchParams.get('token_hash');
        const type = url.searchParams.get('type') as
          | 'recovery'
          | 'invite'
          | 'email'
          | 'magiclink'
          | null;

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          window.history.replaceState({}, '', '/set-password');
        } else if (tokenHash && type) {
          const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
          if (error) throw error;
          window.history.replaceState({}, '', '/set-password');
        } else if (window.location.hash.includes('access_token=')) {
          const hashParams = new URLSearchParams(window.location.hash.slice(1));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          if (accessToken && refreshToken) {
            const { error } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (error) throw error;
            window.history.replaceState({}, '', '/set-password');
          }
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!active) return;

        if (user) {
          setHasSession(true);
          setUserEmail(user.email || '');
        } else {
          setErrorMsg(
            'यह लिंक समाप्त हो गया है या अमान्य है। कृपया एडमिन से नया वेलकम ईमेल भेजने को कहें या "Forgot Password" का उपयोग करें।'
          );
        }
      } catch (err: unknown) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? `लिंक सत्यापित नहीं हो सका: ${err.message}`
            : 'लिंक सत्यापित नहीं हो सका। कृपया नया ईमेल लिंक मंगाएँ।'
        );
      } finally {
        if (active) setChecking(false);
      }
    }

    void initSession();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('दोनों पासवर्ड एक जैसे होने चाहिए।');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      setDone(true);
      toast.success('पासवर्ड सफलतापूर्वक सेट हो गया!');
      setTimeout(() => {
        router.push('/admin');
        router.refresh();
      }, 1500);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'पासवर्ड सेट करने में त्रुटि आई।');
    } finally {
      setSaving(false);
    }
  };

  if (checking) {
    return (
      <div className="py-10 text-center space-y-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#D71920] mx-auto" />
        <p className="text-xs font-semibold text-zinc-500">आपके इनवाइट लिंक की पुष्टि की जा रही है...</p>
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-6 text-center space-y-3">
        <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
        <h3 className="text-base font-black text-emerald-800 dark:text-emerald-300">
          पासवर्ड सेट हो गया!
        </h3>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          आपको न्यूज़ रूम डैशबोर्ड पर भेजा जा रहा है...
        </p>
        <Link href="/admin" className="inline-block text-xs font-bold text-[#D71920] hover:underline">
          सीधे डैशबोर्ड खोलें →
        </Link>
      </div>
    );
  }

  if (!hasSession) {
    return (
      <div className="space-y-4 text-center">
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-5 space-y-2">
          <KeyRound className="w-7 h-7 text-[#D71920] mx-auto" />
          <p className="text-sm font-bold text-red-700 dark:text-red-300">लिंक मान्य नहीं है</p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{errorMsg}</p>
        </div>
        <div className="flex flex-col gap-2">
          <Link
            href="/forgot-password"
            className="inline-flex items-center justify-center rounded-lg bg-[#D71920] hover:bg-red-700 text-white text-xs font-bold py-2.5 px-4"
          >
            नया रीसेट लिंक मंगाएँ
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-zinc-600 dark:text-zinc-400 hover:text-[#D71920]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> लॉगिन पेज पर वापस जाएं
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="text-center space-y-1">
        <h3 className="text-lg font-black text-zinc-900 dark:text-zinc-50">
          नया पासवर्ड सेट करें
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          खाता: <span className="font-semibold text-zinc-800 dark:text-zinc-200">{userEmail}</span>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
            नया पासवर्ड (कम से कम 8 अक्षर)
          </label>
          <div className="relative">
            <input
              type={showPass ? 'text' : 'password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-zinc-200 bg-white pl-3.5 pr-10 py-2.5 text-sm focus:border-[#D71920] focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute right-3 top-2.5 text-zinc-400"
              aria-label="पासवर्ड दिखाएँ या छुपाएँ"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
            पासवर्ड की पुष्टि करें
          </label>
          <input
            type={showPass ? 'text' : 'password'}
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="दोबारा पासवर्ड दर्ज करें"
            className="w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-sm focus:border-[#D71920] focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
          />
        </div>

        <Button
          type="submit"
          disabled={saving}
          className="w-full h-11 text-sm font-bold bg-[#D71920] hover:bg-red-700 text-white gap-2"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          पासवर्ड सेव करें व आगे बढ़ें
        </Button>
      </form>
    </div>
  );
}
