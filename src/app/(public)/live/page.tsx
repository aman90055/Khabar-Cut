import type { Metadata } from 'next';
import Link from 'next/link';
import { Tv, Radio, Flame, BookOpen, Newspaper, ChevronRight, ArrowRight } from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { formatIstDateTime } from '@/lib/date';
import { normalizeLiveStreamConfig } from '@/lib/live-stream';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'लाइव टीवी व ब्रेकिंग डेस्क',
  description:
    'खबर कट का लाइव वीडियो न्यूज़ प्रसारण व वास्तविक समय ब्रेकिंग न्यूज़ अपडेट डेस्क।',
  alternates: { canonical: `${siteConfig.url}/live` },
  openGraph: {
    title: 'लाइव टीवी व ब्रेकिंग डेस्क | Khabar Cut',
    description: 'लाइव वीडियो न्यूज़ बुलेटिन व ताज़ा ब्रेकिंग अपडेट्स।',
    url: `${siteConfig.url}/live`,
    type: 'website',
    images: [
      {
        url: `${siteConfig.url}/images/og-default.jpg`,
        width: 1200,
        height: 630,
        alt: 'Khabar Cut — लाइव टीवी व ब्रेकिंग डेस्क',
      },
    ],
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
  const [{ data }, { data: streamRow }] = await Promise.all([
    supabase
      .from('breaking_news')
      .select('id, title, created_at, article:articles!article_id(slug, category:categories!category_id(slug))')
      .eq('is_active', true)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('settings')
      .select('value')
      .eq('group', 'live_stream')
      .eq('key', 'primary')
      .maybeSingle(),
  ]);

  const breakingItems = (Array.isArray(data) ? data : []) as LiveBreakingRow[];
  const liveStream = normalizeLiveStreamConfig(streamRow?.value);

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'लाइव वीडियो न्यूज़', item: `${siteConfig.url}/live` },
    ],
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-10 py-6 sm:py-8 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-[#D71920]">होम</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#171A21] dark:text-white">लाइव वीडियो न्यूज़</span>
      </nav>

      <header className="border-b border-slate-200 dark:border-[#1F2D45] pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#D71920] inline-flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" /> {liveStream.enabled ? 'ON AIR · LIVE' : 'Broadcast Desk'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-black text-[#171A21] dark:text-white mt-1">
            Khabar Cut लाइव टीवी व ब्रेकिंग डेस्क
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            सीधे संपादकीय डेस्क से लाइव वीडियो न्यूज़ बुलेटिन व ताज़ा ब्रेकिंग सूचनाएं।
          </p>
        </div>

        <Link
          href="/live-blogs"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D71920] text-white text-xs font-bold hover:bg-[#AE1218] transition-colors shadow-sm"
        >
          लाइव ब्लॉग्स देखें <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Live YouTube Player or Clean White + Red Standby Card */}
        <div className="lg:col-span-8 space-y-4">
          {liveStream.enabled && liveStream.videoId ? (
            <>
              <div className="relative aspect-video rounded-3xl overflow-hidden bg-black border border-slate-200 dark:border-[#1F2D45] shadow-md">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${liveStream.videoId}?rel=0`}
                  title={liveStream.title || 'Khabar Cut Live Video News'}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
              <div className="rounded-2xl border border-slate-200/90 dark:border-[#1F2D45] bg-white/95 dark:bg-[#0D1526] backdrop-blur-xl p-5 space-y-2 shadow-sm">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D71920] text-white text-[10px] font-black uppercase tracking-wider">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE NOW
                </span>
                <h2 className="text-lg sm:text-xl font-black text-[#171A21] dark:text-white leading-snug">
                  {liveStream.title || 'Khabar Cut लाइव न्यूज़ बुलेटिन'}
                </h2>
                {liveStream.description && (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {liveStream.description}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="relative aspect-video rounded-3xl overflow-hidden bg-white dark:bg-[#0D1526] border border-slate-200/90 dark:border-[#1F2D45] border-t-2 border-t-[#D71920] shadow-sm flex items-center justify-center p-6 text-center">
              <div className="max-w-md space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#D71920]/10 border border-[#D71920]/20 text-[#D71920] flex items-center justify-center mx-auto">
                  <Tv className="w-8 h-8" />
                </div>
                <div className="space-y-1.5">
                  <span className="inline-flex items-center px-3 py-0.5 rounded-full bg-[#D71920]/8 border border-[#D71920]/20 text-[#D71920] text-[10px] font-black uppercase tracking-[0.14em]">
                    Broadcast Standby
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black text-[#171A21] dark:text-white">
                    इस समय कोई लाइव प्रसारण चालू नहीं है
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    विशेष राष्ट्रीय घटनाओं और न्यूज़ बुलेटिन के दौरान लाइव वीडियो स्ट्रीम यहाँ सक्रिय की जाएगी। तब तक दाईं ओर ताज़ा ब्रेकिंग न्यूज़ व ई-पेपर पढ़ें।
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <Link
                    href="/trending"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-bold transition-colors shadow-sm"
                  >
                    <Flame className="w-3.5 h-3.5" /> ट्रेंडिंग खबरें
                  </Link>
                  <Link
                    href="/epaper"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 dark:border-white/20 text-[#171A21] dark:text-white hover:border-[#D71920] hover:text-[#D71920] text-xs font-bold transition-colors"
                  >
                    <Newspaper className="w-3.5 h-3.5" /> दैनिक ई-पेपर
                  </Link>
                  <Link
                    href="/web-stories"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-slate-200 dark:border-white/20 text-[#171A21] dark:text-white hover:border-[#D71920] hover:text-[#D71920] text-xs font-bold transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" /> वेब स्टोरीज़
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Real Breaking News Rail */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200/90 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-[#1F2D45] pb-3">
            <Flame className="w-4 h-4 text-[#D71920]" />
            <h2 className="text-sm font-black uppercase tracking-wider text-[#171A21] dark:text-white">
              ताज़ा ब्रेकिंग न्यूज़
            </h2>
          </div>

          {breakingItems.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              अभी कोई सक्रिय ब्रेकिंग अलर्ट नहीं है।
            </p>
          ) : (
            <ul className="divide-y divide-slate-200/80 dark:divide-[#1F2D45]">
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
                      <p className="text-sm font-bold text-[#171A21] dark:text-white group-hover:text-[#D71920] leading-snug transition-colors">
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
