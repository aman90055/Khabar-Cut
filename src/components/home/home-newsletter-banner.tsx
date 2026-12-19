'use client';

import * as React from 'react';
import { Loader2, CheckCircle2, Mail } from 'lucide-react';

export function HomeNewsletterBanner({ variant = 'hero' }: { variant?: 'hero' | 'card' }) {
  const [email, setEmail] = React.useState('');
  const [status, setStatus] = React.useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [msg, setMsg] = React.useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setStatus('error');
      setMsg('कृपया सही ईमेल पता दर्ज करें।');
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
        throw new Error(json?.error || 'सब्सक्राइब करने में समस्या आई।');
      }
      setStatus('success');
      setMsg(
        json?.already
          ? 'आप पहले से ही खबर कट न्यूज़लेटर से जुड़े हैं!'
          : 'बधाई हो! आपका ईमेल सफलतापूर्वक जुड़ गया है।'
      );
      setEmail('');
    } catch (err: unknown) {
      setStatus('error');
      setMsg(err instanceof Error ? err.message : 'कृपया बाद में पुनः प्रयास करें।');
    }
  };

  if (variant === 'card') {
    return (
      <div className="bg-white dark:bg-[#0D1526] border border-gray-150 dark:border-white/5 rounded-2xl p-5 shadow-sm space-y-4">
        <span className="kc-badge bg-[#0057FF]/10 text-[#0057FF] border border-[#0057FF]/20 font-bold text-[9px] flex items-center gap-1 w-fit">
          <Mail className="w-3.5 h-3.5" /> न्यूज़लेटर
        </span>
        <h3 className="text-sm font-extrabold text-gray-900 dark:text-white leading-tight">
          सभी महत्वपूर्ण विश्लेषण अपने इनबॉक्स में प्राप्त करें
        </h3>
        <form onSubmit={handleSubmit} className="space-y-2">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="अपना ईमेल दर्ज करें"
            className="w-full px-4 py-2.5 text-xs rounded-full bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:border-[#D90429] transition-all"
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="w-full py-2.5 bg-[#D90429] hover:bg-[#A80320] disabled:opacity-70 text-white font-bold text-xs rounded-full transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {status === 'loading' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            सदस्यता लें
          </button>
        </form>
        {msg && (
          <p
            className={`text-[11px] font-bold flex items-center gap-1 ${
              status === 'error' ? 'text-amber-500' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {status === 'success' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            <span>{msg}</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <section
      id="newsletter"
      className="rounded-xl bg-[#101A2C] border border-[#1F2D45] border-t-4 border-t-[#C8A45D] p-7 sm:p-10 text-white text-center space-y-4 scroll-mt-24"
    >
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-[#C8A45D]/40 bg-[#C8A45D]/10 text-[#C8A45D] text-[10.5px] font-extrabold uppercase tracking-[0.14em]">
        <Mail className="w-3.5 h-3.5" /> डेली न्यूज़लेटर
      </span>
      <h2 className="text-2xl sm:text-3xl font-extrabold max-w-2xl mx-auto leading-snug">
        दिनभर की प्रमुख खबरें सीधे अपने इनबॉक्स में पाएं
      </h2>
      <p className="text-sm text-slate-300 max-w-lg mx-auto">
        सटीक विश्लेषण, राष्ट्रीय व राज्य अपडेट्स, बाज़ार व खेल बुलेटिन हर सुबह सीधे आपके ईमेल पर।
      </p>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row gap-2.5 max-w-md mx-auto pt-2"
      >
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="आपका ईमेल दर्ज करें..."
          className="flex-1 px-4 py-3 rounded-lg bg-white text-[#171A21] placeholder:text-[#727B89] text-sm focus:outline-none focus:ring-2 focus:ring-[#C8A45D] font-medium"
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className="px-6 py-3 rounded-lg bg-[#D71920] hover:bg-[#AE1218] disabled:opacity-70 text-white font-bold text-sm transition-colors cursor-pointer shrink-0 flex items-center justify-center gap-2"
        >
          {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin" />}
          सब्सक्राइब करें
        </button>
      </form>

      {msg && (
        <p
          className={`text-xs font-bold flex items-center justify-center gap-1.5 ${
            status === 'error' ? 'text-amber-300' : 'text-emerald-300'
          }`}
        >
          {status === 'success' && <CheckCircle2 className="w-4 h-4" />}
          {msg}
        </p>
      )}
    </section>
  );
}
