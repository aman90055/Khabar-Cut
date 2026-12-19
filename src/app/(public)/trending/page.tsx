import * as React from 'react';
import Link from 'next/link';
import { connection } from 'next/server';
import { Flame, Eye, Clock, ArrowUpRight, Zap } from 'lucide-react';
import { getTrendingArticles } from '@/lib/db/articles';
import { formatIstDate } from '@/lib/date';
import { formatCompactCount } from '@/lib/reels-utils';
import { NewsImage } from '@/components/ui/news-image';
import { MarketWidget } from '@/components/widgets/market-widget';
import { SidebarAd } from '@/components/ads/google-ad';

// Force fresh database reads on every request so /trending always reflects live views
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'लाइव ट्रेंडिंग खबरें (Trending Live) — Khabar Cut News',
  description: 'इस समय भारत और दुनिया में सबसे ज्यादा पढ़ी और शेयर की जा रही लाइव ट्रेंडिंग खबरें।',
};

const DEFAULT_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=720&q=80';

export default async function LiveTrendingPage() {
  await connection();
  const rawTrending = await getTrendingArticles(30);
  const articles = rawTrending.filter(
    (a) => Boolean(a.slug) && !a.slug.includes(' ') && a.title?.trim().length > 3
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-10 py-6 sm:py-8 space-y-8 text-slate-900 dark:text-slate-100">
      {/* Live Header Banner */}
      <div className="rounded-3xl bg-white dark:bg-[#0D1526] border border-slate-200/80 dark:border-white/10 p-5 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D90429] text-white text-[10px] font-black uppercase tracking-wider shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              LIVE TRENDING RANKINGS
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              रियल-टाइम व्यूज़ के आधार पर
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2.5 text-slate-900 dark:text-white">
            <Flame className="w-7 h-7 text-[#D90429] fill-[#D90429]" />
            अभी क्या ट्रेंड कर रहा है
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            पाठकों द्वारा अभी सबसे अधिक पढ़ी जा रही बड़ी खबरें — हर विज़िट पर लाइव अपडेट।
          </p>
        </div>

        <Link
          href="/"
          className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black hover:opacity-90 transition"
        >
          <Zap className="w-3.5 h-3.5 text-[#F6B100]" />
          होम न्यूज़ डेस्क
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Ranked Trending Feed */}
        <div className="lg:col-span-8 space-y-4">
          {articles.map((art, index) => {
            const catSlug = art.category?.slug || 'national';
            const href = `/${catSlug}/${art.slug}`;
            const img = art.featured_image?.public_url || DEFAULT_IMG;
            const views = Number((art as unknown as { views?: number; view_count?: number }).views ?? (art as unknown as { view_count?: number }).view_count ?? 0);

            return (
              <Link
                key={art.id}
                href={href}
                prefetch={false}
                className="group flex flex-col sm:flex-row gap-4 p-4 rounded-2xl bg-white dark:bg-[#0D1526] border border-slate-200/80 dark:border-white/10 hover:border-[#D90429]/50 hover:shadow-md transition-all"
              >
                <div className="relative w-full sm:w-48 aspect-video sm:aspect-[16/11] rounded-xl overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-900">
                  <NewsImage
                    src={img}
                    alt={art.title}
                    eager={index < 4}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-lg bg-[#D90429] text-white text-xs font-black shadow">
                    #{String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase text-[#0057FF] dark:text-sky-400 tracking-wider">
                        {art.category?.name || 'भारत'}
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-[#D90429] transition-colors shrink-0" />
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold leading-snug text-slate-900 dark:text-white group-hover:text-[#D90429] transition-colors line-clamp-2">
                      {art.title}
                    </h2>
                    {art.excerpt && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {art.excerpt}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 pt-2 border-t border-slate-100 dark:border-white/5 text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatIstDate(art.published_at, true) || 'ताज़ा'}
                    </span>
                    <span className="flex items-center gap-1 text-[#D90429] font-bold">
                      <Eye className="w-3.5 h-3.5" />
                      {formatCompactCount(views)} व्यूज़
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Live Market & Gold Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-32 space-y-5">
          <MarketWidget />
          <SidebarAd />
        </aside>
      </div>
    </div>
  );
}
