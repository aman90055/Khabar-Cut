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
        'rounded-2xl border border-[#101A2C]/10 dark:border-[#1F2D45] bg-[#101A2C] text-white px-5 sm:px-6 py-5 shadow-md relative overflow-hidden',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-full w-64 bg-[radial-gradient(circle_at_90%_20%,rgba(215,25,32,0.28),transparent_65%)]"
      />
      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          {kicker && (
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C8A45D]" />
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#DEC285]">
                {kicker}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              {title}
            </h1>
            {badge !== undefined && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#DEC285] tabular-nums">
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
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
