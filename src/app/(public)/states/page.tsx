import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, MapPin } from 'lucide-react';
import { getAllStates } from '@/lib/db/states';
import { IndiaRegionalMap } from '@/components/geo/india-regional-map';
import { SidebarAd } from '@/components/ads/google-ad';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'राज्य व केंद्र शासित प्रदेश समाचार (28 राज्य • 8 UT)',
  description:
    'भारत के सभी 28 राज्यों और 8 केंद्र शासित प्रदेशों की क्षेत्रीय व जिलावार ताज़ा हिंदी खबरें — Khabar Cut National News Intelligence।',
  alternates: {
    canonical: `${siteConfig.url}/states`,
  },
  openGraph: {
    title: 'भारत के सभी 28 राज्य व 8 UT समाचार',
    description: 'राज्यवार और जिलावार ताज़ा खबरें खोजें।',
    url: `${siteConfig.url}/states`,
    type: 'website',
  },
};

export default async function StatesPage() {
  const states = await getAllStates();

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'राज्य समाचार', item: `${siteConfig.url}/states` },
    ],
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-10 py-8 bg-[#F7F8FA] dark:bg-transparent">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89] mb-5">
        <Link href="/" className="hover:text-[#D71920]">
          होम
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#101A2C] dark:text-white">राज्य समाचार</span>
      </nav>

      {/* Editorial Header */}
      <header className="mb-8 pb-5 border-b border-slate-200 dark:border-white/10">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[#D71920] mb-2">
          <MapPin className="w-3.5 h-3.5" /> National News Intelligence
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-[#101A2C] dark:text-white tracking-tight">
          भारत के राज्य व केंद्र शासित प्रदेश
        </h1>
        <p className="text-sm text-[#727B89] dark:text-slate-400 mt-1.5 max-w-2xl">
          सभी 28 राज्यों और 8 केंद्र शासित प्रदेशों की खबरें देखें। केवल डेटाबेस में टैग की गई असली खबरें दिखाई जाती हैं।
        </p>
      </header>

      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1 min-w-0">
          <IndiaRegionalMap states={states} />
        </div>

        <aside className="lg:w-[320px] xl:w-[336px] shrink-0">
          <div className="lg:sticky lg:top-32">
            <SidebarAd />
          </div>
        </aside>
      </div>
    </main>
  );
}
