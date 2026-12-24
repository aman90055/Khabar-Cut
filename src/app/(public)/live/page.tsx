import type { Metadata } from 'next';
import Link from 'next/link';
import { Tv, Radio, Flame, BookOpen, Newspaper, ChevronRight, ArrowRight } from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { formatIstDateTime } from '@/lib/date';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'लाइव टीवी व ब्रेकिंग डेस्क',
  description:
    'खबर कट का लाइव प्रसारण व वास्तविक समय ब्रेकिंग न्यूज़ अपडेट डेस्क। केवल सत्यापित व डेटाबेस-संचालित समाचार।',
  alternates: { canonical: `${siteConfig.url}/live` },
  openGraph: {
    title: 'लाइव टीवी व ब्रेकिंग डेस्क | Khabar Cut',
    description: 'ब्रेकिंग न्यूज़ बुलेटिन व डिजिटल न्यूज़ अपडेट्स।',
    url: `${siteConfig.url}/live`,
    type: 'website',
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — लाइव टीवी व ब्रेकिंग डेस्क' }],
  },
};

interface LiveBreakingRow {
  id: string;
  title: string;
  created_at?: string | null;
  article?: {
    slug?: string | null;
    category?: { slug?: string | null } | Array<{ slug?: string | null }> | null;
  } | Array<{
    slug?: string | null;
    category?: { slug?: string | null } | Array<{ slug?: string | null }> | null;
  }> | null;
}

export default async function PublicLivePage() {
  const supabase = getPublicClient();
  const { data } = await supabase
    .from('breaking_news')
    .select('id, title, created_at, article:articles!article_id(slug, category:categories!category_id(slug))')
    .eq('is_active', true)
    .order('priority', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(10);

  const breakingItems = (Array.isArray(data) ? data : []) as LiveBreakingRow[];

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'लाइव डेस्क', item: `${siteConfig.url}/live` },
    ],
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-10 py-6 sm:py-8 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89]">
        <Link href="/" className="hover:text-[#D71920]">होम</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#101A2C] dark:text-white">लाइव टीवी व ब्रेकिंग डेस्क</span>
      </nav>

      <header className="border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#D71920] inline-flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" /> Broadcast Desk
          </p>
          <h1 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white mt-1">
            Khabar Cut लाइव टीवी व ब्रेकिंग डेस्क
          </h1>
          <p className="text-xs sm:text-sm text-[#727B89] dark:text-slate-400 mt-1">
            कोई भी नकली दर्शक संख्या नहीं — सीधे संपादकीय डेस्क से जुड़ी ताज़ा ब्रेकिंग सूचनाएं।
          </p>
        </div>

        <Link
          href="/live-blogs"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] dark:bg-[#D71920] text-white text-xs font-bold hover:bg-[#D71920] dark:hover:bg-red-700 transition-colors"
        >
          लाइव ब्लॉग्स देखें <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Broadcast Theater Panel (Honest Standby State) */}
        <div className="lg:col-span-8 space-y-5">
          <div className="relative aspect-video rounded-3xl overflow-hidden bg-[#D71920] border border-[#1F2D45] shadow-lg flex items-center justify-center p-6 text-center">
            <div className="max-w-md space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-white/10 border border-[#C8A45D]/40 text-[#DEC285] flex items-center justify-center mx-auto">
                <Tv className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center px-3 py-0.5 rounded-full bg-white/10 text-[#DEC285] text-[10px] font-black uppercase tracking-[0.14em]">
                  Broadcast Standby
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  इस समय कोई लाइव प्रसारण चालू नहीं है
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  विशेष राष्ट्रीय घटनाओं और न्यूज़ बुलेटिन के दौरान लाइव स्ट्रीमिंग यहाँ सक्रिय की जाएगी। तब तक दाईं ओर ताज़ा ब्रेकिंग न्यूज़ व ई-पेपर पढ़ें।
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <Link
                  href="/trending"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-bold transition-colors"
                >
                  <Flame className="w-3.5 h-3.5" /> ट्रेंडिंग खबरें
                </Link>
                <Link
                  href="/epaper"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/25 text-white hover:bg-white/10 text-xs font-bold transition-colors"
                >
                  <Newspaper className="w-3.5 h-3.5" /> दैनिक ई-पेपर
                </Link>
                <Link
                  href="/web-stories"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/25 text-white hover:bg-white/10 text-xs font-bold transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5" /> वेब स्टोरीज़
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Real Breaking News Rail */}
        <aside className="lg:col-span-4 rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-3">
            <Flame className="w-4 h-4 text-[#D71920]" />
            <h2 className="text-sm font-black uppercase tracking-wider text-[#101A2C] dark:text-white">
              ताज़ा ब्रेकिंग न्यूज़
            </h2>
          </div>

          {breakingItems.length === 0 ? (
            <p className="text-xs text-[#727B89] py-6 text-center">
              अभी कोई सक्रिय ब्रेकिंग अलर्ट नहीं है।
            </p>
          ) : (
            <ul className="divide-y divide-[#E2E6ED] dark:divide-[#1F2D45]">
              {breakingItems.map((item) => {
                const art = Array.isArray(item.article) ? item.article[0] : item.article;
                const cat = art ? (Array.isArray(art.category) ? art.category[0] : art.category) : null;
                const href =
                  art?.slug && !art.slug.includes(' ')
                    ? `/${cat?.slug || 'national'}/${art.slug}`
                    : `/search?q=${encodeURIComponent(item.title.slice(0, 40))}`;
                return (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <Link
                      href={href}
                      prefetch={false}
                      className="group block space-y-1"
                    >
                      {item.created_at && (
                        <span className="text-[10px] font-bold text-[#D71920] tabular-nums">
                          {formatIstDateTime(item.created_at)}
                        </span>
                      )}
                      <p className="text-sm font-bold text-[#101A2C] dark:text-white group-hover:text-[#D71920] leading-snug transition-colors">
                        {item.title}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </main>
  );
}
