'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSubscribe } from '@/features/newsletters/queries';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { siteConfig } from '@/config/site';
import { useLanguage } from '@/components/providers/language-provider';
import { Twitter, Facebook, Youtube, Instagram, MessageCircle } from 'lucide-react';

const SOCIAL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  twitter: Twitter,
  facebook: Facebook,
  youtube: Youtube,
  instagram: Instagram,
  whatsapp: MessageCircle,
};

export function Footer() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';
  const [email, setEmail] = React.useState('');
  const [name, setName] = React.useState('');
  const subscribeMutation = useSubscribe();

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    try {
      await subscribeMutation.mutateAsync({ email, name, source: 'footer' });
      toast.success('Successfully subscribed to newsletter!');
      setEmail('');
      setName('');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Subscription failed');
    }
  };

  return (
    <footer className="bg-[#101A2C] text-slate-300 border-t-2 border-[#D71920] pb-28 lg:pb-0 no-print">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 xl:px-10 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
          
          {/* Col 1: About & Logo */}
          <div className="space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <img
                src="/logo.png"
                alt="Khabar Cut News Logo"
                className="h-12 w-auto object-contain brightness-105"
              />
              <span className="border-l border-white/20 pl-3 flex flex-col leading-tight">
                <span className="text-xs font-extrabold tracking-[0.18em] text-white uppercase">
                  {siteConfig.name}
                </span>
                <span className="text-[9px] font-bold tracking-[0.15em] text-[#C8A45D] mt-0.5">
                  {siteConfig.tagline}
                </span>
              </span>
            </Link>
            <p className="text-xs text-slate-300/85 leading-relaxed">
              {isEn
                ? 'Khabar Cut is a digital-first Indian news platform delivering verified breaking news, politics, business, tech, sports, and state reports across 28 States & 8 Union Territories.'
                : siteConfig.description}
            </p>
            <div className="flex items-center gap-2 pt-1">
              {Object.entries(siteConfig.social).map(([platform, handle]) => {
                const Icon = SOCIAL_ICONS[platform.toLowerCase()];
                const url = handle.startsWith('http')
                  ? handle
                  : platform.toLowerCase() === 'youtube'
                  ? `https://www.youtube.com/${handle}`
                  : `https://${platform}.com/${handle.replace('@', '')}`;
                return (
                  <a
                    key={platform}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={platform}
                    className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 hover:text-white hover:bg-[#D71920] hover:border-[#D71920] transition-colors"
                  >
                    {Icon ? <Icon className="w-3.5 h-3.5" /> : <span className="text-xs uppercase">{platform[0]}</span>}
                  </a>
                );
              })}
            </div>
          </div>

          {/* Col 2: Categories */}
          <div>
            <h3 className="text-[11px] font-extrabold tracking-[0.12em] text-white uppercase mb-4 border-l-2 border-[#D71920] pl-2.5">
              {isEn ? 'Main Categories' : 'मुख्य श्रेणियां'}
            </h3>
            <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs">
              <li><Link href="/national" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'India' : 'भारत'}</Link></li>
              <li><Link href="/world" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'World' : 'विश्व'}</Link></li>
              <li><Link href="/politics" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Politics' : 'राजनीति'}</Link></li>
              <li><Link href="/jharkhand" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Jharkhand' : 'झारखंड'}</Link></li>
              <li><Link href="/states/uttar-pradesh" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Uttar Pradesh' : 'उत्तर प्रदेश'}</Link></li>
              <li><Link href="/states/bihar" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Bihar' : 'बिहार'}</Link></li>
              <li><Link href="/business" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Business' : 'बिज़नेस'}</Link></li>
              <li><Link href="/education" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Education' : 'शिक्षा'}</Link></li>
              <li><Link href="/technology" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Technology' : 'टेक्नोलॉजी'}</Link></li>
              <li><Link href="/sports" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Sports' : 'खेल'}</Link></li>
              <li><Link href="/reels" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Reels' : 'रील्स'}</Link></li>
              <li><Link href="/web-stories" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Web Stories' : 'वेब स्टोरीज़'}</Link></li>
            </ul>
          </div>

          {/* Col 3: Editorial & Company */}
          <div>
            <h3 className="text-[11px] font-extrabold tracking-[0.12em] text-white uppercase mb-4 border-l-2 border-[#C8A45D] pl-2.5">
              {isEn ? 'Organization & Policies' : 'संस्थान व नीतियां'}
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li><Link href="/about" prefetch={false} className="hover:text-[#C8A45D] transition-colors font-medium">{isEn ? 'About Us' : 'हमारे बारे में (About Us)'}</Link></li>
              <li><Link href="/authors" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Journalists & Authors' : 'पत्रकार टीम (Authors)'}</Link></li>
              <li><Link href="/editorial-policy" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Editorial Policy' : 'सम्पादकीय नीति (Editorial Policy)'}</Link></li>
              <li><Link href="/correction-policy" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Corrections Policy' : 'संशोधन नीति (Corrections)'}</Link></li>
              <li><Link href="/grievance" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Grievance Redressal' : 'शिकायत निवारण (Grievance)'}</Link></li>
              <li><Link href="/advertise" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Advertise With Us' : 'विज्ञापन दें (Advertise)'}</Link></li>
            </ul>
          </div>

          {/* Col 4: Legal & Newsletter */}
          <div>
            <h3 className="text-[11px] font-extrabold tracking-[0.12em] text-white uppercase mb-4 border-l-2 border-[#D71920] pl-2.5">
              {isEn ? 'Legal & Newsletter' : 'कानूनी व न्यूज़लेटर'}
            </h3>
            <ul className="space-y-2 text-xs mb-5">
              <li><Link href="/privacy" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Privacy Policy' : 'Privacy Policy (गोपनीयता नीति)'}</Link></li>
              <li><Link href="/terms" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Terms & Conditions' : 'Terms & Conditions (नियम व शर्तें)'}</Link></li>
              <li><Link href="/disclaimer" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Disclaimer' : 'Disclaimer (अस्वीकरण)'}</Link></li>
              <li><Link href="/cookie-policy" prefetch={false} className="hover:text-[#C8A45D] transition-colors">{isEn ? 'Cookie Policy' : 'Cookie Policy (कुकी नीति)'}</Link></li>
            </ul>

            <form className="space-y-2" onSubmit={handleSubscribe}>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  placeholder={isEn ? 'Enter your email' : 'अपना ईमेल दर्ज करें'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-w-0 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder-slate-400 focus:border-[#C8A45D] focus:outline-none"
                />
                <Button
                  type="submit"
                  disabled={subscribeMutation.isPending}
                  className="bg-[#D71920] text-white hover:bg-[#AE1218] rounded-lg font-bold text-xs px-3.5 py-2 shrink-0 cursor-pointer"
                >
                  {isEn ? 'Join' : 'जुड़ें'}
                </Button>
              </div>
            </form>
          </div>

        </div>

        {/* Editorial Standards Strip (Honest, verifiable policies only) */}
        <div className="border-t border-white/10 py-5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/editorial-policy" prefetch={false} className="flex items-center gap-1.5 text-slate-200 hover:text-[#C8A45D] font-semibold transition-colors">
              <span className="text-[#C8A45D]">●</span> Editorial Standards
            </Link>
            <Link href="/correction-policy" prefetch={false} className="flex items-center gap-1.5 text-slate-200 hover:text-[#C8A45D] font-semibold transition-colors">
              <span className="text-[#C8A45D]">●</span> Corrections Policy
            </Link>
            <Link href="/about" prefetch={false} className="flex items-center gap-1.5 text-slate-200 hover:text-[#C8A45D] font-semibold transition-colors">
              <span className="text-[#C8A45D]">●</span> Editor-in-Chief: Aman Vishwakarma
            </Link>
          </div>
          <p className="text-slate-400 text-[11px]">
            {siteConfig.publisherAddress} · {siteConfig.publisherEmail}
          </p>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-white/10 pt-5 flex items-center justify-between flex-col md:flex-row gap-3 text-xs text-slate-400">
          <p>
            &copy; <span suppressHydrationWarning>{new Date().getFullYear()}</span> {siteConfig.name} Media Network. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-4 text-xs">
            <Link href="/about" prefetch={false} className="hover:text-white transition-colors">About</Link>
            <Link href="/contact" prefetch={false} className="hover:text-white transition-colors">Contact</Link>
            <Link href="/epaper" prefetch={false} className="hover:text-white transition-colors">E-Paper</Link>
            <Link href="/privacy" prefetch={false} className="hover:text-white transition-colors">Privacy</Link>
            <Link href="/terms" prefetch={false} className="hover:text-white transition-colors">Terms</Link>
            <Link href="/grievance" prefetch={false} className="hover:text-white transition-colors">Grievance</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
