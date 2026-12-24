import * as React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { sanitizeHtml, safeJsonLd } from '@/utils/sanitize';
import {
  Clock,
  Calendar,
  User,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { getAbsoluteUrl, getArticleUrl } from '@/utils/url';
import { siteConfig } from '@/config/site';
import { ArticleActions } from '@/components/articles/article-actions';
import { ArticleReaderShell } from '@/components/articles/article-reader-shell';
import { LiveArticleViews } from '@/components/articles/live-article-views';
import { ReadingHistoryRecorder } from '@/components/public/reading-history-recorder';
import { HomeNewsletterBanner } from '@/components/home/home-newsletter-banner';
import { WhatsappChannelBanner } from '@/components/public/whatsapp-channel-banner';
import { InArticleAd, SidebarAd, MultiplexAd } from '@/components/ads/google-ad';
import { getArticleBySlug, getPublishedArticles } from '@/lib/db/articles';
import { getPublicClient } from '@/lib/supabase/server';
import { CommentsSection } from '@/components/comments/comments-section';
import { ArticleViewTracker } from '@/components/analytics/article-view-tracker';
import { formatIstDateTime } from '@/lib/date';
import { getCategoryLabel } from '@/lib/category-labels';

// ISR revalidation every 5 minutes for fast CDN delivery
export const revalidate = 300;

const getArticleSeoMetadata = React.cache(async (articleId?: string | null) => {
  if (!articleId) return null;
  try {
    const supabase = getPublicClient();
    const { data } = await supabase
      .from('seo_metadata')
      .select('meta_title, meta_description, focus_keyword')
      .eq('entity_type', 'article')
      .eq('entity_id', articleId)
      .is('deleted_at', null)
      .maybeSingle();
    return data as {
      meta_title?: string | null;
      meta_description?: string | null;
      focus_keyword?: string | null;
    } | null;
  } catch {
    return null;
  }
});

function stripBrandSuffix(rawTitle: string): string {
  return rawTitle.replace(/\s*\|\s*Khabar Cut(?:\s+News)?\s*$/i, '').trim();
}

interface ArticlePageProps {
  params: Promise<{
    category: string;
    slug: string;
  }>;
}

interface EditorBlockData {
  text?: string;
  level?: number;
  style?: string;
  items?: string[];
  caption?: string;
  code?: string;
  file?: { url?: string };
  url?: string;
}

interface EditorBlock {
  id: string;
  type: string;
  data?: EditorBlockData;
}

interface ArticleTagRef {
  name?: string;
  slug?: string;
  tag?: { name?: string; slug?: string };
}

interface RawArticleData {
  id?: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  short_description?: string | null;
  content?: unknown;
  published_at?: string | Date | null;
  publishedAt?: string | Date | null;
  updated_at?: string | Date | null;
  views?: number | null;
  viewCount?: number | null;
  view_count?: number | null;
  share_count?: number | null;
  reading_time?: number | null;
  readingTime?: number | null;
  readTime?: number | string | null;
  category?: { name?: string; slug?: string } | null;
  author?: {
    id?: string;
    full_name?: string | null;
    display_name?: string | null;
    fullName?: string | null;
    avatar_url?: string | null;
  } | null;
  featured_image?: {
    url?: string | null;
    public_url?: string | null;
    alt_text?: string | null;
    caption?: string | null;
  } | null;
  featuredImage?: { url?: string | null; altText?: string | null; photoCredit?: string | null } | null;
  tags?: ArticleTagRef[];
}

export async function generateStaticParams() {
  try {
    const articles = await getPublishedArticles({ limit: 40 });
    return articles
      .filter((a) => Boolean(a.slug) && !a.slug.includes(' '))
      .map((a) => ({
        category: a.category?.slug || 'national',
        slug: a.slug,
      }));
  } catch {
    return [];
  }
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

function headingSlug(text: string, idx: number): string {
  const cleaned = stripTags(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 48);
  return cleaned ? `sec-${idx}-${cleaned}` : `sec-${idx}`;
}

function renderEditorBlock(block: EditorBlock, headingId?: string) {
  const data = block.data || {};
  switch (block.type) {
    case 'header': {
      const safeText = sanitizeHtml(data.text || '');
      if (data.level === 1) {
        return (
          <h2
            key={block.id}
            id={headingId}
            className="text-2xl sm:text-[26px] font-extrabold text-[#101A2C] dark:text-white mt-9 mb-4 tracking-tight scroll-mt-28 border-l-4 border-[#D71920] pl-3.5"
            dangerouslySetInnerHTML={{ __html: safeText }}
          />
        );
      }
      if (data.level === 3) {
        return (
          <h3
            key={block.id}
            id={headingId}
            className="text-lg sm:text-xl font-bold text-[#101A2C] dark:text-white mt-7 mb-3 scroll-mt-28"
            dangerouslySetInnerHTML={{ __html: safeText }}
          />
        );
      }
      return (
        <h2
          key={block.id}
          id={headingId}
          className="text-xl sm:text-2xl font-extrabold text-[#101A2C] dark:text-white mt-8 mb-3.5 tracking-tight scroll-mt-28 border-l-4 border-[#D71920] pl-3.5"
          dangerouslySetInnerHTML={{ __html: safeText }}
        />
      );
    }
    case 'paragraph':
      return (
        <p
          key={block.id}
          className="text-[#171A21] dark:text-slate-200 leading-[1.85] mb-5 text-pretty"
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(data.text || '') }}
        />
      );
    case 'list': {
      const Tag = data.style === 'ordered' ? 'ol' : 'ul';
      const listClass =
        data.style === 'ordered'
          ? 'list-decimal pl-6 space-y-2.5 mb-5 text-[#171A21] dark:text-slate-200'
          : 'list-disc pl-6 space-y-2.5 mb-5 text-[#171A21] dark:text-slate-200';
      return (
        <Tag key={block.id} className={listClass}>
          {data.items?.map((item: string, idx: number) => (
            <li
              key={idx}
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(String(item || '')) }}
              className="leading-[1.8]"
            />
          ))}
        </Tag>
      );
    }
    case 'quote':
      return (
        <blockquote
          key={block.id}
          className="border-l-4 border-[#C8A45D] bg-[#F7F8FA] dark:bg-white/[0.04] px-5 py-4 my-7 italic text-[#101A2C] dark:text-slate-100 rounded-r-xl"
        >
          <p
            className="mb-2 leading-relaxed"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(data.text || '') }}
          />
          {data.caption && (
            <cite className="text-xs font-bold not-italic uppercase tracking-wider text-[#727B89] dark:text-[#C8A45D] block mt-1">
              — {stripTags(data.caption)}
            </cite>
          )}
        </blockquote>
      );
    case 'code':
      return (
        <pre
          key={block.id}
          className="bg-white text-slate-100 p-5 rounded-xl overflow-x-auto text-[13px] font-mono mb-6 border border-[#1F2D45]"
        >
          <code>{data.code}</code>
        </pre>
      );
    case 'image':
      return (
        <figure key={block.id} className="my-7 space-y-2">
          <img
            src={data.file?.url || data.url}
            alt={data.caption || ''}
            className="w-full rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45]"
          />
          {data.caption && (
            <figcaption className="text-xs text-[#727B89] dark:text-slate-400 font-medium border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-2">
              {stripTags(data.caption)}
            </figcaption>
          )}
        </figure>
      );
    case 'delimiter':
      return <hr key={block.id} className="my-8 border-[#E2E6ED] dark:border-[#1F2D45]" />;
    default:
      return null;
  }
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { category: rawCat, slug: rawSlug } = await params;
  let slug = rawSlug;
  let category = rawCat;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}
  try {
    category = decodeURIComponent(rawCat);
  } catch {}

  const article = ((await getArticleBySlug(category, slug)) ||
    (await getArticleBySlug(category, rawSlug))) as RawArticleData | null;

  if (!article) {
    return {
      title: 'लेख नहीं मिला',
    };
  }

  const seoMeta = await getArticleSeoMetadata(article.id);
  const seoTitle = stripBrandSuffix(seoMeta?.meta_title?.trim() || article.title);
  const description =
    seoMeta?.meta_description?.trim() ||
    article.excerpt ||
    article.short_description ||
    `${article.title} — पूरी रिपोर्ट पढ़ें खबर कट पर।`;
  const tagNames = (article.tags || [])
    .map((t) => t.name || t.tag?.name || '')
    .filter(Boolean);
  const keywords = Array.from(
    new Set([seoMeta?.focus_keyword?.trim() || '', ...tagNames].filter(Boolean))
  );
  const img =
    article.featured_image?.url ||
    article.featured_image?.public_url ||
    `${siteConfig.url}/images/og-default.jpg`;
  const canonicalPath = getArticleUrl(article.category?.slug || category, article.slug);
  const canonical = getAbsoluteUrl(canonicalPath);

  return {
    title: seoTitle,
    description,
    keywords: keywords.length > 0 ? keywords : undefined,
    alternates: { canonical },
    openGraph: {
      type: 'article',
      url: canonical,
      title: seoTitle,
      description,
      siteName: siteConfig.name,
      locale: 'hi_IN',
      publishedTime: article.published_at ? new Date(article.published_at).toISOString() : undefined,
      modifiedTime: article.updated_at ? new Date(article.updated_at).toISOString() : undefined,
      images: [{ url: img, width: 1200, height: 630, alt: seoTitle }],
    },
    twitter: {
      card: 'summary_large_image',
      title: seoTitle,
      description,
      images: [img],
    },
  };
}

export default async function ArticleDetailPage({ params }: ArticlePageProps) {
  const { category: rawCategorySlug, slug: rawSlug } = await params;
  let categorySlug = rawCategorySlug;
  let slug = rawSlug;
  try {
    categorySlug = decodeURIComponent(rawCategorySlug);
  } catch {}
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}

  const sbArticle =
    (await getArticleBySlug(categorySlug, slug)) ||
    (await getArticleBySlug(categorySlug, rawSlug));

  const rawData: RawArticleData | null = (sbArticle as unknown as RawArticleData | null) ?? null;

  if (!rawData) {
    notFound();
  }

  const data = {
    ...rawData,
    title: rawData.title,
    slug: rawData.slug,
    excerpt: rawData.short_description ?? rawData.excerpt ?? '',
    publishedAt: rawData.published_at ?? rawData.publishedAt ?? '',
    updatedAt: rawData.updated_at ?? null,
    viewCount: Number(rawData.views ?? rawData.viewCount ?? rawData.view_count ?? 0),
    readingTime: Number(rawData.reading_time ?? rawData.readingTime ?? rawData.readTime ?? 3),
    author: {
      fullName:
        rawData.author?.full_name ??
        rawData.author?.display_name ??
        rawData.author?.fullName ??
        'Khabar Cut Newsroom',
      avatarUrl: rawData.author?.avatar_url ?? null,
    },
    category: rawData.category ?? null,
    featuredImage: rawData.featured_image
      ? {
          url: rawData.featured_image.url || rawData.featured_image.public_url || '',
          altText: rawData.featured_image.alt_text ?? rawData.title,
          photoCredit: rawData.featured_image.caption?.trim() || null,
        }
      : rawData.featuredImage ?? null,
  };

  const catSlug = data.category?.slug || categorySlug;
  const catLabel = getCategoryLabel(catSlug, data.category?.name);
  const articlePath = getArticleUrl(catSlug, data.slug);
  const canonicalUrl = getAbsoluteUrl(articlePath);

  const relatedFromDb = await getPublishedArticles({
    categorySlug: catSlug,
    limit: 6,
  }).catch(() => []);
  const relatedArticles = relatedFromDb
    .filter((a: { id?: string; slug?: string }) => a.id !== data.id && a.slug && !a.slug.includes(' '))
    .slice(0, 4);

  let authorProfileHref = '/authors';
  if (rawData.author?.id) {
    try {
      const { data: authorRow } = await getPublicClient()
        .from('authors')
        .select('slug')
        .eq('user_id', rawData.author.id)
        .is('deleted_at', null)
        .maybeSingle();
      if (authorRow?.slug) {
        authorProfileHref = `/authors/${authorRow.slug}`;
      }
    } catch {}
  }

  // Parse Editor.js / Slate / HTML content safely
  let blocks: EditorBlock[] = [];
  let sanitizedHtmlBody: string | null = null;

  if (data.content && typeof data.content === 'object') {
    const contentObj = data.content as { blocks?: EditorBlock[] };
    if (Array.isArray(contentObj.blocks)) {
      blocks = contentObj.blocks;
    } else if (Array.isArray(data.content)) {
      blocks = (
        data.content as Array<{ type?: string; text?: string; children?: Array<{ text?: string }> }>
      ).map((item, idx) => ({
        id: `b-${idx}`,
        type: item.type === 'heading-2' ? 'header' : item.type || 'paragraph',
        data: {
          text: item.children ? item.children.map((c) => c.text || '').join('') : item.text || '',
          level: 2,
        },
      }));
    }
  } else if (typeof data.content === 'string') {
    const trimmedContent = data.content.trim();
    if (trimmedContent.startsWith('{') || trimmedContent.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmedContent) as
          | { blocks?: EditorBlock[] }
          | Array<{ type?: string; text?: string; children?: Array<{ text?: string }> }>;
        if (Array.isArray(parsed)) {
          blocks = parsed.map((item, idx) => ({
            id: `b-${idx}`,
            type: item.type === 'heading-2' ? 'header' : item.type || 'paragraph',
            data: {
              text: item.children ? item.children.map((c) => c.text || '').join('') : item.text || '',
              level: 2,
            },
          }));
        } else if (parsed && Array.isArray(parsed.blocks)) {
          blocks = parsed.blocks;
        }
      } catch {
        // fallback below
      }
    }

    if (blocks.length === 0 && trimmedContent) {
      if (/<[a-z][\s\S]*>/i.test(trimmedContent)) {
        sanitizedHtmlBody = sanitizeHtml(trimmedContent);
      } else {
        blocks = trimmedContent
          .split('\n\n')
          .filter(Boolean)
          .map((para: string, idx: number) => ({
            id: `p-${idx}`,
            type: 'paragraph',
            data: { text: para.trim() },
          }));
      }
    }
  }

  // Inject deterministic IDs into headings for deep links
  const headingIdMap = new Map<string, string>();
  if (blocks.length > 0) {
    blocks.forEach((blk, idx) => {
      if (blk.type === 'header' && blk.data?.text) {
        const clean = stripTags(blk.data.text);
        if (clean) {
          const id = headingSlug(clean, idx);
          headingIdMap.set(blk.id, id);
        }
      }
    });
  } else if (sanitizedHtmlBody) {
    let idx = 0;
    sanitizedHtmlBody = sanitizedHtmlBody.replace(
      /<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi,
      (_match, tag: string, attrs: string, inner: string) => {
        const clean = stripTags(inner);
        const id = headingSlug(clean, idx++);
        return `<${tag}${attrs} id="${id}" class="scroll-mt-28">${inner}</${tag}>`;
      }
    );
  }

  const tagList = (rawData.tags || [])
    .map((t) => ({
      name: t.name || t.tag?.name || '',
      slug: t.slug || t.tag?.slug || '',
    }))
    .filter((t) => Boolean(t.name));

  // Show Updated timestamp only when materially newer (> 10 minutes after publish)
  const pubMs = data.publishedAt ? new Date(data.publishedAt).getTime() : 0;
  const updMs = data.updatedAt ? new Date(data.updatedAt).getTime() : 0;
  const showUpdated = Number.isFinite(pubMs) && Number.isFinite(updMs) && updMs - pubMs > 600_000;

  const seoMeta = await getArticleSeoMetadata(data.id);
  const schemaKeywords = Array.from(
    new Set([seoMeta?.focus_keyword?.trim() || '', ...tagList.map((t) => t.name)].filter(Boolean))
  ).join(', ');

  // NewsArticle JSON-LD
  const newsArticleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: data.title,
    description: seoMeta?.meta_description?.trim() || data.excerpt || '',
    datePublished: data.publishedAt ? new Date(data.publishedAt).toISOString() : undefined,
    dateModified: data.updatedAt ? new Date(data.updatedAt).toISOString() : undefined,
    inLanguage: 'hi-IN',
    author: {
      '@type': 'Person',
      name: data.author.fullName,
      url: getAbsoluteUrl(authorProfileHref),
    },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: siteConfig.name,
      logo: {
        '@type': 'ImageObject',
        url: getAbsoluteUrl('/logo.png'),
        width: 512,
        height: 512,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    image: data.featuredImage?.url
      ? [{ '@type': 'ImageObject', url: data.featuredImage.url, width: 1200, height: 630 }]
      : [],
    articleSection: catLabel,
    keywords: schemaKeywords,
  };

  // BreadcrumbList JSON-LD
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: catLabel, item: getAbsoluteUrl(`/${catSlug}`) },
      { '@type': 'ListItem', position: 3, name: data.title, item: canonicalUrl },
    ],
  };

  // Build clean TTS chunks for AudioBriefingButton (capped so browser SpeechSynthesis stays responsive)
  const cleanSpeechText = (s: string) =>
    stripTags(s)
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim();

  const audioItems: string[] = [];
  const pushChunk = (raw: string) => {
    const text = cleanSpeechText(raw);
    if (!text) return;
    if (text.length <= 320) {
      audioItems.push(text);
      return;
    }
    const parts = text.match(/[^।.!?\n]+[।.!?]?/g) || [text];
    let buf = '';
    for (const part of parts) {
      const piece = part.trim();
      if (!piece) continue;
      if ((buf + ' ' + piece).trim().length <= 320) {
        buf = (buf + ' ' + piece).trim();
      } else {
        if (buf) audioItems.push(buf);
        buf = piece.slice(0, 320);
      }
      if (audioItems.length >= 12) break;
    }
    if (buf && audioItems.length < 12) audioItems.push(buf);
  };

  pushChunk(data.title);
  if (data.excerpt && cleanSpeechText(data.excerpt) !== cleanSpeechText(data.title)) {
    pushChunk(data.excerpt);
  }
  if (blocks.length > 0) {
    for (const blk of blocks) {
      if (audioItems.length >= 12) break;
      if ((blk.type === 'paragraph' || blk.type === 'header' || blk.type === 'quote') && blk.data?.text) {
        pushChunk(blk.data.text);
      } else if (blk.type === 'list' && Array.isArray(blk.data?.items)) {
        for (const li of blk.data.items) {
          if (audioItems.length >= 12) break;
          if (typeof li === 'string') pushChunk(li);
        }
      }
    }
  } else if (sanitizedHtmlBody) {
    const plain = cleanSpeechText(sanitizedHtmlBody);
    pushChunk(plain);
  }

  const articleMeta = data.id
    ? {
        id: data.id,
        title: data.title,
        slug: data.slug,
        categorySlug: catSlug,
        categoryName: catLabel,
        imageUrl: data.featuredImage?.url || null,
        publishedAt: data.publishedAt ? String(data.publishedAt) : null,
        readingTime: data.readingTime || 3,
      }
    : undefined;

  const nextStory = relatedArticles[0] as
    | {
        id: string;
        title: string;
        slug: string;
        excerpt?: string | null;
        reading_time?: number | null;
        category?: { name?: string; slug?: string } | null;
        featured_image?: { public_url?: string | null; url?: string | null; alt_text?: string | null } | null;
      }
    | undefined;

  return (
    <>
      <ArticleViewTracker articleId={data.id} />
      {articleMeta && (
        <ReadingHistoryRecorder
          id={articleMeta.id}
          title={articleMeta.title}
          slug={articleMeta.slug}
          categorySlug={articleMeta.categorySlug}
          categoryName={articleMeta.categoryName}
          imageUrl={articleMeta.imageUrl}
          publishedAt={articleMeta.publishedAt}
          readingTime={articleMeta.readingTime}
        />
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(newsArticleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      <div className="mx-auto max-w-[1440px] px-3.5 sm:px-6 xl:px-10 py-6 sm:py-8">
        {/* Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="no-print flex items-center gap-1.5 text-xs font-semibold text-[#727B89] dark:text-slate-400 mb-6 overflow-x-auto scrollbar-hide whitespace-nowrap"
        >
          <Link href="/" className="hover:text-[#D71920] transition-colors">
            होम
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <Link href={`/${catSlug}`} className="text-[#D71920] font-bold hover:underline">
            {catLabel}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-[260px] sm:max-w-md text-[#171A21] dark:text-slate-200">
            {data.title}
          </span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Editorial Article Column (8 Cols) */}
          <article className="lg:col-span-8 space-y-6">
            {/* Editorial Headline & Summary */}
            <header className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/${catSlug}`}
                  className="px-2.5 py-1 bg-[#D71920] text-white text-[10.5px] font-extrabold uppercase tracking-[0.1em] rounded"
                >
                  {catLabel}
                </Link>
                <span className="px-2.5 py-1 border border-[#C8A45D]/50 text-[#8F6F2C] dark:text-[#C8A45D] text-[10.5px] font-bold rounded">
                  खबर कट न्यूज़ रूम
                </span>
              </div>

              <h1 className="text-[26px] sm:text-[34px] xl:text-[40px] font-extrabold text-[#101A2C] dark:text-white leading-[1.24] tracking-tight text-balance">
                {data.title}
              </h1>

              {data.excerpt && (
                <p className="text-base sm:text-[18px] text-[#555E6C] dark:text-slate-300 font-medium leading-relaxed border-l-4 border-[#C8A45D] pl-4 py-0.5">
                  {data.excerpt}
                </p>
              )}

              {/* Author & Timestamps Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-y border-[#E2E6ED] dark:border-[#1F2D45] text-xs text-[#727B89] dark:text-slate-400">
                <Link
                  href={authorProfileHref}
                  prefetch={false}
                  className="flex items-center gap-3 group"
                >
                  {data.author.avatarUrl ? (
                    <img
                      src={data.author.avatarUrl}
                      alt={data.author.fullName}
                      className="w-10 h-10 rounded-full object-cover border border-[#E2E6ED] dark:border-[#1F2D45]"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-white text-[#D71920] border border-slate-200 flex items-center justify-center font-extrabold text-sm">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                  <span className="text-sm font-bold text-[#101A2C] dark:text-white group-hover:text-[#D71920] group-hover:underline transition-colors">
                    {data.author.fullName}
                  </span>
                </Link>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-medium">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#D71920]" />
                    प्रकाशन: {formatIstDateTime(data.publishedAt) || 'ताज़ा खबर'}
                  </span>
                  {showUpdated && (
                    <span className="inline-flex items-center gap-1 text-[#101A2C] dark:text-[#C8A45D]">
                      <RefreshCw className="w-3 h-3" />
                      अपडेट: {formatIstDateTime(data.updatedAt)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {data.readingTime} मिनट पढ़ें
                  </span>
                  <LiveArticleViews articleId={data.id} initialViews={data.viewCount} />
                </div>
              </div>
            </header>

            {/* Hero Image with Caption & Credit */}
            {data.featuredImage?.url && (
              <figure className="space-y-2">
                <div className="aspect-[16/9] w-full rounded-xl overflow-hidden border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#ECEFF4] dark:bg-slate-900">
                  <img
                    src={data.featuredImage.url}
                    alt={data.featuredImage.altText || data.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#727B89] dark:text-slate-400 border-b border-[#E2E6ED] dark:border-[#1F2D45] pb-2">
                  <span className="line-clamp-2">{data.featuredImage.altText || data.title}</span>
                  <span className="font-semibold text-[#101A2C] dark:text-slate-300 shrink-0">
                    फोटो क्रेडिट: {data.featuredImage.photoCredit || `${data.author.fullName} / Khabar Cut`}
                  </span>
                </figcaption>
              </figure>
            )}

            {/* Reader Controls + Article Body */}
            <ArticleReaderShell
              title={data.title}
              canonicalUrl={canonicalUrl}
              audioItems={audioItems.slice(0, 12)}
              articleMeta={articleMeta}
            >
              <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-5 sm:p-8 shadow-sm">
                {sanitizedHtmlBody ? (
                  <div
                    className="prose-kc [&>h2]:text-xl [&>h2]:sm:text-2xl [&>h2]:font-extrabold [&>h2]:text-[#101A2C] [&>h2]:dark:text-white [&>h2]:mt-8 [&>h2]:mb-3.5 [&>h2]:border-l-4 [&>h2]:border-[#D71920] [&>h2]:pl-3.5 [&>h3]:text-lg [&>h3]:font-bold [&>h3]:text-[#101A2C] [&>h3]:dark:text-white [&>h3]:mt-6 [&>h3]:mb-2.5 [&>p]:mb-5 [&>p]:text-[#171A21] [&>p]:dark:text-slate-200 [&>blockquote]:border-l-4 [&>blockquote]:border-[#C8A45D] [&>blockquote]:bg-[#F7F8FA] [&>blockquote]:dark:bg-white/5 [&>blockquote]:px-5 [&>blockquote]:py-3.5 [&>blockquote]:rounded-r-xl [&>ul]:list-disc [&>ul]:pl-6 [&>ul]:mb-5 [&>ol]:list-decimal [&>ol]:pl-6 [&>ol]:mb-5"
                    dangerouslySetInnerHTML={{ __html: sanitizedHtmlBody }}
                  />
                ) : (
                  <div className="prose-kc">
                    {blocks.length > 0 ? (
                      blocks.map((block) => renderEditorBlock(block, headingIdMap.get(block.id)))
                    ) : (
                      <p className="text-[#727B89] italic">इस लेख की सामग्री अभी उपलब्ध नहीं है।</p>
                    )}
                  </div>
                )}

                {/* Honest Editorial & Correction Policy Notice */}
                <div className="mt-7 p-4 rounded-xl bg-[#F7F8FA] dark:bg-[#0B1220] border border-[#E2E6ED] dark:border-[#1F2D45] flex items-start gap-3 text-xs text-[#555E6C] dark:text-slate-300 leading-relaxed">
                  <AlertCircle className="w-4 h-4 text-[#C8A45D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#101A2C] dark:text-white mb-0.5">
                      संपादकीय व संशोधन सूचना (Editorial & Corrections Notice)
                    </p>
                    <p>
                      यह रिपोर्ट खबर कट के संपादकीय मानकों के अंतर्गत प्रकाशित की गई है। यदि आपको किसी तथ्य में त्रुटि या अपडेट की आवश्यकता लगे, तो कृपया हमारी{' '}
                      <Link href="/correction-policy" className="text-[#D71920] font-bold hover:underline">
                        संशोधन नीति
                      </Link>{' '}
                      या{' '}
                      <Link href="/grievance" className="text-[#D71920] font-bold hover:underline">
                        शिकायत निवारण डेस्क
                      </Link>{' '}
                      पर संपर्क करें।
                    </p>
                  </div>
                </div>
              </div>
            </ArticleReaderShell>

            {/* Ad Placement After Reading Body (Readability First) */}
            <InArticleAd />

            {/* Reactions, Share & Bookmark */}
            <ArticleActions
              articleId={data.id}
              articleTitle={data.title}
              articleHref={articlePath}
              initialShares={Number(rawData.share_count ?? 0)}
            />

            {/* Next Recommended Story Card */}
            {nextStory && (() => {
              const nextCatSlug = nextStory.category?.slug || catSlug;
              const nextCatLabel = getCategoryLabel(nextCatSlug, nextStory.category?.name);
              const nextImg = nextStory.featured_image?.public_url || nextStory.featured_image?.url || '';
              return (
                <Link
                  href={`/${nextCatSlug}/${nextStory.slug}`}
                  prefetch={false}
                  className="no-print group block rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] hover:border-[#D71920] overflow-hidden transition-colors shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row items-stretch">
                    {nextImg && (
                      <div className="sm:w-48 shrink-0 aspect-[16/10] sm:aspect-auto bg-[#ECEFF4] dark:bg-slate-900 overflow-hidden">
                        <img
                          src={nextImg}
                          alt={nextStory.featured_image?.alt_text || nextStory.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                    )}
                    <div className="flex-1 p-4 sm:p-5 flex flex-col justify-between gap-2 min-w-0">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
                          <span className="font-black uppercase tracking-[0.12em] text-[#D71920]">
                            अगली खबर पढ़ें
                          </span>
                          <span className="text-slate-300 dark:text-slate-600">•</span>
                          <span className="font-bold text-[#101A2C] dark:text-[#DEC285]">
                            {nextCatLabel}
                          </span>
                          {nextStory.reading_time ? (
                            <span className="text-[#727B89] dark:text-slate-400">
                              • {nextStory.reading_time} मिनट पढ़ें
                            </span>
                          ) : null}
                        </div>
                        <h3 className="text-base sm:text-lg font-extrabold text-[#101A2C] dark:text-white leading-snug group-hover:text-[#D71920] transition-colors line-clamp-2">
                          {nextStory.title}
                        </h3>
                        {nextStory.excerpt && (
                          <p className="text-xs sm:text-[13px] text-[#555E6C] dark:text-slate-400 line-clamp-2">
                            {nextStory.excerpt}
                          </p>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D71920] pt-1">
                        पूरी रिपोर्ट पढ़ें
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })()}

            {/* Official WhatsApp Channel Join Banner */}
            <WhatsappChannelBanner variant="card" />

            {/* Native Sponsored Content Banner */}
            <MultiplexAd />

            {/* Comments Section */}
            <div id="comments" className="scroll-mt-24">
              {data.id && <CommentsSection articleId={data.id} />}
            </div>
          </article>

          {/* Sticky Sidebar Column (4 Cols) */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-32 no-print">
            <HomeNewsletterBanner variant="card" />

            {relatedArticles.length > 0 && (
              <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-5 space-y-4">
                <p className="text-xs font-extrabold uppercase tracking-[0.1em] text-[#101A2C] dark:text-white border-b-2 border-[#101A2C] dark:border-[#C8A45D] pb-2">
                  संबंधित खबरें
                </p>
                <div className="divide-y divide-[#E2E6ED] dark:divide-[#1F2D45]">
                  {relatedArticles.map(
                    (item: {
                      id: string;
                      title: string;
                      slug: string;
                      category?: { name?: string; slug?: string } | null;
                    }) => {
                      const rCat = item.category?.slug || catSlug;
                      return (
                        <div key={item.id} className="py-3 first:pt-0 last:pb-0 group">
                          <span className="text-[10px] font-extrabold text-[#D71920] uppercase tracking-wide">
                            {getCategoryLabel(rCat, item.category?.name)}
                          </span>
                          <h4 className="text-[13.5px] font-bold leading-snug text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors line-clamp-2 mt-0.5">
                            <Link href={`/${rCat}/${item.slug}`} prefetch={false}>
                              {item.title}
                            </Link>
                          </h4>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            )}

            <SidebarAd />
          </aside>
        </div>
      </div>
    </>
  );
}
