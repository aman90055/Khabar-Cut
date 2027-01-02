import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen, ChevronRight } from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const supabase = getPublicClient();
  const { count } = await supabase
    .from('web_stories')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'PUBLISHED')
    .is('deleted_at', null);

  return {
    title: 'वेब स्टोरीज़',
    description:
      'खबर कट की आकर्षक विज़ुअल वेब स्टोरीज़ — कम समय में देश, दुनिया, खेल और मनोरंजन की बड़ी झलकियाँ।',
    alternates: { canonical: `${siteConfig.url}/web-stories` },
    ...((count ?? 0) === 0 ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: 'वेब स्टोरीज़ | Khabar Cut',
      description: 'फ़ोटो और स्लाइड के माध्यम से ताज़ा खबरों की विज़ुअल झलक।',
      url: `${siteConfig.url}/web-stories`,
      type: 'website',
      images: [
        {
          url: `${siteConfig.url}/images/og-default.jpg`,
          width: 1200,
          height: 630,
          alt: 'Khabar Cut — वेब स्टोरीज़',
        },
      ],
    },
  };
}

interface WebStoryRow {
  id: string;
  title: string;
  slug: string;
  slides?: unknown;
  cover_image?: string | null;
  cover_image_url?: string | null;
}

export default async function WebStoriesPublicPage() {
  const supabase = getPublicClient();

  const { data: stories } = await supabase
    .from('web_stories')
    .select('id, title, slug, slides, cover_image, cover_image_url')
    .eq('status', 'PUBLISHED')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const list = (stories || []) as WebStoryRow[];

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'वेब स्टोरीज़', item: `${siteConfig.url}/web-stories` },
    ],
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Khabar Cut वेब स्टोरीज़',
    url: `${siteConfig.url}/web-stories`,
    inLanguage: 'hi-IN',
  };

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 xl:px-10 space-y-8 min-h-[70vh]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89]">
        <Link href="/" className="hover:text-[#D71920]">होम</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#101A2C] dark:text-white">वेब स्टोरीज़</span>
      </nav>

      <header className="border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-5">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase text-[#D71920] tracking-[0.14em]">
          <BookOpen className="h-3.5 w-3.5" /> Visual Stories
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#101A2C] dark:text-white mt-1.5">
          Khabar Cut वेब स्टोरीज़
        </h1>
        <p className="text-sm text-[#727B89] mt-1 max-w-xl">
          स्वाइप करके कम समय में प्रमुख खबरें, फ़ोटो निबंध और रोचक इन्फ़ोग्राफ़िक्स देखें।
        </p>
      </header>

      {list.length === 0 ? (
        <EmptyStatePanel
          icon={BookOpen}
          title="अभी कोई वेब स्टोरी प्रकाशित नहीं है"
          description="नई विज़ुअल स्टोरीज़ तैयार होते ही यहाँ प्रदर्शित होंगी। तब तक ताज़ा मुख्य खबरें पढ़ें।"
          primaryAction={{ label: 'ताज़ा खबरें देखें', href: '/trending' }}
          secondaryAction={{ label: 'होम पेज', href: '/' }}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {list.map((story) => {
            let slideCount = 0;
            try {
              const parsed = typeof story.slides === 'string' ? JSON.parse(story.slides) : story.slides;
              slideCount = Array.isArray(parsed) ? parsed.length : 0;
            } catch {
              slideCount = 0;
            }
            const cover = story.cover_image || story.cover_image_url;
            return (
              <Link
                key={story.id}
                href={`/web-stories/${encodeURIComponent(story.slug)}`}
                prefetch={false}
                className="group relative aspect-[9/16] w-full rounded-2xl overflow-hidden border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#D71920] shadow-sm flex flex-col justify-end text-white hover:border-[#D71920] transition-all"
              >
                {cover && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={cover}
                    alt={story.title}
                    className="absolute inset-0 h-full w-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                <div className="relative p-4 space-y-2 z-10">
                  <span className="inline-block px-2 py-0.5 rounded bg-[#D71920] font-bold uppercase tracking-wider text-[9px]">
                    {slideCount} स्लाइड्स
                  </span>
                  <h2 className="text-xs sm:text-sm font-extrabold leading-snug line-clamp-3 group-hover:underline">
                    {story.title}
                  </h2>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
