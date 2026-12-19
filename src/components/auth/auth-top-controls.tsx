'use client';

import * as React from 'react';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { ArrowLeft, Monitor, Moon, Sun } from 'lucide-react';

export function AuthTopControls() {
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const activeMode = mounted ? theme || 'system' : 'system';
  const nextMode = activeMode === 'system' ? 'light' : activeMode === 'light' ? 'dark' : 'system';
  const modeLabel = activeMode === 'system' ? 'ऑटो' : activeMode === 'dark' ? 'डार्क' : 'लाइट';

  return (
    <div className="flex items-center justify-between gap-3 w-full">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#D90429] hover:text-[#D90429] shadow-sm transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>होम पेज</span>
      </Link>

      <button
        type="button"
        onClick={() => setTheme(nextMode)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#0057FF] shadow-sm transition-colors cursor-pointer"
        aria-label={`थीम बदलें (अभी: ${modeLabel})`}
        title="थीम बदलें (ऑटो / लाइट / डार्क)"
      >
        {mounted ? (
          activeMode === 'system' ? (
            <Monitor className="w-3.5 h-3.5 text-[#0057FF] dark:text-sky-400" />
          ) : activeMode === 'dark' ? (
            <Moon className="w-3.5 h-3.5 text-amber-300" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-amber-500" />
          )
        ) : (
          <Monitor className="w-3.5 h-3.5 opacity-0" />
        )}
        <span>{mounted ? modeLabel : 'ऑटो'}</span>
      </button>
    </div>
  );
}
