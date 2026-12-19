import type { Metadata } from 'next';
import Link from 'next/link';
import { Radio, Calendar, ArrowRight, ChevronRight } from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { formatIstDate } from '@/lib/date';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';

export const revalidate = 30;

export const metadata: Metadata = {
  title: 'लाइव ब्लॉग्स',
  description:
    'प्रमुख राष्ट्रीय घटनाओं, चुनाव, खेल और बड़ी खबरों की मिनट-दर-मिनट लाइव कवरेज।',
  alternates: { canonical: `${siteConfig.url}/live-blogs` },
  openGraph: {
    title: 'लाइव ब्लॉग्स | Khabar Cut',
    description: 'मिनट-दर-मिनट सत्यापित लाइव न्यूज़ कवरेज।',
    url: `${siteConfig.url}/live-blogs`,
    type: 'website',
  },
};

interface RawLiveBlogRow {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  status?: string | null;
  started_at?: string | null;
  created_at?: string | null;
  author?: { display_name?: string | null } | Array<{ display_name?: string | null }> | null;
}

export default async function LiveBlogsPublicPage() {
  const supabase = getPublicClient();

  const { data: rawBlogs } = await supabase
    .from('live_blogs')
    .select(
      `
      id, title, slug, description, status, started_at, created_at,
      author:authors!author_id (display_name)
      `
    )
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const blogs = ((rawBlogs || []) as RawLiveBlogRow[]).map((b) => {
    const authorData = Array.isArray(b.author) ? b.author[0] : b.author;
    return {
      id: b.id,
      title: b.title,
      slug: b.slug,
      description: b.description ?? null,
      status: b.status || 'ARCHIVED',
      createdAt: b.created_at || b.started_at || null,
      authorName: authorData?.display_name || 'खबर कट टीम',
    };
  });

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'लाइव ब्लॉग्स', item: `${siteConfig.url}/live-blogs` },
    ],
  };

  return (
    <main className="mx-auto max-w-[1140px] px-4 py-8 sm:px-6 lg:px-8 space-y-8 min-h-[70vh]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89]">
        <Link href="/" className="hover:text-[#D71920]">होम</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#101A2C] dark:text-white">लाइव ब्लॉग्स</span>
      </nav>

      <header className="border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-5">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase text-[#D71920] tracking-[0.14em]">
          <Radio className="h-3.5 w-3.5" /> Real-time Coverage
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#101A2C] dark:text-white mt-1.5">
          Khabar Cut लाइव ब्लॉग्स
        </h1>
        <p className="text-sm text-[#727B89] mt-1 max-w-xl">
          प्रमुख राष्ट्रीय घटनाओं, चुनाव और बड़ी खबरों पर मिनट-दर-मिनट सत्यापित अपडेट्स।
        </p>
      </header>

      {blogs.length === 0 ? (
        <EmptyStatePanel
          icon={Radio}
          kicker="No Active Coverage"
          title="इस समय कोई लाइव ब्लॉग सक्रिय नहीं है"
          description="बड़ी घटनाओं और चुनाव/मैच कवरेज के दौरान हमारे संपादक लाइव ब्लॉग यहाँ शुरू करेंगे। तब तक ताज़ा ट्रेंडिंग खबरें पढ़ें।"
          primaryAction={{ label: 'ट्रेंडिंग खबरें देखें', href: '/trending' }}
          secondaryAction={{ label: 'लाइव टीवी डेस्क', href: '/live' }}
        />
      ) : (
        <div className="space-y-5">
          {blogs.map((blog) => (
            <article
              key={blog.id}
              className="rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-6 sm:p-7 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5 hover:border-[#D71920] transition-colors"
            >
              <div className="space-y-2.5 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {blog.status === 'ACTIVE' ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D71920] text-white font-black text-[10px] uppercase tracking-wider">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      Live Coverage
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F7F8FA] dark:bg-white/10 text-[#727B89] font-bold text-[10px] uppercase tracking-wider">
                      Archived
                    </span>
                  )}
                  <span className="text-xs text-[#727B89] font-semibold inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatIstDate(blog.createdAt, true)}
                  </span>
                </div>

                <h2 className="text-xl font-extrabold text-[#101A2C] dark:text-white leading-snug">
                  {blog.title}
                </h2>

                {blog.description && (
                  <p className="text-sm text-[#555E6C] dark:text-slate-400 line-clamp-2">
                    {blog.description}
                  </p>
                )}

                <p className="text-xs text-[#727B89]">
                  एंकर: <strong className="text-[#101A2C] dark:text-slate-200">{blog.authorName}</strong>
                </p>
              </div>

              <Link
                href={`/live-blogs/${blog.id}`}
                prefetch={false}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold shrink-0 transition-colors"
              >
                लाइव फ़ीड देखें <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
