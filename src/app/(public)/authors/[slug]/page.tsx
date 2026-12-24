import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  CheckCircle2,
  FileText,
  Twitter,
  Facebook,
  Instagram,
  Clock,
  ChevronRight,
  ShieldCheck,
  Eye,
  Linkedin,
  Youtube,
} from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';
import { formatIstDate } from '@/lib/date';
import { getCategoryLabel } from '@/lib/category-labels';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';

export const revalidate = 60;

interface PageParams {
  params: Promise<{ slug: string }>;
}

interface AuthorProfileRow {
  id: string;
  user_id?: string | null;
  display_name: string;
  slug: string;
  bio?: string | null;
  avatar_url?: string | null;
  is_verified?: boolean | null;
  social_links?: Record<string, unknown> | null;
}

interface AuthorArticleRow {
  id: string;
  title: string;
  slug: string;
  published_at?: string | null;
  view_count?: number | null;
  reading_time?: number | null;
  category?: { name?: string | null; slug?: string | null } | Array<{ name?: string | null; slug?: string | null }> | null;
  featured_image?: { public_url?: string | null; alt_text?: string | null } | Array<{ public_url?: string | null; alt_text?: string | null }> | null;
}

function getSafeSocialUrl(links: Record<string, unknown> | null | undefined, keys: string[]): string | null {
  if (!links) return null;
  for (const key of keys) {
    const val = links[key];
    if (typeof val === 'string' && /^https?:\/\//i.test(val.trim())) {
      return val.trim();
    }
  }
  return null;
}

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}
  const supabase = getPublicClient();
  const { data } = await supabase
    .from('authors')
    .select('display_name, slug, bio, avatar_url')
    .eq('slug', slug)
    .is('deleted_at', null)
    .maybeSingle();

  if (!data) return { title: 'पत्रकार नहीं मिले' };
  const author = data as AuthorProfileRow;
  const canonical = `${siteConfig.url}/authors/${encodeURIComponent(author.slug)}`;
  return {
    title: `${author.display_name} — पत्रकार`,
    description: author.bio || `${author.display_name} द्वारा खबर कट पर लिखी गई सत्यापित खबरें और विशेष रिपोर्ट।`,
    alternates: { canonical },
    openGraph: {
      title: `${author.display_name} | Khabar Cut`,
      description: author.bio || `${author.display_name} की प्रकाशित रिपोर्ट्स देखें।`,
      url: canonical,
      type: 'profile',
      images: author.avatar_url ? [{ url: author.avatar_url, alt: author.display_name }] : undefined,
    },
  };
}

export default async function PublicAuthorProfilePage({ params }: PageParams) {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}
  const supabase = getPublicClient();

  const { data: rawAuthor } = await supabase
    .from('authors')
    .select('id, user_id, display_name, slug, bio, avatar_url, is_verified, social_links')
    .eq('slug', slug)
    .is('deleted_at', null)
    .maybeSingle();

  if (!rawAuthor) {
    notFound();
  }

  const author = rawAuthor as AuthorProfileRow;
  const authorUserId = author.user_id || author.id;

  const [recentRes, statsRes] = await Promise.all([
    supabase
      .from('articles')
      .select(
        `
        id, title, slug, published_at, view_count, reading_time,
        category:categories!category_id(name, slug),
        featured_image:media!featured_image_id(public_url:url, alt_text)
        `,
        { count: 'exact' }
      )
      .eq('author_id', authorUserId)
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .order('published_at', { ascending: false })
      .limit(18),
    supabase
      .from('articles')
      .select('view_count')
      .eq('author_id', authorUserId)
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null),
  ]);

  const articles = (recentRes.data || []) as AuthorArticleRow[];
  const totalArticles = recentRes.count ?? articles.length;
  const totalViews = ((statsRes.data || []) as Array<{ view_count?: number | null }>).reduce(
    (sum, r) => sum + Number(r.view_count ?? 0),
    0
  );

  const visObj =
    author.social_links?.visibility && typeof author.social_links.visibility === 'object'
      ? (author.social_links.visibility as Record<string, unknown>)
      : {};
  const showBio = visObj.showBio !== false;
  const showSocials = visObj.showSocials !== false;
  const showStats = visObj.showStats !== false;
  const showDesignation = visObj.showDesignation !== false;

  const designation =
    author.social_links && typeof author.social_links.designation === 'string'
      ? author.social_links.designation
      : 'सत्यापित पत्रकार';

  const socials = showSocials
    ? [
        { label: 'X / Twitter', url: getSafeSocialUrl(author.social_links, ['twitter', 'x', 'twitter_url']), icon: Twitter },
        { label: 'Facebook', url: getSafeSocialUrl(author.social_links, ['facebook', 'facebook_url']), icon: Facebook },
        { label: 'Instagram', url: getSafeSocialUrl(author.social_links, ['instagram', 'instagram_url']), icon: Instagram },
        { label: 'LinkedIn', url: getSafeSocialUrl(author.social_links, ['linkedin', 'linkedin_url']), icon: Linkedin },
        { label: 'YouTube', url: getSafeSocialUrl(author.social_links, ['youtube', 'youtube_url']), icon: Youtube },
      ].filter((s): s is { label: string; url: string; icon: typeof Twitter } => Boolean(s.url))
    : [];

  const canonical = `${siteConfig.url}/authors/${encodeURIComponent(author.slug)}`;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'संपादकीय टीम', item: `${siteConfig.url}/authors` },
      { '@type': 'ListItem', position: 3, name: author.display_name, item: canonical },
    ],
  };

  const profileJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: canonical,
    mainEntity: {
      '@type': 'Person',
      name: author.display_name,
      jobTitle: showDesignation ? designation : undefined,
      description: showBio ? (author.bio || undefined) : undefined,
      image: author.avatar_url || undefined,
      url: canonical,
      worksFor: {
        '@type': 'NewsMediaOrganization',
        name: siteConfig.name,
        url: siteConfig.url,
      },
      sameAs: socials.map((s) => s.url),
    },
  };

  return (
    <main className="min-h-screen bg-[#F7F8FA] dark:bg-transparent pt-6 pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(profileJsonLd) }}
      />

      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 xl:px-10 space-y-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#727B89]">
          <Link href="/" className="hover:text-[#D71920]">
            होम
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/authors" className="hover:text-[#D71920]">
            संपादकीय टीम
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#101A2C] dark:text-white font-bold">{author.display_name}</span>
        </nav>

        {/* Journalist Profile Card */}
        <section className="rounded-3xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center md:items-start gap-6 text-center md:text-left">
          <div className="h-28 w-28 rounded-full overflow-hidden shrink-0 border-2 border-[#C8A45D] bg-[#D71920] text-[#DEC285] shadow">
            {author.avatar_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={author.avatar_url}
                alt={author.display_name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center font-black text-2xl uppercase">
                {author.display_name.slice(0, 2)}
              </div>
            )}
          </div>

          <div className="space-y-3 flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <h1 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white tracking-tight inline-flex items-center gap-1.5">
                {author.display_name}
                {author.is_verified && (
                  <CheckCircle2 className="h-5 w-5 text-[#D71920] shrink-0" aria-label="Verified" />
                )}
              </h1>
              {showDesignation && (
                <span className="px-2.5 py-0.5 rounded-full border border-[#C8A45D]/50 bg-[#C8A45D]/10 text-[#8F6F2C] dark:text-[#DEC285] text-[10.5px] font-extrabold uppercase tracking-wider">
                  {designation}
                </span>
              )}
            </div>

            {showBio && (
              <p className="text-sm text-[#555E6C] dark:text-slate-300 leading-relaxed max-w-2xl">
                {author.bio || 'खबर कट न्यूज़ रूम के लिए तथ्यपरक रिपोर्टिंग एवं संपादकीय लेखन।'}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
              {author.is_verified && (
                <Link
                  href="/editorial-policy"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  सत्यापित संपादकीय प्रोफ़ाइल
                </Link>
              )}
              <QuickShareButton
                title={`${author.display_name} — Khabar Cut`}
                href={canonical}
                size="sm"
                showLabel
              />
              {socials.map((s) => {
                const Icon = s.icon;
                return (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="p-2 bg-[#F7F8FA] dark:bg-[#0B1220] hover:border-[#D71920] hover:text-[#D71920] text-[#727B89] rounded-lg transition-colors border border-[#E2E6ED] dark:border-[#1F2D45]"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Honest Aggregate Stats (respects showStats privacy toggle) */}
          {showStats && (
            <div className="grid grid-cols-2 gap-4 border border-[#E2E6ED] dark:border-[#1F2D45] p-4 rounded-2xl bg-[#F7F8FA] dark:bg-[#0B1220] shrink-0 min-w-[210px]">
              <div className="text-center">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#727B89] block">
                  कुल रिपोर्ट्स
                </span>
                <p className="text-2xl font-black text-[#101A2C] dark:text-white mt-1 tabular-nums">
                  {totalArticles}
                </p>
              </div>
              <div className="text-center border-l border-[#E2E6ED] dark:border-[#1F2D45]">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#727B89] block">
                  असली व्यूज़
                </span>
                <p className="text-2xl font-black text-[#D71920] mt-1 tabular-nums">
                  {totalViews.toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Published Articles Feed */}
        <section className="space-y-5">
          <h2 className="text-lg font-extrabold text-[#101A2C] dark:text-white flex items-center gap-2 border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-2.5">
            <FileText className="h-5 w-5 text-[#D71920]" />
            {author.display_name} की प्रकाशित खबरें ({totalArticles})
          </h2>

          {articles.length === 0 ? (
            <EmptyStatePanel
              icon={FileText}
              title="अभी कोई प्रकाशित रिपोर्ट नहीं है"
              description="इस पत्रकार द्वारा नई खबरें प्रकाशित होते ही वे यहाँ स्वतः दिखाई देंगी।"
              primaryAction={{ label: 'ताज़ा खबरें पढ़ें', href: '/trending' }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {articles.map((art) => {
                const cat = Array.isArray(art.category) ? art.category[0] : art.category;
                const img = Array.isArray(art.featured_image) ? art.featured_image[0] : art.featured_image;
                const catSlug = cat?.slug || 'national';
                const catLabel = getCategoryLabel(catSlug, cat?.name);
                const href = `/${catSlug}/${art.slug}`;
                const views = Number(art.view_count ?? 0);
                return (
                  <article
                    key={art.id}
                    className="border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] overflow-hidden flex flex-col hover:border-[#D71920] hover:shadow-md transition-all group rounded-2xl"
                  >
                    {img?.public_url && (
                      <Link href={href} prefetch={false} className="block">
                        <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-900 border-b border-[#E2E6ED] dark:border-[#1F2D45]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.public_url}
                            alt={img.alt_text || art.title}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      </Link>
                    )}

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <span className="text-[10.5px] text-[#D71920] font-extrabold uppercase tracking-wider block">
                          {catLabel}
                        </span>
                        <Link href={href} prefetch={false}>
                          <h3 className="text-[15px] font-extrabold text-[#101A2C] dark:text-white leading-snug line-clamp-2 group-hover:text-[#D71920] transition-colors">
                            {art.title}
                          </h3>
                        </Link>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E6ED] dark:border-[#1F2D45] text-[11px] text-[#727B89]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <Clock className="h-3 w-3" />
                            {formatIstDate(art.published_at, true)}
                          </span>
                          {views > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
                              <Eye className="h-3 w-3" />
                              {views}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <BookmarkButton
                            article={{
                              id: art.id,
                              title: art.title,
                              slug: art.slug,
                              categorySlug: catSlug,
                              categoryName: catLabel,
                              imageUrl: img?.public_url || null,
                              publishedAt: art.published_at ?? null,
                              readingTime: art.reading_time ?? null,
                            }}
                          />
                          <QuickShareButton title={art.title} href={href} />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
