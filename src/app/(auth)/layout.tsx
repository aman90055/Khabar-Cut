import * as React from 'react';
import Link from 'next/link';
import { ShieldCheck, Zap, Film, Sparkles } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { AuthTopControls } from '@/components/auth/auth-top-controls';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#F8FAFC] dark:bg-[#070C18] text-slate-900 dark:text-slate-100 flex flex-col justify-center p-3.5 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Subtle Ambient Background Accents */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-80 h-80 rounded-full bg-[#D90429]/8 dark:bg-[#D90429]/15 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 w-96 h-96 rounded-full bg-[#0057FF]/8 dark:bg-[#0057FF]/15 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-5xl mx-auto space-y-4">
        {/* Top Floating Controls Bar (Mobile & Laptop) */}
        <AuthTopControls />

        {/* Split Modern Editorial Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white dark:bg-[#0D1526] border border-slate-200/80 dark:border-white/10 shadow-2xl shadow-slate-900/5 dark:shadow-black/50">
          {/* Left Editorial Showcase (Laptop / Desktop) */}
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-8 xl:p-10 bg-gradient-to-br from-[#071330] via-[#0B1B40] to-[#1A0918] text-white relative overflow-hidden">
            <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-[#D90429]/30 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -left-12 w-56 h-56 rounded-full bg-[#0057FF]/25 blur-3xl pointer-events-none" />

            <div className="relative space-y-6">
              <div className="flex items-center justify-between gap-3">
                <Link href="/" className="inline-flex items-center gap-3">
                  <img
                    src="/logo.png"
                    alt="Khabar Cut Logo"
                    className="h-12 w-auto object-contain drop-shadow"
                  />
                </Link>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D90429] text-white text-[10px] font-black uppercase tracking-wider shadow">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  24×7 लाइव
                </span>
              </div>

              <div className="space-y-3 pt-2">
                <h1 className="text-2xl xl:text-[26px] font-black leading-snug tracking-tight text-white">
                  सटीक खबरें, रील्स और लाइव विश्लेषण — अब आपकी मुट्ठी में
                </h1>
                <p className="text-xs leading-relaxed text-slate-300">
                  {siteConfig.name} से जुड़कर देश-विदेश, झारखंड-बिहार और लाइव मार्केट की हर बड़ी अपडेट सबसे पहले पाएं।
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {[
                  {
                    Icon: Zap,
                    color: 'text-amber-400 bg-amber-400/15',
                    title: 'सुपरफास्ट ब्रेकिंग अलर्ट्स',
                    desc: 'रियल-टाइम न्यूज़, लाइव ब्लॉग और डेली ई-पेपर',
                  },
                  {
                    Icon: Film,
                    color: 'text-rose-400 bg-rose-500/15',
                    title: '60-सेकंड न्यूज़ रील्स',
                    desc: 'पसंदीदा रील्स और ख़बरें एक टैप में सेव करें',
                  },
                  {
                    Icon: ShieldCheck,
                    color: 'text-sky-400 bg-sky-500/15',
                    title: 'सत्यापित पाठक & पत्रकार डेस्क',
                    desc: 'Google वन-टैप या सुरक्षित पासकोड से तुरंत लॉगिन',
                  },
                ].map(({ Icon, color, title, desc }) => (
                  <div
                    key={title}
                    className="flex items-start gap-3 p-3 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm"
                  >
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white">{title}</p>
                      <p className="text-[11px] text-slate-300 leading-snug mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative pt-6 mt-6 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
              <span className="flex items-center gap-1.5 font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-[#C8A45D]" />
                Editorial Standards · Privacy First
              </span>
              <span className="font-bold text-white/80">Khabar Cut</span>
            </div>
          </div>

          {/* Right Interactive Form Container (Mobile & Laptop) */}
          <div className="lg:col-span-7 p-5 sm:p-8 xl:p-10 flex flex-col justify-center">
            {/* Compact Mobile Brand Header */}
            <div className="lg:hidden flex flex-col items-center text-center mb-5 pb-4 border-b border-slate-100 dark:border-white/10">
              <Link href="/" className="mb-2.5">
                <img
                  src="/logo.png"
                  alt="Khabar Cut Logo"
                  className="h-14 w-auto object-contain mx-auto"
                />
              </Link>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D90429]/10 text-[#D90429] dark:bg-rose-500/20 dark:text-rose-300 text-[10px] font-black uppercase tracking-wider">
                सत्यापित न्यूज़ पोर्टल
              </span>
            </div>

            <div className="w-full max-w-md mx-auto">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
