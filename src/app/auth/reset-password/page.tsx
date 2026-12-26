'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, KeyRound, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = React.useState('');
  const [confirm, setConfirm] = React.useState('');
  const [show, setShow] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('पासवर्ड कम से कम 8 अक्षरों का होना चाहिए');
      return;
    }
    if (password !== confirm) {
      toast.error('दोनों पासवर्ड मेल नहीं खा रहे');
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success('पासवर्ड सफलतापूर्वक बदल दिया गया! कृपया लॉगिन करें।');
      router.push('/login');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'पासवर्ड अपडेट करने में समस्या आई');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-7 shadow-xl space-y-6">
        <div className="text-center space-y-1">
          <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/30 text-[#D90429] flex items-center justify-center mx-auto mb-2">
            <KeyRound className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-black text-zinc-900 dark:text-white">
            नया पासवर्ड सेट करें
          </h1>
          <p className="text-xs text-zinc-500">
            अपना नया सुरक्षित पासवर्ड नीचे दर्ज करें।
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-zinc-500">नया पासवर्ड</label>
            <div className="relative">
              <input
                type={show ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 pr-10 text-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-3 top-3 text-zinc-400"
              >
                {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold uppercase text-zinc-500">पासवर्ड की पुष्टि करें</label>
            <input
              type={show ? 'text' : 'password'}
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 text-sm focus:outline-none"
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 bg-[#D90429] hover:bg-red-700 text-white font-bold gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            नया पासवर्ड सेव करें
          </Button>
        </form>

        <div className="text-center">
          <Link href="/login" className="text-xs font-bold text-[#D90429] hover:underline">
            लॉगिन पर वापस जाएं
          </Link>
        </div>
      </div>
    </div>
  );
}
