import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { getPublicClient, getAuthUser } from '@/lib/supabase/server';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { formatIstDateTime } from '@/lib/date';
import {
  PRIMARY_STREAM_KEY,
  normalizeLiveStreamConfig,
} from '@/lib/live-stream';
import { getLiveHubState } from '@/lib/db/live-hub';
import {
  LiveStreamStudio,
  type ActiveLiveBlogBanner,
  type LiveBreakingItem,
  type LiveReelItem,
} from '@/components/live/live-stream-studio';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'लाइव टीवी व इंटरैक्टिव ब्रेकिंग स्टूडियो',
  description:
    'खबर कट का लाइव वीडियो न्यूज़ प्रसारण, रीयल-टाइम रिएक्शन, लाइव चैट, जनमत पोल और ताज़ा ब्रेकिंग न्यूज़ डेस्क।',
  alternates: { canonical: `${siteConfig.url}/live` },
  openGraph: {
    title: 'लाइव टीवी व इंटरैक्टिव ब्रेकिंग स्टूडियो | Khabar Cut',
    description: 'लाइव वीडियो न्यूज़ बुलेटिन, लाइव रिएक्शन, चैट और ब्रेकिंग अपडेट्स।',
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
  const [breakingRes, streamRes, liveBlogRes, reelsRes, hubState, authUser] =
    await Promise.all([
      supabase
        .from('breaking_news')
        .select(
          'id, title, created_at, article:articles!article_id(slug, category:categories!category_id(slug))'
        )
        .eq('is_active', true)
        .order('priority', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(12),
      supabase
        .from('settings')
        .select('value')
        .eq('group', 'live_stream')
        .eq('key', PRIMARY_STREAM_KEY)
        .maybeSingle(),
      supabase
        .from('live_blogs')
        .select('id, title, started_at')
        .eq('status', 'ACTIVE')
        .is('deleted_at', null)
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('videos')
        .select('id, title, slug, thumbnail_url, duration, view_count')
        .eq('status', 'PUBLISHED')
        .is('deleted_at', null)
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(8),
      getLiveHubState(PRIMARY_STREAM_KEY, null),
      getAuthUser().catch(() => null),
    ]);

  const liveStream = normalizeLiveStreamConfig(streamRes.data?.value);

  const breakingRows = (Array.isArray(breakingRes.data)
    ? breakingRes.data
    : []) as LiveBreakingRow[];

  const breakingItems: LiveBreakingItem[] = breakingRows.map((item) => {
    const art = Array.isArray(item.article) ? item.article[0] : item.article;
    const cat = art
      ? Array.isArray(art.category)
        ? art.category[0]
        : art.category
      : null;
    const href =
      art?.slug && !art.slug.includes(' ')
        ? `/${cat?.slug || 'national'}/${art.slug}`
        : `/search?q=${encodeURIComponent(item.title.slice(0, 40))}`;
    return {
      id: item.id,
      title: item.title,
      href,
      timeLabel: item.created_at ? formatIstDateTime(item.created_at) : '',
    };
  });

  const reels: LiveReelItem[] = (Array.isArray(reelsRes.data)
    ? reelsRes.data
    : []
  ).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    slug: String(r.slug),
    thumbnailUrl: r.thumbnail_url ? String(r.thumbnail_url) : null,
    duration: typeof r.duration === 'number' ? r.duration : null,
    viewCount: Number(r.view_count ?? 0),
  }));

  const activeLiveBlog: ActiveLiveBlogBanner | null = liveBlogRes.data?.id
    ? {
        id: String(liveBlogRes.data.id),
        title: String(liveBlogRes.data.title),
        startedAt: String(liveBlogRes.data.started_at),
      }
    : null;

  const sessionUserName =
    (authUser?.user_metadata as { full_name?: string } | undefined)?.full_name ||
    authUser?.email?.split('@')[0] ||
    null;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'लाइव वीडियो न्यूज़',
        item: `${siteConfig.url}/live`,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-10 pt-5 pb-24 sm:pt-7 lg:pb-8 space-y-5">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
        <Link href="/" className="hover:text-[#D71920] font-semibold">
          होम
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#171A21]">लाइव वीडियो न्यूज़</span>
      </nav>

      <LiveStreamStudio
        config={liveStream}
        initialState={hubState}
        breakingItems={breakingItems}
        reels={reels}
        activeLiveBlog={activeLiveBlog}
        sessionUserName={sessionUserName}
      />
    </main>
  );
}
