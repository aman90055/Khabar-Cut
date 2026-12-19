import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight } from 'lucide-react';

interface EmptyStatePanelProps {
  icon: LucideIcon;
  kicker?: string;
  title: string;
  description: string;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
}

export function EmptyStatePanel({
  icon: Icon,
  kicker,
  title,
  description,
  primaryAction,
  secondaryAction,
}: EmptyStatePanelProps) {
  return (
    <div className="rounded-2xl bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] px-6 py-14 text-center space-y-4">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E2E6ED] dark:border-[#1F2D45] flex items-center justify-center text-[#D71920]">
        <Icon className="w-7 h-7" />
      </div>
      <div className="space-y-1.5 max-w-md mx-auto">
        {kicker && (
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#C8A45D]">
            {kicker}
          </p>
        )}
        <h2 className="text-lg sm:text-xl font-extrabold text-[#101A2C] dark:text-white">
          {title}
        </h2>
        <p className="text-xs sm:text-sm text-[#727B89] dark:text-slate-400 leading-relaxed">
          {description}
        </p>
      </div>
      {(primaryAction || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          {primaryAction && (
            <Link
              href={primaryAction.href}
              prefetch={false}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D71920] hover:bg-red-700 text-white text-xs font-bold transition-colors"
            >
              {primaryAction.label} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
          {secondaryAction && (
            <Link
              href={secondaryAction.href}
              prefetch={false}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] text-xs font-bold transition-colors"
            >
              {secondaryAction.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
