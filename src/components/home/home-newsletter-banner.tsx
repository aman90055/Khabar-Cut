'use client';

import * as React from 'react';
import { Loader2, CheckCircle2 } from 'lucide-react';

export function HomeNewsletterBanner({ variant = 'hero' }: { variant?: 'hero' | 'card' }) {
  const [email, setEmail] = React.useState('');
  const [agreed, setAgreed] = React.useState(false);
  const [status, setStatus] = React.useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [msg, setMsg] = React.useState('');
  const checkboxId = React.useId();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setStatus('error');
      setMsg('Please enter a valid email address.');
      return;
    }
    if (!agreed) {
      setStatus('error');
      setMsg('Please agree to receive newsletters.');
      return;
    }

    setStatus('loading');
    setMsg('');
    try {
      const res = await fetch('/api/public/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Could not subscribe right now.');
      }
      setStatus('success');
      setMsg(
        json?.already
          ? 'You are already subscribed to Khabar Cut newsletters.'
          : 'Thank you! You are now subscribed.'
      );
      setEmail('');
      setAgreed(false);
    } catch (err: unknown) {
      setStatus('error');
      setMsg(err instanceof Error ? err.message : 'Please try again later.');
    }
  };

  if (variant === 'card') {
    return (
      <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(16,26,44,0.04)]">
        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status === 'error') setStatus('idle');
            }}
            placeholder="Enter your email"
            aria-label="Enter your email"
            className="w-full h-11 px-4 rounded-lg bg-white dark:bg-[#0B1220] border border-[#D4D9E2] dark:border-[#24344F] text-[#171A21] dark:text-white placeholder:text-[#727B89] text-sm focus:outline-none focus:border-[#CC0000] focus:ring-2 focus:ring-[#CC0000]/15 transition-colors"
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="w-full h-11 rounded-lg bg-[#CC0000] hover:bg-[#A30000] disabled:opacity-65 text-white font-extrabold text-xs uppercase tracking-[0.06em] transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" />}
            SUBSCRIBE
          </button>

          <label
            htmlFor={checkboxId}
            className="flex items-center gap-2.5 text-xs text-[#4A5568] dark:text-slate-300 cursor-pointer select-none pt-0.5"
          >
            <input
              id={checkboxId}
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                if (status === 'error') setStatus('idle');
              }}
              className="w-4 h-4 rounded border border-[#CBD2DC] dark:border-[#334155] accent-[#CC0000] cursor-pointer shrink-0"
            />
            <span>I agree to receive newsletters</span>
          </label>

          {msg && (
            <p
              className={`text-xs font-semibold flex items-center gap-1.5 ${
                status === 'error'
                  ? 'text-[#CC0000] dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {status === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{msg}</span>
            </p>
          )}
        </form>
      </div>
    );
  }

  return (
    <section
      id="newsletter"
      aria-label="Newsletter Subscription"
      className="rounded-2xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] px-4 py-4 sm:px-6 sm:py-5 shadow-[0_1px_4px_rgba(16,26,44,0.05)] scroll-mt-24"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        <div className="flex flex-col sm:flex-row items-stretch gap-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status === 'error') setStatus('idle');
            }}
            placeholder="Enter your email"
            aria-label="Enter your email"
            className="flex-1 min-w-0 h-11 sm:h-12 px-4 rounded-lg bg-white dark:bg-[#0B1220] border border-[#D4D9E2] dark:border-[#24344F] text-[#171A21] dark:text-white placeholder:text-[#727B89] text-sm focus:outline-none focus:border-[#CC0000] focus:ring-2 focus:ring-[#CC0000]/15 transition-colors"
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="h-11 sm:h-12 px-8 sm:px-10 rounded-lg bg-[#CC0000] hover:bg-[#A30000] disabled:opacity-65 text-white font-extrabold text-[13px] uppercase tracking-[0.06em] transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-2"
          >
            {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" />}
            SUBSCRIBE
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <label
            htmlFor={checkboxId}
            className="inline-flex items-center gap-2.5 text-xs sm:text-[13px] text-[#4A5568] dark:text-slate-300 cursor-pointer select-none"
          >
            <input
              id={checkboxId}
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                if (status === 'error') setStatus('idle');
              }}
              className="w-4 h-4 rounded border border-[#CBD2DC] dark:border-[#334155] accent-[#CC0000] cursor-pointer shrink-0"
            />
            <span>I agree to receive newsletters</span>
          </label>

          {msg && (
            <p
              className={`text-xs font-semibold flex items-center gap-1.5 ${
                status === 'error'
                  ? 'text-[#CC0000] dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {status === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{msg}</span>
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
