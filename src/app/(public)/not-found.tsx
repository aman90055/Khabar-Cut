import * as React from 'react';
import Link from 'next/link';
import { Home, Film, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-6 py-16 space-y-8">
      <div className="space-y-3">
        <p className="text-8xl font-black text-[#D90429] tracking-tight">404</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-zinc-50">
          पेज उपलब्ध नहीं है (Page Not Found)
        </h1>
        <p className="text-sm sm:text-base text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
          यह समाचार लिंक बदल दिया गया है या अभी उपलब्ध नहीं है। आप मुख्य पृष्ठ या ताज़ा न्यूज़ रील्स देख सकते हैं।
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link href="/">
          <Button className="font-bold gap-2 bg-[#D90429] hover:bg-red-700 text-white">
            <Home className="h-4 w-4" />
            होम पेज पर जाएं
          </Button>
        </Link>
        <Link href="/reels">
          <Button variant="outline" className="font-bold gap-2 border-[#D90429]/40 text-[#D90429]">
            <Film className="h-4 w-4" />
            न्यूज़ रील्स देखें
          </Button>
        </Link>
        <Link href="/search">
          <Button variant="outline" className="font-bold gap-2">
            <Search className="h-4 w-4" />
            खबरें खोजें
          </Button>
        </Link>
      </div>
    </div>
  );
}
