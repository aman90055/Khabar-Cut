'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export function AuthTopControls() {
  return (
    <div className="flex items-center justify-between gap-3 w-full">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-[#D71920] hover:text-[#D71920] shadow-sm transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>होम पेज</span>
      </Link>
    </div>
  );
}
