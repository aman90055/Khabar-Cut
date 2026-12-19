import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getActiveReelCategories, getPublishedReels } from '@/lib/db/reels';
import { ReelsFeed } from '@/components/reels/reels-feed';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Reels | खबर कट रील्स — Khabar Cut News',
  description:
    'इंस्टाग्राम स्टाइल 9:16 वर्टिकल न्यूज़ रील्स: परिसीमन, ISRO, बाजार, खेल और देश की ताज़ा बड़ी खबरें।',
};

export default async function ReelsPage() {
  const [reels, categories] = await Promise.all([
    getPublishedReels({ limit: 40 }),
    getActiveReelCategories(),
  ]);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black flex items-center justify-center text-white text-sm font-bold">
          रील्स लोड हो रही हैं...
        </div>
      }
    >
      <ReelsFeed reels={reels} categories={categories} />
    </Suspense>
  );
}
