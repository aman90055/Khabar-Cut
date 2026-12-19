'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Flame, Film, Bookmark, Compass } from 'lucide-react';

const BOTTOM_NAV = [
  { label: 'होम', href: '/', icon: Home },
  { label: 'ट्रेंडिंग', href: '/trending', icon: Flame },
  { label: 'रील्स', href: '/reels', icon: Film },
  { label: 'वेब स्टोरीज़', href: '/web-stories', icon: Bookmark },
  { label: 'एक्सप्लोर', href: '/states', icon: Compass },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#101A2C]/95 backdrop-blur-md border-t border-[#E2E6ED] dark:border-[#1F2D45] px-2 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(16,26,44,0.08)] no-print">
      <div className="flex items-center justify-around h-16">
        {BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href !== '/' && pathname?.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 w-full h-full transition-colors relative ${
                isActive
                  ? 'text-[#D71920] font-bold'
                  : 'text-[#727B89] dark:text-slate-400 hover:text-[#101A2C] dark:hover:text-white'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-[#D71920]" />
              )}
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.75]'}`} />
              <span className="text-[10px] leading-tight tracking-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
