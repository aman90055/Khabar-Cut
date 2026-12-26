import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Zap, Film } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { AuthTopControls } from '@/components/auth/auth-top-controls';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-white text-[#171A21] flex flex-col justify-center p-3.5 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Subtle Ambient Red Accent */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-80 h-80 rounded-full bg-[#D71920]/6 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 w-96 h-96 rounded-full bg-[#D71920]/5 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-5xl mx-auto space-y-4">
        {/* Top Floating Controls Bar */}
        <AuthTopControls />

        {/* Split Modern Clean White + Red Liquid Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-[0_20px_60px_-20px_rgba(17,24,39,0.08)]">
          {/* Left Editorial Showcase (Clean White + Red) */}
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-8 xl:p-10 bg-white border-r border-slate-200/80 border-t-2 border-t-[#D71920] text-[#171A21] relative overflow-hidden">
            <div className="relative space-y-6">
              <div className="flex items-center justify-between gap-3">
                <Link href="/" className="inline-flex items-center gap-3">
                  <img
                    src="/logo.png"
                    alt="Khabar Cut Logo"
                    className="h-12 w-auto object-contain"
                  />
                </Link>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D71920] text-white text-[10px] font-black uppercase tracking-wider shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  24×7 लाइव
                </span>
              </div>

              <div className="space-y-3 pt-2">
                <h1 className="text-2xl xl:text-[26px] font-black leading-snug tracking-tight text-[#171A21]">
                  सटीक खबरें, रील्स और लाइव विश्लेषण — अब आपकी मुट्ठी में
                </h1>
                <p className="text-xs leading-relaxed text-slate-600">
                  {siteConfig.name} से जुड़कर देश-विदेश, झारखंड-बिहार और लाइव मार्केट की हर बड़ी अपडेट सबसे पहले पाएं।
                </p>
              </div>

              <div className="space-y-3 pt-2">
                {[
                  {
                    Icon: Zap,
                    title: 'सुपरफास्ट ब्रेकिंग अलर्ट्स',
                    desc: 'रियल-टाइम न्यूज़, लाइव ब्लॉग और डेली ई-पेपर',
                  },
                  {
                    Icon: Film,
                    title: '60-सेकंड न्यूज़ रील्स',
                    desc: 'पसंदीदा रील्स और ख़बरें एक टैप में सेव करें',
                  },
                  {
                    Icon: ShieldCheck,
                    title: 'सत्यापित पाठक & पत्रकार डेस्क',
                    desc: 'Google वन-टैप या सुरक्षित पासकोड से तुरंत लॉगिन',
                  },
                ].map(({ Icon, title, desc }) => (
                  <div
                    key={title}
                    className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80"
                  >
                    <div className="w-8 h-8 rounded-xl bg-[#D71920]/10 text-[#D71920] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#171A21]">{title}</p>
                      <p className="text-[11px] text-slate-600 leading-snug mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative pt-6 mt-6 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
              <span className="font-semibold text-slate-700">
                Editorial Standards · Privacy First
              </span>
              <span className="font-bold text-[#D71920]">Khabar Cut</span>
            </div>
          </div>

          {/* Right Interactive Form Container */}
          <div className="lg:col-span-7 p-5 sm:p-8 xl:p-10 flex flex-col justify-center bg-white">
            {/* Compact Mobile Brand Header */}
            <div className="lg:hidden flex flex-col items-center text-center mb-5 pb-4 border-b border-slate-100">
              <Link href="/" className="mb-2.5">
                <img
                  src="/logo.png"
                  alt="Khabar Cut Logo"
                  className="h-14 w-auto object-contain mx-auto"
                />
              </Link>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D71920]/10 text-[#D71920] text-[10px] font-black uppercase tracking-wider">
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
