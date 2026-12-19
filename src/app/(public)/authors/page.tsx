import Link from 'next/link';
import type { Metadata } from 'next';
import { CheckCircle2, Users, ArrowUpRight } from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'संपादकीय टीम व पत्रकार (Editorial Team) — Khabar Cut News',
  description: 'खबर कट न्यूज़ के संपादकों, संवाददाताओं और लेखकों से मिलें।',
};

export default async function AuthorsDirectoryPage() {
  const supabase = getPublicClient();
  const { data: authors } = await supabase
    .from('authors')
    .select('id, display_name, slug, bio, avatar_url, is_verified')
    .is('deleted_at', null)
    .order('is_verified', { ascending: false })
    .order('created_at', { ascending: true });

  const list = authors || [];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#D90429]">
          <Users className="w-4 h-4" /> संपादकीय टीम (Editorial Team)
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-white mt-1">
          खबर कट के पत्रकार और लेखक
        </h1>
        <p className="text-sm text-zinc-500 mt-1">
          सत्यापित रिपोर्ट्स, विश्लेषण और ग्राउंड रिपोर्टिंग करने वाली हमारी टीम।
        </p>
      </div>

      {list.length === 0 ? (
        <div className="text-center py-16 border border-dashed rounded-2xl text-zinc-500 text-sm">
          अभी कोई लेखक प्रोफ़ाइल उपलब्ध नहीं है।
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {list.map((author: any) => (
            <Link
              key={author.id}
              href={`/authors/${author.slug}`}
              className="group rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 hover:border-[#D90429]/50 transition-all shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#D90429] to-rose-600 text-white flex items-center justify-center font-black text-lg overflow-hidden shrink-0">
                  {author.avatar_url ? (
                    <img
                      src={author.avatar_url}
                      alt={author.display_name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (author.display_name || 'KC').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-base font-extrabold text-zinc-900 dark:text-white group-hover:text-[#D90429] truncate">
                      {author.display_name}
                    </h2>
                    {author.is_verified && (
                      <CheckCircle2 className="w-4 h-4 text-sky-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 truncate">@{author.slug}</p>
                </div>
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                {author.bio || 'खबर कट न्यूज़ के लिए सत्यापित रिपोर्टिंग व संपादकीय लेखन।'}
              </p>

              <span className="text-xs font-bold text-[#D90429] flex items-center gap-1">
                प्रोफ़ाइल व लेख देखें <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
