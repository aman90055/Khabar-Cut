import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Film, ArrowLeft } from 'lucide-react';
import {
  getActiveReelCategories,
  getPublishedReels,
  getEditorialTeamForReels,
} from '@/lib/db/reels';
import { getReelAdsConfig } from '@/lib/db/reel-ads';
import { ReelsFeed } from '@/components/reels/reels-feed';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';
import { siteConfig } from '@/config/site';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'रील्स',
  description:
    'खबर कट वर्टिकल न्यूज़ रील्स: देश, राज्य, विज्ञान, खेल और राजनीति की तेज़ व सटीक वीडियो झलकियाँ।',
  alternates: { canonical: `${siteConfig.url}/reels` },
  openGraph: {
    title: 'रील्स | Khabar Cut',
    description: 'खबर कट की ताज़ा शॉर्ट न्यूज़ रील्स।',
    url: `${siteConfig.url}/reels`,
    type: 'website',
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — न्यूज़ रील्स' }],
  },
};

export default async function ReelsPage() {
  const [reels, categories, reelAdsConfig] = await Promise.all([
    getPublishedReels({ limit: 40 }),
    getActiveReelCategories(),
    getReelAdsConfig(),
  ]);
  const { team: staffAuthors, commentCounts } = await getEditorialTeamForReels(reels);

  if (reels.length === 0) {
    return (
      <main className="min-h-screen bg-white text-[#171A21] flex flex-col justify-center px-4 py-12">
        <h1 className="sr-only">खबर कट न्यूज़ रील्स (Short Video News)</h1>
        <div className="mx-auto max-w-xl w-full space-y-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D71920] hover:underline transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> होम पेज पर लौटें
          </Link>
          <EmptyStatePanel
            icon={Film}
            kicker="Khabar Cut Reels"
            title="अभी कोई न्यूज़ रील प्रकाशित नहीं हुई है"
            description="हमारी संपादकीय वीडियो टीम द्वारा नई शॉर्ट रील्स अपलोड होते ही वे यहाँ दिखाई देंगी। तब तक विज़ुअल वेब स्टोरीज़ या ट्रेंडिंग खबरें देखें।"
            primaryAction={{ label: 'वेब स्टोरीज़ देखें', href: '/web-stories' }}
            secondaryAction={{ label: 'ट्रेंडिंग खबरें', href: '/trending' }}
          />
        </div>
      </main>
    );
  }

  return (
    <>
      <h1 className="sr-only">खबर कट न्यूज़ रील्स (Short Video News)</h1>
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F4F5F7] flex flex-col items-center justify-center gap-3 text-[#171A21]">
            <div className="w-12 h-12 rounded-2xl bg-[#D71920]/10 flex items-center justify-center">
              <Film className="w-6 h-6 text-[#D71920] animate-pulse" />
            </div>
            <p className="text-sm font-extrabold tracking-tight">रील्स लोड हो रही हैं…</p>
          </div>
        }
      >
        <ReelsFeed
          reels={reels}
          categories={categories}
          staffAuthors={staffAuthors}
          initialCommentCounts={commentCounts}
          reelAdsConfig={reelAdsConfig}
        />
      </Suspense>
    </>
  );
}
