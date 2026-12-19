'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  trend?: { value: number; label: string; up: boolean };
  href?: string;
  className?: string;
}

export function StatCard({
  title,
  value,
  icon,
  iconBg = 'bg-slate-100 dark:bg-white/[0.06]',
  iconColor = 'text-slate-700 dark:text-slate-200',
  trend,
  href,
  className,
}: StatCardProps) {
  const card = (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className={cn(
        'group relative rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#0D1320] p-5',
        'flex items-center justify-between gap-3 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-white/15 transition-all',
        href && 'cursor-pointer',
        className
      )}
    >
      <div className="flex flex-col gap-1 min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
          {title}
        </p>
        <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums leading-none mt-1">
          {typeof value === 'number' ? value.toLocaleString('en-IN') : value}
        </p>
        {trend && (
          <div
            className={cn(
              'flex items-center gap-1 text-[11px] font-bold mt-1.5',
              trend.up
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            )}
          >
            {trend.up ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" />
            )}
            <span>
              {trend.up ? '+' : ''}
              {trend.value}% {trend.label}
            </span>
          </div>
        )}
      </div>

      <div className={cn('flex-shrink-0 rounded-2xl p-3 ring-1 ring-inset ring-black/5 dark:ring-white/10', iconBg)}>
        <div className={cn('h-5 w-5 flex items-center justify-center', iconColor)}>{icon}</div>
      </div>
    </motion.div>
  );

  if (href) {
    return <Link href={href}>{card}</Link>;
  }

  return card;
}
