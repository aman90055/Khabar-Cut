import * as React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  CheckCircle2,
  Twitter,
  Facebook,
  Instagram,
  ChevronRight,
  ShieldCheck,
  Linkedin,
  Youtube,
} from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';
import { getCategoryLabel } from '@/lib/category-labels';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { QuickShareButton } from '@/components/public/article-actions-mini';
import { AuthorFollowButton } from '@/components/authors/author-follow-button';
import {
  AuthorContentTabs,
  type AuthorPostItem,
  type AuthorReelItem,
  type AuthorStoryItem,
} from '@/components/authors/author-content-tabs';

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
    if (typeof val !== 'string') continue;
    const trimmed = val.trim();
    if (!/^https?:\/\//i.test(trimmed)) continue;
    // Reject obvious placeholder/test strings containing commas or whitespace
    if (/[\s,]/.test(trimmed)) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.pathname === '/' || parsed.pathname.length < 3) continue;
      return trimmed;
    } catch {
      continue;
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
    .select('id, user_id, display_name, slug, bio, avatar_url')
    .eq('slug', slug)
    .is('deleted_at', null)
    .maybeSingle();

  if (!data) return { title: 'पत्रकार नहीं मिले', robots: { index: false, follow: false } };
  const author = data as AuthorProfileRow;
  const authorUserId = author.user_id || author.id;
  const { count: pubCount } = await supabase
    .from('articles')
    .select('id', { count: 'exact', head: true })
    .eq('author_id', authorUserId)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .is('deleted_at', null);
  const canonical = `${siteConfig.url}/authors/${encodeURIComponent(author.slug)}`;
  return {
    title: `${author.display_name} — पत्रकार`,
    description: author.bio || `${author.display_name} द्वारा खबर कट पर लिखी गई सत्यापित खबरें और विशेष रिपोर्ट।`,
    alternates: { canonical },
    ...((pubCount ?? 0) === 0 ? { robots: { index: false, follow: true } } : {}),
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

  const [recentRes, statsRes, reelsRes, storiesRes, followRes] = await Promise.all([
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
      .limit(24),
    supabase
      .from('articles')
      .select('view_count')
      .eq('author_id', authorUserId)
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null),
    supabase
      .from('videos')
      .select('id, title, slug, thumbnail_url, view_count, likes_count, created_at')
      .in('author_id', Array.from(new Set([author.id, authorUserId])))
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(24),
    supabase
      .from('web_stories')
      .select('id, title, slug, cover_image, published_at')
      .in('author_id', Array.from(new Set([author.id, authorUserId])))
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(24),
    supabase
      .from('settings')
      .select('value')
      .eq('group', 'author_followers')
      .eq('key', author.id)
      .maybeSingle(),
  ]);

  const articles = (recentRes.data || []) as AuthorArticleRow[];
  const totalArticles = recentRes.count ?? articles.length;
  const articleViews = ((statsRes.data || []) as Array<{ view_count?: number | null }>).reduce(
    (sum, r) => sum + Number(r.view_count ?? 0),
    0
  );

  const reels: AuthorReelItem[] = (
    (reelsRes.data || []) as Array<{
      id: string;
      title: string;
      slug: string;
      thumbnail_url?: string | null;
      view_count?: number | null;
      likes_count?: number | null;
      created_at: string;
    }>
  ).map((r) => ({
    id: r.id,
    title: r.title,
    slug: r.slug,
    thumbnailUrl: r.thumbnail_url ?? null,
    viewCount: Number(r.view_count ?? 0),
    likesCount: Number(r.likes_count ?? 0),
    createdAt: r.created_at,
  }));
  const reelViews = reels.reduce((sum, r) => sum + r.viewCount, 0);
  const totalViews = articleViews + reelViews;

  const stories: AuthorStoryItem[] = (
    (storiesRes.data || []) as Array<{
      id: string;
      title: string;
      slug: string;
      cover_image?: string | null;
      published_at?: string | null;
    }>
  ).map((s) => ({
    id: s.id,
    title: s.title,
    slug: s.slug,
    coverImage: s.cover_image ?? null,
    publishedAt: s.published_at ?? null,
  }));

  const followerArr = (followRes.data?.value as { followers?: unknown } | null)?.followers;
  const followerCount = Array.isArray(followerArr) ? followerArr.length : 0;

  const postItems: AuthorPostItem[] = articles.map((art) => {
    const cat = Array.isArray(art.category) ? art.category[0] : art.category;
    const img = Array.isArray(art.featured_image) ? art.featured_image[0] : art.featured_image;
    const catSlug = cat?.slug || 'national';
    return {
      id: art.id,
      title: art.title,
      slug: art.slug,
      catSlug,
      catLabel: getCategoryLabel(catSlug, cat?.name),
      imageUrl: img?.public_url || null,
      imageAlt: img?.alt_text || art.title,
      publishedAt: art.published_at ?? null,
      readingTime: art.reading_time ?? null,
      views: Number(art.view_count ?? 0),
    };
  });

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

        {/* Journalist Profile Card (Clean White + Red Liquid UI) */}
        <section className="rounded-3xl border border-slate-200 border-t-[3px] border-t-[#D71920] bg-white p-6 sm:p-8 shadow-sm flex flex-col md:flex-row items-center md:items-start gap-6 text-center md:text-left">
          <div className="h-28 w-28 rounded-full overflow-hidden shrink-0 border-2 border-[#D71920]/30 bg-red-50 text-[#D71920] shadow-xs">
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
              <h1 className="text-2xl sm:text-3xl font-black text-[#171A21] tracking-tight inline-flex items-center gap-1.5">
                {author.display_name}
                {author.is_verified && (
                  <CheckCircle2 className="h-5 w-5 text-blue-600 shrink-0" aria-label="Verified" />
                )}
              </h1>
              {showDesignation && (
                <span className="px-2.5 py-0.5 rounded-full border border-red-200 bg-red-50 text-[#D71920] text-[10.5px] font-extrabold uppercase tracking-wider">
                  {designation}
                </span>
              )}
            </div>

            {showBio && (
              <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                {author.bio || 'खबर कट न्यूज़ रूम के लिए तथ्यपरक रिपोर्टिंग एवं संपादकीय लेखन।'}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1">
              <AuthorFollowButton
                authorId={author.id}
                authorName={author.display_name}
                initialCount={followerCount}
              />
              {author.is_verified && (
                <Link
                  href="/editorial-policy"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  सत्यापित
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
                    className="p-2 bg-white hover:border-[#D71920] hover:text-[#D71920] text-slate-600 rounded-full transition-colors border border-slate-200"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </a>
                );
              })}
            </div>
          </div>

          {/* Real Aggregate Stats */}
          {showStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-3 border border-slate-200 p-4 rounded-2xl bg-slate-50/70 shrink-0 min-w-[220px]">
              <div className="text-center">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  Posts
                </span>
                <p className="text-xl font-black text-[#171A21] mt-0.5 tabular-nums">
                  {totalArticles}
                </p>
              </div>
              <div className="text-center border-l border-slate-200">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  Reels
                </span>
                <p className="text-xl font-black text-[#171A21] mt-0.5 tabular-nums">
                  {reels.length}
                </p>
              </div>
              <div className="text-center pt-2 border-t border-slate-200">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  Followers
                </span>
                <p className="text-xl font-black text-[#D71920] mt-0.5 tabular-nums">
                  {followerCount.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="text-center pt-2 border-t border-l border-slate-200">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  Real Views
                </span>
                <p className="text-xl font-black text-[#D71920] mt-0.5 tabular-nums">
                  {totalViews.toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* All / Posts / Reels / Story Tabs */}
        <AuthorContentTabs
          authorName={author.display_name}
          posts={postItems}
          reels={reels}
          stories={stories}
        />
      </div>
    </main>
  );
}
