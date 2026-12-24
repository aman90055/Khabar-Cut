import Link from 'next/link';
import { POPULAR_GAMES, type GameSlug } from '@/lib/games';
import { Play } from 'lucide-react';

function GameArtwork({ slug }: { slug: GameSlug }) {
  switch (slug) {
    case 'turbo-kart':
      return (
        <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-sky-500 via-blue-600 to-slate-900">
          {/* Track perspective */}
          <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-b from-slate-700 to-slate-900 [clip-path:polygon(30%_0%,70%_0%,100%_100%,0%_100%)]" />
          <div className="absolute left-1/2 bottom-0 h-[60%] w-1 -translate-x-1/2 border-l-2 border-dashed border-amber-300/80" />
          <div className="absolute bottom-2 left-3 h-3 w-3 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
          <div className="absolute bottom-2 right-3 h-3 w-3 rounded-full bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.9)]" />
          {/* Speed lines */}
          <div className="absolute inset-x-4 top-3 flex justify-between opacity-70">
            <span className="h-1 w-8 rounded-full bg-white/40" />
            <span className="h-1 w-6 rounded-full bg-white/30" />
          </div>
          {/* Badge */}
          <div className="absolute inset-x-0 top-3 flex justify-center">
            <span className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-0.5 text-[11px] font-black italic tracking-wide text-slate-950 shadow-lg ring-2 ring-white/80">
              TURBO KART
            </span>
          </div>
          {/* Kart icon */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center">
            <div className="flex items-center gap-1 rounded-t-lg bg-[#D71920] px-4 py-1.5 shadow-lg border border-white/40">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
              <span className="h-2 w-5 rounded-full bg-sky-200/90" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
            </div>
            <div className="flex w-16 justify-between -mt-1">
              <span className="h-3.5 w-3.5 rounded-full bg-slate-950 ring-2 ring-white/50" />
              <span className="h-3.5 w-3.5 rounded-full bg-slate-950 ring-2 ring-white/50" />
            </div>
          </div>
        </div>
      );

    case 'island-quest':
      return (
        <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-sky-400 via-cyan-300 to-blue-500">
          {/* Sun */}
          <div className="absolute right-4 top-3 h-9 w-9 rounded-full bg-gradient-to-br from-yellow-200 to-amber-400 shadow-[0_0_24px_rgba(253,224,71,0.9)]" />
          {/* Clouds */}
          <div className="absolute left-4 top-3 h-3.5 w-10 rounded-full bg-white/80" />
          <div className="absolute left-9 top-2 h-4 w-8 rounded-full bg-white/90" />
          {/* Ocean & Sand */}
          <div className="absolute inset-x-0 bottom-4 h-6 bg-cyan-600/80" />
          <div className="absolute inset-x-0 bottom-0 h-5 bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 border-t-2 border-amber-200" />
          {/* Palms */}
          <span className="absolute bottom-4 left-2 text-2xl leading-none select-none">🌴</span>
          <span className="absolute bottom-4 right-2 text-2xl leading-none select-none">🌴</span>
          {/* Title */}
          <div className="absolute inset-0 flex flex-col items-center justify-center -mt-1 px-2 text-center">
            <span className="text-[19px] sm:text-[21px] font-black leading-[0.95] tracking-tight text-amber-300 drop-shadow-[0_2px_0_#7c2d12] [text-shadow:_0_2px_0_#7c2d12,_0_4px_10px_rgba(0,0,0,0.35)]">
              ISLAND
              <br />
              QUEST
            </span>
            <span className="mt-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-white shadow">
              Coin Adventure
            </span>
          </div>
        </div>
      );

    case 'memory-flip':
      return (
        <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-sky-100 via-indigo-100 to-amber-50">
          {/* Floating pastel cards */}
          <div className="absolute left-3 top-3 h-8 w-8 -rotate-12 rounded-lg bg-indigo-500 shadow-md flex items-center justify-center text-white text-xs font-black">?</div>
          <div className="absolute left-9 bottom-3 h-8 w-8 rotate-12 rounded-lg bg-white border border-pink-200 shadow-md flex items-center justify-center text-sm">🌸</div>
          <div className="absolute right-4 top-3 h-8 w-8 rotate-12 rounded-lg bg-white border border-sky-200 shadow-md flex items-center justify-center text-sm">💎</div>
          <div className="absolute right-8 bottom-3 h-8 w-8 -rotate-6 rounded-lg bg-white border border-amber-200 shadow-md flex items-center justify-center text-sm">🔔</div>
          <div className="absolute right-2 bottom-7 h-7 w-7 rotate-12 rounded-lg bg-violet-500 shadow-md flex items-center justify-center text-white text-[10px] font-black">★</div>
          {/* Title */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[19px] sm:text-[21px] font-black leading-[0.95] tracking-tight text-indigo-700 [text-shadow:_0_2px_0_#fff,_0_4px_12px_rgba(67,56,202,0.3)]">
              Memory
              <br />
              Flip
            </span>
          </div>
        </div>
      );

    case 'tic-tac-toe':
      return (
        <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-950">
          {/* Neon Grid */}
          <div className="absolute inset-y-3 left-[54%] grid grid-cols-3 grid-rows-3 w-24 h-24 -translate-x-1/2 gap-0.5">
            {['O', 'X', 'O', '', 'O', 'X', 'X', '', 'O'].map((cell, idx) => (
              <div
                key={idx}
                className="flex items-center justify-center border border-cyan-400/50 text-xs font-black"
              >
                {cell === 'X' && <span className="text-cyan-300 drop-shadow-[0_0_6px_#22d3ee]">✕</span>}
                {cell === 'O' && <span className="text-fuchsia-400 drop-shadow-[0_0_6px_#e879f9]">◯</span>}
              </div>
            ))}
          </div>
          {/* Neon win slash */}
          <div className="pointer-events-none absolute left-[40%] top-2 h-28 w-1 -rotate-45 rounded-full bg-fuchsia-400 shadow-[0_0_14px_#f0abfc]" />
          {/* Left badge */}
          <div className="absolute left-3 top-3 flex flex-col items-start">
            <span className="text-xs leading-none mb-0.5">👑</span>
            <span className="rounded-lg bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-2 py-0.5 text-[10px] font-black text-white shadow-md">
              Tic-Tac-Toe
            </span>
            <span className="text-[11px] font-black text-amber-300 ml-1 drop-shadow">XO</span>
          </div>
        </div>
      );

    case 'match-puzzle':
      return (
        <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-amber-700 via-orange-800 to-amber-950">
          {/* Subtle wood grain lines */}
          <div className="absolute inset-0 opacity-20 bg-[repeating-linear-gradient(0deg,transparent,transparent_10px,rgba(0,0,0,0.25)_10px,rgba(0,0,0,0.25)_11px)]" />
          {/* Top title */}
          <div className="relative z-10 flex flex-col items-center pt-2.5">
            <span className="rounded-lg bg-amber-950/70 border border-amber-400/60 px-2.5 py-0.5 text-[11px] font-black tracking-wide text-amber-200 shadow">
              MATCH PUZZLE
            </span>
            {/* Equation */}
            <div className="mt-2 font-mono text-2xl sm:text-[26px] font-black tracking-widest text-amber-100 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
              4 + 3 = 9
            </div>
            <span className="mt-1.5 rounded-full bg-emerald-500 px-3 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow">
              ▶ Play
            </span>
          </div>
        </div>
      );

    case 'sky-jumper':
      return (
        <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-sky-500 via-indigo-400 to-emerald-400">
          {/* Brick platforms */}
          <div className="absolute bottom-0 inset-x-0 h-5 bg-gradient-to-r from-amber-700 to-orange-800 border-t-4 border-emerald-500" />
          <div className="absolute left-3 top-14 h-3 w-12 rounded bg-amber-500 border-b-2 border-amber-800 shadow" />
          <div className="absolute right-4 top-10 h-3 w-14 rounded bg-amber-500 border-b-2 border-amber-800 shadow" />
          {/* Coins */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 flex gap-1.5">
            <span className="h-4 w-4 rounded-full bg-yellow-300 border-2 border-amber-600 shadow" />
            <span className="h-4 w-4 rounded-full bg-yellow-300 border-2 border-amber-600 shadow -mt-2" />
            <span className="h-4 w-4 rounded-full bg-yellow-300 border-2 border-amber-600 shadow" />
          </div>
          {/* Title */}
          <div className="relative z-10 flex justify-center pt-3">
            <span className="rounded-xl bg-white/90 px-3 py-0.5 text-xs font-black tracking-tight text-indigo-800 shadow-md">
              SKY JUMPER
            </span>
          </div>
        </div>
      );

    case 'rooftop-runner':
      return (
        <div className="relative h-full w-full overflow-hidden bg-gradient-to-b from-sky-200 via-slate-200 to-slate-400">
          {/* Sun glow */}
          <div className="absolute right-8 bottom-8 h-12 w-12 rounded-full bg-white/90 blur-md" />
          {/* Skyline silhouettes */}
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-1 px-1">
            <div className="w-[26%] h-9 bg-slate-800 rounded-tr-sm" />
            <div className="w-[22%] h-6 bg-slate-900 rounded-t-sm" />
            <div className="w-[24%] h-11 bg-slate-700 rounded-t-sm" />
            <div className="w-[24%] h-8 bg-slate-900 rounded-tl-sm" />
          </div>
          {/* Runner + coin */}
          <span className="absolute bottom-8 left-[58%] text-xl leading-none select-none">🏃</span>
          <span className="absolute bottom-11 right-[20%] h-4 w-4 rounded-full bg-amber-400 ring-2 ring-yellow-200 shadow-[0_0_10px_#fbbf24]" />
          {/* Title */}
          <div className="relative z-10 p-3">
            <span className="block text-[15px] sm:text-[17px] font-black leading-[0.95] tracking-tight text-slate-950">
              ROOFTOP
              <br />
              RUNNER
            </span>
          </div>
        </div>
      );

    case 'connect-4':
      return (
        <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-amber-200 via-orange-100 to-rose-100">
          {/* Wooden desk */}
          <div className="absolute inset-x-0 bottom-0 h-5 bg-amber-700/80" />
          {/* Connect 4 Frame */}
          <div className="absolute inset-x-0 bottom-2 flex flex-col items-center">
            <span className="rounded-t-md bg-[#D71920] px-2.5 py-0.5 text-[9px] font-black tracking-wider text-amber-200 shadow">
              CONNECT 4 DOTS
            </span>
            <div className="grid grid-cols-6 gap-1 rounded-lg bg-[#D71920] p-1.5 border-2 border-red-800 shadow-lg">
              {[
                0, 0, 0, 0, 0, 0,
                0, 0, 2, 0, 0, 0,
                0, 2, 1, 2, 0, 0,
                1, 1, 1, 1, 2, 0,
              ].map((dot, idx) => (
                <span
                  key={idx}
                  className={`h-3 w-3 rounded-full ${
                    dot === 1
                      ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.9)]'
                      : dot === 2
                      ? 'bg-rose-400'
                      : 'bg-amber-950/60'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      );
  }
}

export function PopularGamesSection({
  title = 'POPULAR GAMES',
  showViewAll = true,
  limit,
}: {
  title?: string;
  showViewAll?: boolean;
  limit?: number;
}) {
  const games = typeof limit === 'number' ? POPULAR_GAMES.slice(0, limit) : POPULAR_GAMES;

  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-2.5">
        <h2 className="text-sm sm:text-base font-black uppercase tracking-[0.06em] text-[#171A21]">
          {title}
        </h2>
        {showViewAll && (
          <Link
            href="/games"
            prefetch={false}
            className="text-[11px] sm:text-xs font-black uppercase tracking-[0.06em] text-[#D71920] hover:underline shrink-0"
          >
            VIEW ALL
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {games.map((game) => (
          <Link
            key={game.slug}
            href={`/games/${game.slug}`}
            prefetch={false}
            className="group relative aspect-[16/9] w-full rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200"
            aria-label={`Play ${game.title}`}
          >
            <GameArtwork slug={game.slug} />
            {/* Hover play cue */}
            <div className="pointer-events-none absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 transition-colors flex items-center justify-center">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#D71920] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-white opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100 transition-all shadow-lg">
                <Play className="w-3 h-3 fill-white" /> Play
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
