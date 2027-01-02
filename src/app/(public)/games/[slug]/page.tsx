import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getGameBySlug, POPULAR_GAMES } from '@/lib/games';
import { GamePlayer } from '@/components/games/game-players';
import { PopularGamesSection } from '@/components/games/popular-games-section';
import { siteConfig } from '@/config/site';

export function generateStaticParams() {
  return POPULAR_GAMES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const game = getGameBySlug(slug);
  if (!game) return { title: 'Game Not Found | Khabar Cut' };
  return {
    title: `${game.title} (${game.hindiTitle}) — Free Game | Khabar Cut`,
    description: game.description,
    alternates: { canonical: `${siteConfig.url}/games/${encodeURIComponent(game.slug)}` },
    robots: { index: false, follow: true },
    openGraph: {
      title: `${game.title} | Khabar Cut Games`,
      description: game.description,
      images: [`${siteConfig.url}/logo.png`],
    },
  };
}

export default async function GameDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const game = getGameBySlug(slug);
  if (!game) notFound();

  return (
    <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6 xl:px-10 py-6 sm:py-10 space-y-8">
      <div className="space-y-2">
        <Link
          href="/games"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D71920] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> सभी गेम्स देखें
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#171A21]">
            {game.title}
          </h1>
          <span className="rounded-full bg-red-50 border border-red-200 px-3 py-0.5 text-[11px] font-black text-[#D71920]">
            {game.hindiCategory}
          </span>
        </div>
        <p className="text-sm text-slate-600">{game.description}</p>
        <p className="text-xs font-semibold text-slate-500">कंट्रोल: {game.controls}</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-8 shadow-sm">
        <GamePlayer slug={game.slug} />
      </div>

      <PopularGamesSection title="MORE POPULAR GAMES" showViewAll />
    </div>
  );
}
