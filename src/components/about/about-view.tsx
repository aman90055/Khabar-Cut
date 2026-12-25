'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ChevronRight,
  Compass,
  FileCheck2,
  Globe,
  Mail,
  MapPin,
  Megaphone,
  Newspaper,
  Scale,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import { useLanguage } from '@/components/providers/language-provider';
import { siteConfig } from '@/config/site';

export interface PublicLeaderCard {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  isVerified: boolean;
  roleSlug: string;
  roleName: string;
}

export interface AboutLiveStats {
  publishedArticles: number;
  activeStates: number;
  activeDistricts: number;
  activeCategories: number;
}

const COPY = {
  hi: {
    home: 'होम',
    aboutBreadcrumb: 'हमारे बारे में',
    heroKicker: 'स्वतंत्र डिजिटल मीडिया संस्थान',
    heroTitle: 'सत्ता से सवाल, सच से समझौता नहीं — यही है खबर कट की पहचान।',
    heroDesc:
      'Khabar Cut (खबर कट) भारत के उभरते डिजिटल-फ़र्स्ट न्यूज़ प्लेटफ़ॉर्म में से एक है। हम झारखंड, बिहार, उत्तर प्रदेश सहित देश के सभी 28 राज्यों और 8 केंद्र शासित प्रदेशों की सत्यापित खबरें, गहन विश्लेषण और वीडियो रिपोर्टिंग पाठकों तक बिना किसी दबाव के पहुँचाते हैं।',
    ctaContact: 'न्यूज़रूम से संपर्क करें',
    ctaAuthors: 'हमारी पत्रकार टीम',
    ctaExploreStates: '28 राज्य • 8 UT कवरेज',
    statsLabel: 'डेटाबेस से लाइव आंकड़े',
    statArticles: 'प्रकाशित खबरें',
    statStates: 'राज्य व केंद्र शासित प्रदेश',
    statDistricts: 'जिलेवर कवरेज',
    statCategories: 'समाचार श्रेणियां',
    leadKicker: 'नेतृत्व व संचालन',
    leadTitle: 'हमारा नेतृत्व (Executive Leadership)',
    leadSub:
      'संपादकीय स्वतंत्रता, तकनीकी नवाचार और भरोसेमंद मीडिया प्रबंधन के पीछे की टीम।',
    allAuthors: 'सभी पत्रकार व लेखक देखें',
    pillarsKicker: 'हमारी बुनियाद',
    pillarsTitle: 'तीन स्तंभ जिन पर हमारी पत्रकारिता टिकी है',
    pillars: [
      {
        num: '01',
        title: 'हमारा मिशन',
        desc: 'बिना किसी राजनीतिक या कॉर्पोरेट दबाव के आम लोगों के मुद्दों, रोजगार, शिक्षा, बुनियादी सुविधाओं और राष्ट्रीय फैसलों की स्पष्ट व सीधी रिपोर्टिंग।',
      },
      {
        num: '02',
        title: 'सत्यापन और फैक्ट-चेकिंग',
        desc: 'हर बड़ी रिपोर्ट के प्रकाशन से पहले प्राथमिक स्रोतों की जांच की जाती है। भ्रामक दावों, अफवाहों और बिना पुष्टि वाली सूचनाओं से हमारी शून्य सहनशीलता है।',
      },
      {
        num: '03',
        title: 'राष्ट्रीय व स्थानीय पहुँच',
        desc: 'रियल-टाइम ब्रेकिंग डेस्क, 8-पेज डिजिटल ई-पेपर, 9:16 न्यूज़ रील्स और 36 राज्य/UT डेस्क के ज़रिए देश के हर कोने की आवाज़ सामने लाना।',
      },
    ],
    standardsKicker: 'जवाबदेही व पारदर्शिता',
    standardsTitle: 'सम्पादकीय नीतियाँ एवं मानक',
    standards: [
      {
        title: 'स्वतंत्रता और निष्पक्षता',
        desc: 'Khabar Cut किसी भी राजनीतिक दल या दबाव समूह से स्वतंत्र है। हमारी जवाबदेही केवल पाठकों के प्रति है।',
        href: '/editorial-policy',
        linkText: 'सम्पादकीय नीति पढ़ें',
      },
      {
        title: 'सार्वजनिक संशोधन नीति',
        desc: 'यदि किसी खबर में तथ्यात्मक त्रुटि होती है, तो हम स्पष्ट समय-चिह्न (timestamp) के साथ सुधार प्रकाशित करते हैं।',
        href: '/correction-policy',
        linkText: 'Correction Policy देखें',
      },
      {
        title: 'विज्ञापन व संपादकीय में अंतर',
        desc: 'विज्ञापन और प्रायोजित सामग्री को स्पष्ट रूप से "Advertisement / Sponsored" टैग से अलग रखा जाता है।',
        href: '/advertise',
        linkText: 'विज्ञापन नीति व अवसर',
      },
      {
        title: 'शिकायत निवारण तंत्र',
        desc: 'किसी खबर पर आपत्ति, सुझाव या सुधार अनुरोध के लिए हमारा समर्पित Grievance डेस्क उपलब्ध है।',
        href: '/grievance',
        linkText: 'शिकायत दर्ज करें',
      },
    ],
    hqLabel: 'प्रेस कार्यालय',
    emailLabel: 'संपादकीय ईमेल',
    foundedLabel: 'स्थापना',
    deskTitle: 'खबर भेजें, साझेदारी करें या विज्ञापन दें',
    deskDesc:
      'क्या आपके क्षेत्र में कोई ज़रूरी जन-समस्या है, या आप Khabar Cut के साथ विज्ञापन/मीडिया साझेदारी करना चाहते हैं?',
    btnContact: 'संपर्क करें',
    btnAdvertise: 'विज्ञापन दें',
    btnEpaper: 'ई-पेपर पढ़ें',
    roleLabels: {
      'super-admin': 'Founder & Chief Editor',
      ceo: 'Chief Executive Officer (CEO)',
      'editor-in-chief': 'Editor-in-Chief',
      'managing-editor': 'Managing Editor',
    } as Record<string, string>,
    roleBios: {
      'super-admin':
        'Khabar Cut के संस्थापक और प्रधान संपादक — स्वतंत्र डिजिटल पत्रकारिता, न्यूज़ रूम तकनीक और उत्पाद विकास का नेतृत्व।',
      ceo: 'Khabar Cut के मुख्य कार्यकारी अधिकारी (CEO) — संगठन के विस्तार, रणनीतिक साझेदारी और व्यावसायिक संचालन का नेतृत्व।',
    } as Record<string, string>,
  },
  en: {
    home: 'Home',
    aboutBreadcrumb: 'About Us',
    heroKicker: 'Independent Digital Media Platform',
    heroTitle: 'Questioning power, never compromising on truth — that is Khabar Cut.',
    heroDesc:
      'Khabar Cut is a digital-first Indian news platform delivering verified journalism, in-depth analysis, and ground reports from Jharkhand, Bihar, Uttar Pradesh, and across all 28 States and 8 Union Territories.',
    ctaContact: 'Contact Newsroom',
    ctaAuthors: 'Meet Our Journalists',
    ctaExploreStates: '28 States • 8 UTs',
    statsLabel: 'Live Newsroom Metrics',
    statArticles: 'Published Reports',
    statStates: 'States & Union Territories',
    statDistricts: 'Districts Covered',
    statCategories: 'Editorial Sections',
    leadKicker: 'Governance & Direction',
    leadTitle: 'Our Leadership',
    leadSub:
      'The team driving editorial independence, newsroom technology, and sustainable media operations.',
    allAuthors: 'View All Journalists & Authors',
    pillarsKicker: 'Our Foundation',
    pillarsTitle: 'Three pillars that guide every report',
    pillars: [
      {
        num: '01',
        title: 'Our Mission',
        desc: 'Clear, fearless reporting on public interest issues, jobs, education, infrastructure, and national decisions — free from political or corporate pressure.',
      },
      {
        num: '02',
        title: 'Verification & Fact-Checking',
        desc: 'Every major report is checked against credible primary sources before publication, with zero tolerance for rumors or misleading claims.',
      },
      {
        num: '03',
        title: 'National & Local Reach',
        desc: 'Combining a real-time breaking desk, an 8-page digital broadsheet E-Paper, 9:16 news reels, and dedicated desks for 36 States & UTs.',
      },
    ],
    standardsKicker: 'Accountability & Ethics',
    standardsTitle: 'Editorial Policies & Standards',
    standards: [
      {
        title: 'Editorial Independence',
        desc: 'Khabar Cut operates independently of political parties and pressure groups. Our sole accountability is to our readers.',
        href: '/editorial-policy',
        linkText: 'Read Editorial Policy',
      },
      {
        title: 'Transparent Corrections',
        desc: 'Whenever a factual error is discovered, we publish a clear, timestamped correction note directly on the article.',
        href: '/correction-policy',
        linkText: 'View Correction Policy',
      },
      {
        title: 'Ad & Editorial Separation',
        desc: 'Paid promotions and advertisements are always clearly labeled as "Advertisement" or "Sponsored", separate from news reporting.',
        href: '/advertise',
        linkText: 'Advertising Guidelines',
      },
      {
        title: 'Grievance Redressal',
        desc: 'Readers can raise objections, correction requests, or feedback anytime through our dedicated grievance channel.',
        href: '/grievance',
        linkText: 'Submit a Grievance',
      },
    ],
    hqLabel: 'Press Office',
    emailLabel: 'Editorial Email',
    foundedLabel: 'Founded',
    deskTitle: 'Share a tip, partner with us, or advertise',
    deskDesc:
      'Have a verified local story from your district or looking to collaborate with Khabar Cut on digital advertising?',
    btnContact: 'Contact Us',
    btnAdvertise: 'Advertise With Us',
    btnEpaper: 'Read E-Paper',
    roleLabels: {
      'super-admin': 'Founder & Chief Editor',
      ceo: 'Chief Executive Officer (CEO)',
      'editor-in-chief': 'Editor-in-Chief',
      'managing-editor': 'Managing Editor',
    } as Record<string, string>,
    roleBios: {
      'super-admin':
        'Founder & Chief Editor of Khabar Cut — leading independent digital journalism, newsroom engineering, and editorial standards.',
      ceo: 'Chief Executive Officer (CEO) at Khabar Cut — leading organizational growth, strategic partnerships, and business operations.',
    } as Record<string, string>,
  },
} as const;

function getInitials(name: string): string {
  return name
    .replace(/^Mr\.\s+/i, '')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function AboutView({
  leaders,
  stats,
}: {
  leaders: PublicLeaderCard[];
  stats: AboutLiveStats;
}) {
  const { lang, setLang } = useLanguage();
  const t = COPY[lang];

  const pillarIcons = [Target, ShieldCheck, Globe];
  const standardIcons = [Scale, FileCheck2, Megaphone, Compass];

  return (
    <main className="mx-auto max-w-[1320px] px-4 sm:px-6 xl:px-10 py-8 sm:py-10 space-y-14 sm:space-y-16">
      {/* Breadcrumb & Quick Language Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89]">
          <Link href="/" className="hover:text-[#D71920] transition-colors">
            {t.home}
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-bold text-[#101A2C] dark:text-white">{t.aboutBreadcrumb}</span>
        </nav>

        <div
          className="inline-flex items-center rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1526] p-0.5 text-[11px] font-bold shadow-xs"
          role="group"
          aria-label="Page language"
        >
          <button
            type="button"
            onClick={() => setLang('hi')}
            aria-pressed={lang === 'hi'}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              lang === 'hi'
                ? 'bg-[#D71920] text-white'
                : 'text-[#727B89] hover:text-[#101A2C] dark:hover:text-white'
            }`}
          >
            हिंदी
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
              lang === 'en'
                ? 'bg-[#D71920] dark:bg-[#D71920] text-white'
                : 'text-[#727B89] hover:text-[#101A2C] dark:hover:text-white'
            }`}
          >
            English
          </button>
        </div>
      </div>

      {/* Editorial Asymmetric Hero Masthead (Clean White + Red Liquid UI) */}
      <section className="relative overflow-hidden rounded-3xl bg-white text-[#171A21] border border-slate-200 border-t-[3px] border-t-[#D71920] shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 -top-28 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(215,25,32,0.08),transparent_68%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-0 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(215,25,32,0.05),transparent_70%)]"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 p-7 sm:p-11 lg:p-14 items-end">
          <div className="lg:col-span-8 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-red-50 border border-red-200 px-3 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-[#D71920]">
                {t.heroKicker}
              </span>
              <span className="text-[11px] font-bold tracking-[0.2em] text-slate-500">
                {siteConfig.tagline}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-[1.15] text-[#171A21]">
              {t.heroTitle}
            </h1>

            <p className="text-sm sm:text-base lg:text-[17px] text-slate-600 leading-relaxed max-w-2xl">
              {t.heroDesc}
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors shadow-xs"
              >
                <Mail className="w-4 h-4" />
                {t.ctaContact}
              </Link>
              <Link
                href="/authors"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:border-[#D71920]/40 hover:text-[#D71920] text-[#171A21] px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors"
              >
                <Users className="w-4 h-4 text-[#D71920]" />
                {t.ctaAuthors}
              </Link>
              <Link
                href="/states"
                className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50/70 text-[#D71920] hover:bg-red-100 px-5 py-2.5 text-xs sm:text-sm font-bold transition-colors"
              >
                <MapPin className="w-4 h-4" />
                {t.ctaExploreStates}
              </Link>
            </div>
          </div>

          {/* Right Office Meta Panel */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-5 space-y-4">
            <div className="flex items-start gap-3 pb-3.5 border-b border-slate-200/80">
              <Building2 className="w-4 h-4 text-[#D71920] mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  {t.hqLabel}
                </p>
                <p className="text-sm font-bold text-[#171A21] mt-0.5">{siteConfig.publisherAddress}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 pb-3.5 border-b border-slate-200/80">
              <Mail className="w-4 h-4 text-[#D71920] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  {t.emailLabel}
                </p>
                <a
                  href={`mailto:${siteConfig.publisherEmail}`}
                  className="text-sm font-bold text-[#171A21] hover:text-[#D71920] transition-colors break-all"
                >
                  {siteConfig.publisherEmail}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Newspaper className="w-4 h-4 text-[#D71920] mt-0.5 shrink-0" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  {t.foundedLabel}
                </p>
                <p className="text-sm font-bold text-[#171A21] mt-0.5">
                  {siteConfig.foundingDate} · khabarcut.in
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Live Database Metrics Strip */}
        <div className="relative border-t border-slate-200 bg-slate-50/70 px-7 sm:px-11 lg:px-14 py-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D71920] mb-3">
            {t.statsLabel}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            {[
              { val: stats.publishedArticles.toLocaleString('en-IN'), label: t.statArticles },
              { val: String(stats.activeStates), label: t.statStates },
              { val: String(stats.activeDistricts), label: t.statDistricts },
              { val: String(stats.activeCategories), label: t.statCategories },
            ].map((item) => (
              <div key={item.label}>
                <p className="text-2xl sm:text-3xl font-black text-[#171A21] tabular-nums">
                  {item.val}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Executive Leadership Showcase */}
      {leaders.length > 0 && (
        <section aria-labelledby="leadership-heading" className="space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.16em] text-[#D71920]">
                <Users className="w-3.5 h-3.5" /> {t.leadKicker}
              </span>
              <h2
                id="leadership-heading"
                className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white tracking-tight"
              >
                {t.leadTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#727B89] dark:text-slate-400">{t.leadSub}</p>
            </div>
            <Link
              href="/authors"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D71920] hover:underline shrink-0"
            >
              {t.allAuthors} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            {leaders.map((leader) => {
              const roleLabel = t.roleLabels[leader.roleSlug] || leader.roleName;
              const bioText =
                t.roleBios[leader.roleSlug] ||
                (leader.bio &&
                leader.bio.trim().toLowerCase() !== leader.fullName.trim().toLowerCase() &&
                leader.bio.trim().length > 18
                  ? leader.bio.trim()
                  : lang === 'en'
                  ? 'Leadership team member at Khabar Cut Media Network.'
                  : 'Khabar Cut मीडिया नेटवर्क की नेतृत्व टीम के सदस्य।');

              return (
                <article
                  key={leader.id}
                  className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1526] shadow-sm hover:border-[#C8A45D] hover:shadow-lg transition-all"
                >
                  <div className="h-1 w-full bg-gradient-to-r from-white via-white to-[#C8A45D]" />
                  <div className="p-6 sm:p-7 flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
                    <div className="w-32 h-36 sm:w-36 sm:h-40 rounded-2xl overflow-hidden bg-white ring-2 ring-[#C8A45D]/50 shadow-md shrink-0 flex items-center justify-center">
                      {leader.avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={leader.avatarUrl}
                          alt={`${leader.fullName} — ${roleLabel}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <span className="text-3xl font-black text-[#C8A45D]">
                          {getInitials(leader.fullName)}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2.5 pt-1">
                      <span className="inline-block px-3 py-1 rounded-full bg-white dark:bg-[#D71920]/20 text-[#C8A45D] dark:text-rose-300 text-[10px] font-black uppercase tracking-wider">
                        {roleLabel}
                      </span>
                      <h3 className="text-2xl font-black text-[#101A2C] dark:text-white flex items-center justify-center sm:justify-start gap-2">
                        <span>{leader.fullName}</span>
                        {leader.isVerified && (
                          <BadgeCheck
                            className="w-5 h-5 text-blue-500 shrink-0"
                            aria-label="Verified"
                          />
                        )}
                      </h3>
                      <p className="text-sm text-[#4B5563] dark:text-slate-300 leading-relaxed">
                        {bioText}
                      </p>
                      <div className="pt-2 border-t border-slate-100 dark:border-white/10 text-[11px] font-semibold text-[#727B89]">
                        Khabar Cut · {siteConfig.tagline}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Three Editorial Pillars */}
      <section className="space-y-6">
        <div className="space-y-1">
          <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[#D71920]">
            {t.pillarsKicker}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white tracking-tight">
            {t.pillarsTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {t.pillars.map((pillar, idx) => {
            const Icon = pillarIcons[idx] || Target;
            return (
              <div
                key={pillar.num}
                className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1526] p-7 shadow-sm flex flex-col justify-between gap-5"
              >
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#D71920]/20 text-[#C8A45D] dark:text-rose-300 flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-3xl font-black text-slate-200 dark:text-white/10 tabular-nums">
                    {pillar.num}
                  </span>
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-black text-[#101A2C] dark:text-white">
                    {pillar.title}
                  </h3>
                  <p className="text-sm text-[#727B89] dark:text-slate-300 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Editorial Standards & Accountability Grid */}
      <section className="space-y-6">
        <div className="space-y-1 border-l-4 border-[#D71920] pl-4">
          <span className="text-[11px] font-black uppercase tracking-[0.16em] text-[#727B89]">
            {t.standardsKicker}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white tracking-tight">
            {t.standardsTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {t.standards.map((std, idx) => {
            const Icon = standardIcons[idx] || Scale;
            return (
              <Link
                key={std.href}
                href={std.href}
                className="group rounded-2xl border border-slate-200 dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0D1526] p-6 hover:border-[#D71920] hover:bg-white dark:hover:bg-white transition-all flex items-start gap-4"
              >
                <div className="w-10 h-10 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-[#D71920] flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <h3 className="text-base font-black text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors">
                    {std.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#727B89] dark:text-slate-300 leading-relaxed">
                    {std.desc}
                  </p>
                  <span className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-[#101A2C] dark:text-[#C8A45D] group-hover:text-[#D71920]">
                    {std.linkText} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Newsroom CTA */}
      <section className="rounded-3xl border border-[#C8A45D]/40 bg-gradient-to-br from-[#FDFBF6] to-[#F7F8FA] dark:from-[#101A2C] dark:to-[#0D1526] p-8 sm:p-10 text-center space-y-5">
        <h2 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white">
          {t.deskTitle}
        </h2>
        <p className="text-sm text-[#727B89] dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
          {t.deskDesc}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white px-6 py-2.5 text-sm font-bold transition-colors"
          >
            <Mail className="w-4 h-4" /> {t.btnContact}
          </Link>
          <Link
            href="/advertise"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#1F2D45] text-white px-6 py-2.5 text-sm font-bold transition-colors"
          >
            <Megaphone className="w-4 h-4 text-[#C8A45D]" /> {t.btnAdvertise}
          </Link>
          <Link
            href="/epaper"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-white/20 bg-white dark:bg-transparent px-6 py-2.5 text-sm font-bold text-[#101A2C] dark:text-white hover:border-[#D71920] transition-colors"
          >
            <Newspaper className="w-4 h-4" /> {t.btnEpaper}
          </Link>
        </div>
      </section>
    </main>
  );
}
