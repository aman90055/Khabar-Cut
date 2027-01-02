import type { Metadata } from 'next';
import { PopularGamesSection } from '@/components/games/popular-games-section';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Popular Games — फ्री ऑनलाइन मिनी गेम्स | Khabar Cut',
  description:
    'Khabar Cut पर खेलें फ्री और तेज़ ऑनलाइन मिनी गेम्स — Tic-Tac-Toe XO, Memory Flip, Connect 4, Match Puzzle, Rooftop Runner, Turbo Kart और बहुत कुछ।',
  alternates: { canonical: `${siteConfig.url}/games` },
  robots: { index: false, follow: true },
  openGraph: {
    title: 'Popular Games | Khabar Cut',
    description: 'बिना डाउनलोड किए सीधे ब्राउज़र में खेलें 8 मज़ेदार फ्री मिनी गेम्स।',
    images: [`${siteConfig.url}/logo.png`],
  },
};

export default function GamesPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6 xl:px-10 py-6 sm:py-10 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#171A21]">
          Popular Games
        </h1>
        <p className="text-sm text-slate-600">
          किसी भी गेम पर टैप करें और बिना डाउनलोड किए तुरंत खेलें।
        </p>
      </div>

      <PopularGamesSection title="ALL GAMES" showViewAll={false} />
    </div>
  );
}
