import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { WifiOff, Home } from 'lucide-react';
import { OfflineRetryButton } from '@/components/pwa/offline-retry-button';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'ऑफ़लाइन — इंटरनेट कनेक्शन नहीं है',
  description: 'Khabar Cut ऑफ़लाइन मोड। कृपया इंटरनेट कनेक्शन जांचकर पुनः प्रयास करें।',
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-[#F8FAFC] via-white to-[#EEF2FF] px-6 py-12 text-center dark:from-[#050A18] dark:via-[#071330] dark:to-[#120612]">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/95 p-8 shadow-2xl shadow-slate-900/10 backdrop-blur dark:border-white/10 dark:bg-[#0B1224]/95 dark:shadow-black/50">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-[#071330] p-1 shadow-lg ring-1 ring-white/10">
          <Image
            src="/logo.png"
            alt="Khabar Cut News"
            width={60}
            height={60}
            priority
            className="h-full w-full object-contain"
          />
        </div>

        <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-[#D90429] dark:bg-red-500/15">
          <WifiOff className="h-6 w-6" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          आप अभी ऑफ़लाइन हैं
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          इंटरनेट कनेक्शन उपलब्ध नहीं है। नेटवर्क जुड़ते ही यह पेज अपने आप रिफ्रेश हो जाएगा और ताज़ा खबरें लोड हो जाएंगी।
        </p>

        <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <OfflineRetryButton />
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <Home className="h-4 w-4" />
            <span>होम पेज</span>
          </Link>
        </div>

        <p className="mt-6 text-xs text-slate-400 dark:text-slate-500">
          Khabar Cut News — सटीक, तेज़ और विश्वसनीय हिंदी समाचार
        </p>
      </div>
    </main>
  );
}
