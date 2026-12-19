'use client';

import * as React from 'react';
import Link from 'next/link';
import { Loader2, Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { forgotPassword } from '@/features/auth/actions';

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await forgotPassword({ email: email.trim() });
      setSent(true);
      toast.success('रीसेट लिंक आपके ईमेल पर भेज दिया गया है');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'पासवर्ड रीसेट ईमेल भेजने में त्रुटि आई');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center space-y-1">
        <h3 className="text-lg font-black text-zinc-900 dark:text-zinc-50 uppercase tracking-wider">
          पासवर्ड रीसेट करें (Forgot Password)
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          अपना पंजीकृत ईमेल दर्ज करें, हम आपको रीसेट लिंक भेजेंगे।
        </p>
      </div>

      {sent ? (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-5 text-center space-y-3">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
          <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
            ईमेल भेज दिया गया है!
          </p>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            अपना इनबॉक्स या स्पैम फ़ोल्डर जांचें और लिंक पर क्लिक करके नया पासवर्ड सेट करें।
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSent(false)}
            className="text-xs font-bold"
          >
            दूसरा ईमेल आज़माएं
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-zinc-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-red-500 focus:outline-none dark:border-zinc-850 dark:bg-zinc-950"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 text-sm font-bold bg-[#D90429] hover:bg-red-700 text-white gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            रीसेट लिंक भेजें
          </Button>
        </form>
      )}

      <div className="text-center pt-2">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-600 dark:text-zinc-400 hover:text-[#D90429]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> लॉगिन पेज पर वापस जाएं
        </Link>
      </div>
    </div>
  );
}
