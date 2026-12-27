'use client';

import * as React from 'react';

export interface FloatingReactionParticle {
  id: string;
  emoji: string;
  rightPct: number;
  swayA: number;
  swayB: number;
  sizePx: number;
}

interface LiveFloatingReactionsProps {
  particles: FloatingReactionParticle[];
}

export function LiveFloatingReactions({ particles }: LiveFloatingReactionsProps) {
  if (particles.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-2 sm:right-5 w-28 sm:w-36 overflow-hidden z-20"
    >
      {particles.map((p) => {
        const style = {
          right: `${p.rightPct}%`,
          fontSize: `${p.sizePx}px`,
          ['--kc-sway-a' as string]: `${p.swayA}px`,
          ['--kc-sway-b' as string]: `${p.swayB}px`,
        } as React.CSSProperties;

        return (
          <span
            key={p.id}
            style={style}
            className="absolute bottom-4 select-none leading-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)] animate-kc-float-reaction"
          >
            {p.emoji}
          </span>
        );
      })}
    </div>
  );
}
