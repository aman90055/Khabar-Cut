import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, MapPin, Send } from 'lucide-react';
import { getAllStates } from '@/lib/db/states';
import { getPublicClient } from '@/lib/supabase/server';
import { IndiaRegionalMap, type MapDistrictItem } from '@/components/geo/india-regional-map';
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
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — 28 राज्य व 8 केंद्र शासित प्रदेश समाचार' }],
  },
};

export default async function StatesPage() {
  const supabase = getPublicClient();
  const [states, distRes] = await Promise.all([
    getAllStates(),
    supabase
      .from('districts')
      .select('id, name, slug, state_id')
      .order('name', { ascending: true }),
  ]);

  const stateById = new Map(states.map((st) => [st.id, st]));
  const districts: MapDistrictItem[] = (Array.isArray(distRes.data) ? distRes.data : [])
    .map((d: { id: string; name: string; slug: string; state_id: string }) => {
      const parent = stateById.get(d.state_id);
      if (!parent) return null;
      return {
        id: d.id,
        name: d.name,
        slug: d.slug,
        stateId: d.state_id,
        stateName: parent.name,
        stateSlug: parent.slug,
      };
    })
    .filter((x): x is MapDistrictItem => x !== null);

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'राज्य समाचार', item: `${siteConfig.url}/states` },
    ],
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'भारत के सभी 28 राज्य व 8 केंद्र शासित प्रदेश समाचार',
    url: `${siteConfig.url}/states`,
    inLanguage: 'hi-IN',
    description: metadata.description,
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-10 py-8 bg-[#F7F8FA] dark:bg-transparent">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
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
      <header className="mb-8 pb-5 border-b border-slate-200 dark:border-white/10 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-[#D71920] mb-2">
            <MapPin className="w-3.5 h-3.5" /> National News Intelligence
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#101A2C] dark:text-white tracking-tight">
            भारत के राज्य व केंद्र शासित प्रदेश
          </h1>
          <p className="text-sm text-[#727B89] dark:text-slate-400 mt-1.5 max-w-2xl">
            सभी {states.length} राज्य/UT और {districts.length} जिलों की खबरें तुरंत खोजें। केवल डेटाबेस में टैग की गई असली खबरें दिखाई जाती हैं।
          </p>
        </div>

        <Link
          href="/contact?type=tip"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#101A2C] dark:bg-[#D71920] text-white text-xs font-extrabold hover:bg-[#D71920] dark:hover:bg-red-700 transition-colors w-fit shrink-0"
        >
          <Send className="w-3.5 h-3.5 text-[#C8A45D] dark:text-white" />
          अपने क्षेत्र की खबर भेजें
        </Link>
      </header>

      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1 min-w-0">
          <IndiaRegionalMap states={states} districts={districts} />
        </div>

        <aside className="lg:w-[320px] xl:w-[336px] shrink-0">
          <div className="lg:sticky lg:top-32 space-y-6">
            <SidebarAd />
          </div>
        </aside>
      </div>
    </main>
  );
}
