import Link from 'next/link';
import type { Metadata } from 'next';
import { CheckCircle2, Users, ArrowUpRight, ChevronRight, FileText } from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'संपादकीय टीम व पत्रकार',
  description: 'खबर कट न्यूज़ के सत्यापित संपादकों, संवाददाताओं और लेखकों से मिलें।',
  alternates: { canonical: `${siteConfig.url}/authors` },
  openGraph: {
    title: 'संपादकीय टीम व पत्रकार | Khabar Cut',
    description: 'सत्यापित रिपोर्ट्स, विश्लेषण और ग्राउंड रिपोर्टिंग करने वाली हमारी टीम।',
    url: `${siteConfig.url}/authors`,
    type: 'website',
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — संपादकीय टीम व पत्रकार' }],
  },
};

interface AuthorDirectoryRow {
  id: string;
  user_id?: string | null;
  display_name: string;
  slug: string;
  bio?: string | null;
  avatar_url?: string | null;
  is_verified?: boolean | null;
  social_links?: Record<string, unknown> | null;
}

export default async function AuthorsDirectoryPage() {
  const supabase = getPublicClient();
  const { data: authors } = await supabase
    .from('authors')
    .select('id, user_id, display_name, slug, bio, avatar_url, is_verified, social_links')
    .is('deleted_at', null)
    .order('is_verified', { ascending: false })
    .order('created_at', { ascending: true });

  const list = (authors || []) as AuthorDirectoryRow[];

  // Real published article counts per author user_id (zero fabricated counts)
  const authorCounts = new Map<string, number>();
  const userIds = list.map((a) => a.user_id || a.id).filter(Boolean);
  if (userIds.length > 0) {
    const { data: arts } = await supabase
      .from('articles')
      .select('author_id')
      .in('author_id', userIds)
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null);
    for (const row of (arts || []) as Array<{ author_id?: string | null }>) {
      if (!row.author_id) continue;
      authorCounts.set(row.author_id, (authorCounts.get(row.author_id) || 0) + 1);
    }
  }

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'संपादकीय टीम', item: `${siteConfig.url}/authors` },
    ],
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'खबर कट संपादकीय टीम व पत्रकार',
    url: `${siteConfig.url}/authors`,
    inLanguage: 'hi-IN',
  };

  return (
    <main className="mx-auto max-w-[1280px] px-4 sm:px-6 xl:px-10 py-8 space-y-8 bg-[#F7F8FA] dark:bg-transparent">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89]">
        <Link href="/" className="hover:text-[#D71920]">
          होम
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#101A2C] dark:text-white">संपादकीय टीम</span>
      </nav>

      <header className="border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.14em] text-[#D71920]">
            <Users className="w-3.5 h-3.5" /> Editorial Masthead
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white mt-1.5 tracking-tight">
            खबर कट के पत्रकार और लेखक
          </h1>
          <p className="text-sm text-[#727B89] dark:text-slate-400 mt-1">
            सत्यापित रिपोर्टिंग, तथ्य-जांच और ग्राउंड कवरेज करने वाली हमारी संपादकीय टीम।
          </p>
        </div>

        <Link
          href="/editorial-policy"
          className="text-xs font-bold text-[#101A2C] dark:text-[#DEC285] hover:text-[#D71920] underline-offset-4 hover:underline shrink-0"
        >
          संपादकीय नीति पढ़ें →
        </Link>
      </header>

      {list.length === 0 ? (
        <EmptyStatePanel
          icon={Users}
          title="अभी कोई लेखक प्रोफ़ाइल उपलब्ध नहीं है"
          description="संपादकीय टीम की सत्यापित प्रोफ़ाइल जल्द यहाँ दिखाई देंगी।"
          primaryAction={{ label: 'होम पेज देखें', href: '/' }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {list.map((author) => {
            const count = authorCounts.get(author.user_id || author.id) || 0;
            const visObj =
              author.social_links?.visibility && typeof author.social_links.visibility === 'object'
                ? (author.social_links.visibility as Record<string, unknown>)
                : {};
            const showBio = visObj.showBio !== false;
            const showStats = visObj.showStats !== false;
            const showDesignation = visObj.showDesignation !== false;
            const designation =
              author.social_links && typeof author.social_links.designation === 'string'
                ? author.social_links.designation
                : 'खबर कट पत्रकार';
            return (
              <Link
                key={author.id}
                href={`/authors/${encodeURIComponent(author.slug)}`}
                prefetch={false}
                className="group rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-6 hover:border-[#D71920] transition-all shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-[#D71920] text-[#DEC285] flex items-center justify-center font-black text-lg overflow-hidden shrink-0 border-2 border-[#C8A45D]/40">
                    {author.avatar_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={author.avatar_url}
                        alt={author.display_name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      (author.display_name || 'KC').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-base font-extrabold text-[#101A2C] dark:text-white group-hover:text-[#D71920] truncate">
                        {author.display_name}
                      </h2>
                      {author.is_verified && (
                        <CheckCircle2
                          className="w-4 h-4 text-[#D71920] shrink-0"
                          aria-label="Verified Journalist"
                        />
                      )}
                    </div>
                    {showDesignation && (
                      <p className="text-[11px] font-bold text-[#8F6F2C] dark:text-[#DEC285] truncate mt-0.5">
                        {designation}
                      </p>
                    )}
                  </div>
                </div>

                {showBio && (
                  <p className="text-xs text-[#555E6C] dark:text-slate-400 line-clamp-3 leading-relaxed">
                    {author.bio || 'खबर कट न्यूज़ के लिए सत्यापित रिपोर्टिंग व संपादकीय लेखन।'}
                  </p>
                )}

                <div className="pt-3 border-t border-[#E2E6ED] dark:border-[#1F2D45] flex items-center justify-between text-xs">
                  {showStats ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[#727B89] dark:text-slate-400 tabular-nums">
                      <FileText className="w-3.5 h-3.5 text-[#C8A45D]" />
                      {count} प्रकाशित खबरें
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="font-extrabold text-[#D71920] inline-flex items-center gap-1">
                    प्रोफ़ाइल <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
