import * as React from 'react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/utils/cn';

export type AdminKpiTone = 'navy' | 'red' | 'gold' | 'emerald' | 'slate';

export interface AdminKpiItem {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: AdminKpiTone;
  href?: string;
}

const TONE_MAP: Record<AdminKpiTone, string> = {
  navy: 'bg-[#D71920]/8 text-[#101A2C] dark:bg-white/10 dark:text-slate-100',
  red: 'bg-[#D71920]/10 text-[#D71920] dark:bg-[#D71920]/20 dark:text-rose-300',
  gold: 'bg-[#C8A45D]/15 text-[#8F6F2C] dark:bg-[#C8A45D]/20 dark:text-[#DEC285]',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
};

export function AdminKpiGrid({
  items,
  columns = 4,
  className,
}: {
  items: AdminKpiItem[];
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  const gridCols =
    columns === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : columns === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-2 lg:grid-cols-4';

  return (
    <div className={cn('grid gap-3 sm:gap-4', gridCols, className)}>
      {items.map((item) => {
        const Icon = item.icon;
        const tone = item.tone || 'navy';
        const inner = (
          <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-4 shadow-xs hover:border-[#C8A45D]/60 transition-colors h-full flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 truncate">
                {item.label}
              </p>
              <p className="text-2xl font-black text-[#101A2C] dark:text-white tabular-nums leading-tight">
                {typeof item.value === 'number' ? item.value.toLocaleString('en-IN') : item.value}
              </p>
              {item.hint && (
                <p className="text-[11px] font-medium text-slate-400 dark:text-slate-400 truncate">
                  {item.hint}
                </p>
              )}
            </div>
            {Icon && (
              <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', TONE_MAP[tone])}>
                <Icon className="w-4 h-4" />
              </div>
            )}
          </div>
        );

        return item.href ? (
          <Link key={item.label} href={item.href} prefetch={false} className="block">
            {inner}
          </Link>
        ) : (
          <div key={item.label}>{inner}</div>
        );
      })}
    </div>
  );
}
