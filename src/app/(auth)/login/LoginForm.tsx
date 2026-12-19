'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@/features/auth/schemas';
import type { LoginInput } from '@/features/auth/types';
import { signInWithEmail, signInWithOtp } from '@/features/auth/actions';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import {
  Eye,
  EyeOff,
  AlertCircle,
  Mail,
  Lock,
  KeyRound,
  Sparkles,
  Loader2,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { GoogleSignInButton } from '@/components/auth/google-signin-button';

interface LoginFormProps {
  redirectTo?: string | null;
  oauthError?: string | null;
}

export function LoginForm({ redirectTo = null, oauthError = null }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resolvedRedirectTo = redirectTo || searchParams?.get('redirectTo') || null;
  const rawOauthError = oauthError || searchParams?.get('error') || null;
  const resolvedOauthError = rawOauthError
    ? /flow state|flow_state_not_found/i.test(rawOauthError)
      ? 'लॉगिन सेशन की समय-सीमा समाप्त हो गई है — कृपया दोबारा Google से साइन इन करें।'
      : rawOauthError
    : null;
  const [authType, setAuthType] = React.useState<'password' | 'otp'>('password');

  // If a duplicate OAuth callback bounced back to /login?error=flow_state... while already logged in, proceed smoothly
  React.useEffect(() => {
    if (!rawOauthError || !/flow state|flow_state_not_found/i.test(rawOauthError)) return;
    let active = true;
    const supabase = createClient();
    supabase.auth
      .getUser()
      .then(({ data: { user } }) => {
        if (active && user) {
          router.replace(resolvedRedirectTo || '/');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [rawOauthError, resolvedRedirectTo, router]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [otpSent, setOtpSent] = React.useState(false);
  const [otpEmail, setOtpEmail] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginInput) => {
    setIsSubmitting(true);
    try {
      const res = await signInWithEmail(data);
      if (res.success) {
        toast.success('सफलतापूर्वक लॉगिन हो गया!');
        const userRole = res.user?.role?.slug || 'reader';
        const destination = resolvedRedirectTo || (userRole !== 'reader' ? '/admin' : '/');
        router.replace(destination);
      } else {
        toast.error(res.error || 'लॉगिन विफल रहा');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'लॉगिन विफल रहा');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpEmail) {
      toast.error('कृपया ईमेल दर्ज करें');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await signInWithOtp({ email: otpEmail });
      if (res.success) {
        toast.success('आपके ईमेल पर लॉगिन लिंक भेज दिया गया है!');
        setOtpSent(true);
      } else {
        toast.error(res.error || 'OTP लिंक भेजने में त्रुटि आई');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'OTP लिंक भेजने में त्रुटि आई');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Heading */}
      <div className="space-y-1 text-center lg:text-left">
        <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D90429]/10 text-[#D90429] dark:bg-rose-500/20 dark:text-rose-300 text-[10px] font-black uppercase tracking-wider">
          <Sparkles className="w-3 h-3" /> सदस्य एवं स्टाफ लॉगिन
        </span>
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
          अपने अकाउंट में साइन इन करें
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Khabar Cut पर आपका स्वागत है — आगे बढ़ने के लिए लॉगिन चुनें
        </p>
      </div>

      {resolvedOauthError && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{resolvedOauthError}</span>
        </div>
      )}

      {/* Google One-Tap Button */}
      <GoogleSignInButton redirectTo={resolvedRedirectTo} />

      <div className="relative flex items-center py-0.5">
        <div className="flex-grow border-t border-slate-200 dark:border-white/10" />
        <span className="shrink mx-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
          या ईमेल से (OR)
        </span>
        <div className="flex-grow border-t border-slate-200 dark:border-white/10" />
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-[#070C18] p-1 rounded-2xl border border-slate-200/80 dark:border-white/10">
        <button
          type="button"
          onClick={() => setAuthType('password')}
          className={`flex items-center justify-center gap-1.5 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${
            authType === 'password'
              ? 'bg-white dark:bg-[#131F3A] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          <span>पासवर्ड से</span>
        </button>
        <button
          type="button"
          onClick={() => setAuthType('otp')}
          className={`flex items-center justify-center gap-1.5 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer ${
            authType === 'otp'
              ? 'bg-white dark:bg-[#131F3A] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>OTP / मैजिक लिंक</span>
        </button>
      </div>

      {authType === 'password' ? (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              ईमेल पता (Email)
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                {...register('email')}
                type="email"
                autoComplete="email"
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-[#070C18] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:border-[#D90429] focus:bg-white dark:focus:bg-[#070C18] focus:ring-2 focus:ring-[#D90429]/15 focus:outline-none transition-all"
                placeholder="you@example.com"
              />
            </div>
            {errors.email && (
              <p className="text-xs text-red-500 font-semibold">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                पासवर्ड (Password)
              </label>
              <Link
                href="/forgot-password"
                className="text-[11px] font-extrabold text-[#D90429] dark:text-rose-400 hover:underline"
              >
                पासवर्ड भूल गए?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                {...register('password')}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-[#070C18] pl-10 pr-10 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:border-[#D90429] focus:bg-white dark:focus:bg-[#070C18] focus:ring-2 focus:ring-[#D90429]/15 focus:outline-none transition-all"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-red-500 font-semibold">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 rounded-xl bg-gradient-to-r from-[#D90429] to-rose-600 hover:from-[#b50321] hover:to-rose-700 disabled:opacity-60 text-white text-sm font-black shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>लॉगिन हो रहा है...</span>
              </>
            ) : (
              <>
                <span>लॉगिन करें (Sign In)</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              ईमेल पता (Email)
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={otpEmail}
                onChange={(e) => setOtpEmail(e.target.value)}
                disabled={otpSent}
                className="w-full rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-[#070C18] pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:border-[#D90429] focus:ring-2 focus:ring-[#D90429]/15 focus:outline-none transition-all disabled:opacity-60"
                placeholder="you@example.com"
              />
            </div>
          </div>

          {otpSent ? (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-2xl p-4 text-center space-y-2">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
              <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                आपके ईमेल इनबॉक्स में तुरंत लॉगिन मैजिक लिंक भेज दिया गया है!
              </p>
              <button
                type="button"
                onClick={() => setOtpSent(false)}
                className="text-xs font-extrabold text-[#D90429] hover:underline cursor-pointer"
              >
                ईमेल बदलें / दोबारा भेजें
              </button>
            </div>
          ) : (
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-[#D90429] to-rose-600 hover:from-[#b50321] hover:to-rose-700 disabled:opacity-60 text-white text-sm font-black shadow-lg shadow-red-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>लिंक भेजा जा रहा है...</span>
                </>
              ) : (
                <>
                  <span>मैजिक लिंक भेजें (Send Link)</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          )}
        </form>
      )}

      <div className="pt-3 border-t border-slate-100 dark:border-white/10 text-center space-y-2">
        <p className="text-xs text-slate-600 dark:text-slate-400">
          नए पाठक हैं?{' '}
          <Link href="/register" className="text-[#D90429] dark:text-rose-400 hover:underline font-extrabold">
            नया अकाउंट बनाएं (Create Account) →
          </Link>
        </p>
        <p className="text-[10px] text-slate-400">
          लॉगिन करके आप हमारी{' '}
          <Link href="/terms" className="underline hover:text-slate-600 dark:hover:text-slate-200">
            शर्तों
          </Link>{' '}
          व{' '}
          <Link href="/privacy" className="underline hover:text-slate-600 dark:hover:text-slate-200">
            गोपनीयता नीति
          </Link>{' '}
          से सहमत होते हैं।
        </p>
      </div>
    </div>
  );
}
