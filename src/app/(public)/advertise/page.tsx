import type { Metadata } from 'next';
import Link from 'next/link';
import { Map, LayoutGrid, ShieldCheck, Mail, ArrowRight, ChevronRight } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';

export const metadata: Metadata = {
  title: 'विज्ञापन व मीडिया पार्टनरशिप',
  description:
    'खबर कट पर पारदर्शी विज्ञापन विकल्प — डिस्प्ले बैनर, स्पॉन्सर्ड कंटेंट, वेब स्टोरीज़ व न्यूज़लेटर प्लेसमेंट।',
  alternates: { canonical: `${siteConfig.url}/advertise` },
  openGraph: {
    title: 'विज्ञापन व मीडिया पार्टनरशिप | Khabar Cut',
    description: 'स्पॉन्सर्ड व डिस्प्ले विज्ञापन के लिए खबर कट मीडिया टीम से संपर्क करें।',
    url: `${siteConfig.url}/advertise`,
    type: 'website',
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — विज्ञापन व मीडिया पार्टनरशिप' }],
  },
};

const PLACEMENTS = [
  {
    title: 'डिस्प्ले बैनर एड्स (Display Banners)',
    spec: 'हेडर लीडरबोर्ड (728×90), इन-आर्टिकल (300×250), मोबाइल स्टिकी (320×50) और साइडबार प्लेसमेंट।',
  },
  {
    title: 'स्पॉन्सर्ड रिपोर्ट्स (Sponsored Content)',
    spec: 'संपादकीय सामग्री से स्पष्ट रूप से अलग "Sponsored" लेबलिंग के साथ ब्रांड स्टोरी व घोषणाएं।',
  },
  {
    title: 'डिजिटल ई-पेपर व वेब स्टोरीज़',
    spec: 'दैनिक 8-पृष्ठीय डिजिटल ब्रॉडशीट ई-पेपर और विज़ुअल वेब स्टोरीज़ के बीच ब्रांड स्पॉट्स।',
  },
  {
    title: 'डेली न्यूज़लेटर व विशेष कवरेज',
    spec: 'क्षेत्रीय व राष्ट्रीय विशेष अभियानों में कस्टम न्यूज़लेटर स्पॉन्सरशिप।',
  },
];

export default function AdvertisePage() {
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'विज्ञापन दें', item: `${siteConfig.url}/advertise` },
    ],
  };

  return (
    <main className="mx-auto max-w-[1180px] px-4 sm:px-6 xl:px-10 py-10 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89]">
        <Link href="/" className="hover:text-[#D71920]">होम</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#101A2C] dark:text-white">विज्ञापन दें</span>
      </nav>

      <header className="text-center space-y-3 max-w-3xl mx-auto">
        <span className="inline-flex rounded-full bg-[#C8A45D]/15 border border-[#C8A45D]/50 text-[#8F6F2C] dark:text-[#DEC285] font-extrabold text-[10px] uppercase tracking-[0.14em] px-3.5 py-1">
          Media Kit & Partnerships
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-[#101A2C] dark:text-white tracking-tight">
          Khabar Cut के साथ पारदर्शी ब्रांड पार्टनरशिप
        </h1>
        <p className="text-sm sm:text-base text-[#555E6C] dark:text-slate-300">
          राष्ट्रीय व राज्य-स्तरीय हिंदी समाचार पाठकों के बीच स्पष्ट विज्ञापन मानकों और Google विज्ञापन नीतियों के अनुरूप अपने ब्रांड को प्रस्तुत करें।
        </p>
      </header>

      {/* Verifiable Capabilities (no fabricated traffic claims) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-2xl p-6 space-y-2.5 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#D71920]/10 text-[#D71920] flex items-center justify-center mx-auto">
            <Map className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-black text-[#101A2C] dark:text-white">28 राज्य • 8 UT</h2>
          <p className="text-xs text-[#727B89]">राष्ट्रीय व क्षेत्रीय श्रेणियों के लिए समर्पित नेटवर्क संरचना</p>
        </div>

        <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-2xl p-6 space-y-2.5 text-center">
          <div className="w-11 h-11 rounded-xl bg-[#C8A45D]/15 text-[#8F6F2C] dark:text-[#DEC285] flex items-center justify-center mx-auto">
            <LayoutGrid className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-black text-[#101A2C] dark:text-white">मल्टी-फॉर्मेट</h2>
          <p className="text-xs text-[#727B89]">डिस्प्ले बैनर, ई-पेपर, वेब स्टोरीज़ व स्पॉन्सर्ड विकल्प</p>
        </div>

        <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-2xl p-6 space-y-2.5 text-center">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-black text-[#101A2C] dark:text-white">स्पष्ट पृथक्करण</h2>
          <p className="text-xs text-[#727B89]">संपादकीय समाचार और भुगतान की गई सामग्री का साफ़ अंतर</p>
        </div>
      </div>

      {/* Placement Options */}
      <section className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-3xl p-6 sm:p-8 space-y-6">
        <h2 className="text-xl font-extrabold text-[#101A2C] dark:text-white border-l-4 border-[#C8A45D] pl-3">
          उपलब्ध विज्ञापन विकल्प (Available Placements)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PLACEMENTS.map((p, idx) => (
            <div
              key={p.title}
              className="border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] p-5 rounded-2xl space-y-1.5"
            >
              <h3 className="text-sm font-extrabold text-[#101A2C] dark:text-white">
                {idx + 1}. {p.title}
              </h3>
              <p className="text-xs text-[#555E6C] dark:text-slate-400 leading-relaxed">
                {p.spec}
              </p>
            </div>
          ))}
        </div>
        <p className="text-xs text-[#727B89] border-t border-[#E2E6ED] dark:border-[#1F2D45] pt-4">
          <strong>ईमानदार पारदर्शिता:</strong> सत्यापित लाइव ट्रैफ़िक/इंप्रेशन रिपोर्ट अनुरोध पर सीधे Google Analytics 4 से साझा की जाती हैं। कोई भी अनुमानित या बढ़ा-चढ़ाकर बताए गए आंकड़े प्रकाशित नहीं किए जाते।
        </p>
      </section>

      {/* CTA */}
      <section className="text-center bg-white text-[#171A21] rounded-3xl p-8 sm:p-10 space-y-4 border border-slate-200 border-t-[3px] border-t-[#D71920] shadow-sm">
        <h2 className="text-2xl font-black text-[#171A21]">मीडिया किट और रेट कार्ड के लिए संपर्क करें</h2>
        <p className="text-sm text-slate-600">
          आधिकारिक ईमेल:{' '}
          <a
            href={`mailto:${siteConfig.publisherEmail}`}
            className="font-bold underline text-[#D71920] hover:text-[#AE1218]"
          >
            {siteConfig.publisherEmail}
          </a>
        </p>
        <Link
          href="/contact?type=ad"
          className="inline-flex items-center gap-2 bg-[#D71920] hover:bg-[#AE1218] text-white px-7 py-3 rounded-xl font-extrabold text-sm shadow-sm transition-colors"
        >
          <Mail className="w-4 h-4" />
          विज्ञापन पूछताछ भेजें
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>
    </main>
  );
}
