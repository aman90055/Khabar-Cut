import * as React from 'react';
import { cn } from '@/utils/cn';

interface AdminPageHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  badge?: string | number;
  actions?: React.ReactNode;
  className?: string;
}

export function AdminPageHeader({
  kicker,
  title,
  description,
  badge,
  actions,
  className,
}: AdminPageHeaderProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200/90 dark:border-[#1F2D45] border-t-2 border-t-[#D71920] bg-white/95 dark:bg-[#0D1526] backdrop-blur-xl text-[#171A21] dark:text-white px-5 sm:px-6 py-5 shadow-sm relative overflow-hidden',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-full w-64 bg-[radial-gradient(circle_at_90%_20%,rgba(215,25,32,0.07),transparent_65%)]"
      />
      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          {kicker && (
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D71920]" />
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#D71920]">
                {kicker}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#171A21] dark:text-white">
              {title}
            </h1>
            {badge !== undefined && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#D71920]/8 border border-[#D71920]/20 text-[11px] font-bold text-[#D71920] tabular-nums">
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
