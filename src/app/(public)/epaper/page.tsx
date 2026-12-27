import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { getPublicClient } from '@/lib/supabase/server';
import { EpaperViewer } from '@/components/epaper/EpaperViewer';
import {
  normalizeEpaperArticle,
  type EpaperArticle,
  type EpaperPageData,
} from '@/lib/epaper-parser';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';

const EPAPER_FONT_STYLE = {
  '--font-epaper-serif': '"Noto Serif Devanagari", Georgia, serif',
} as CSSProperties;

export const revalidate = 120;

export const metadata: Metadata = {
  title: 'डिजिटल ई-पेपर',
  description:
    'खबर कट का 8-पृष्ठीय दैनिक समाचार पत्र संस्करण — देश, राजनीति, विश्व, झारखंड, बिज़नेस, खेल और टेक की असली अख़बारी शैली में खबरें।',
  alternates: { canonical: `${siteConfig.url}/epaper` },
  openGraph: {
    title: 'डिजिटल ई-पेपर | Khabar Cut',
    description: '8-पृष्ठीय दैनिक डिजिटल ब्रॉडशीट समाचार पत्र।',
    url: `${siteConfig.url}/epaper`,
    type: 'website',
    images: [{ url: `${siteConfig.url}/images/og-default.jpg`, width: 1200, height: 630, alt: 'Khabar Cut — डिजिटल ई-पेपर' }],
  },
};

const EPAPER_SELECT = `
  id, title, slug, excerpt, content, published_at, reading_time,
  category:categories!category_id (name, slug),
  author:users!author_id (full_name),
  featured_image:media!featured_image_id (url, alt_text)
`;

function pickForPage(
  pool: EpaperArticle[],
  targetSlugs: string[] | null,
  usedIds: Set<string>,
  count: number
): EpaperArticle[] {
  const slugSet = targetSlugs ? new Set(targetSlugs) : null;
  const fresh = pool.filter(
    (a) => !usedIds.has(a.id) && (!slugSet || slugSet.has(a.categorySlug))
  );
  const picked = fresh.slice(0, count);
  if (picked.length < count && slugSet) {
    const more = pool.filter(
      (a) => slugSet.has(a.categorySlug) && !picked.some((p) => p.id === a.id)
    );
    picked.push(...more.slice(0, count - picked.length));
  }
  picked.forEach((a) => usedIds.add(a.id));
  return picked;
}

export default async function EpaperPage({
  searchParams,
}: {
  searchParams?: Promise<{ date?: string }>;
}) {
  const sp = (await searchParams) || {};
  const rawDate = (sp.date || '').trim();
  const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate);

  const supabase = getPublicClient();
  let query = supabase
    .from('articles')
    .select(EPAPER_SELECT)
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .limit(120);

  let displayDate = new Date();
  if (isValidDate) {
    const parsedEnd = new Date(`${rawDate}T23:59:59+05:30`);
    if (Number.isFinite(parsedEnd.getTime())) {
      query = query.lte('published_at', parsedEnd.toISOString());
      displayDate = new Date(`${rawDate}T12:00:00+05:30`);
    }
  }

  const { data } = await query;

  const pool = (Array.isArray(data) ? data : [])
    .map((row) => normalizeEpaperArticle(row))
    .filter((x): x is EpaperArticle => x !== null);

  const usedIds = new Set<string>();

  const pages: EpaperPageData[] = [
    {
      pageNumber: 1,
      label: 'मुख पृष्ठ',
      sectionKicker: 'Front Page · National Edition',
      editionSlug: 'front',
      articles: pickForPage(pool, null, usedIds, 10),
    },
    {
      pageNumber: 2,
      label: 'देश',
      sectionKicker: 'National News',
      editionSlug: 'national',
      articles: pickForPage(pool, ['national', 'defense', 'transport'], usedIds, 8),
    },
    {
      pageNumber: 3,
      label: 'राजनीति व न्यायालय',
      sectionKicker: 'Politics & Legal',
      editionSlug: 'politics',
      articles: pickForPage(pool, ['politics', 'legal'], usedIds, 8),
    },
    {
      pageNumber: 4,
      label: 'अंतरराष्ट्रीय',
      sectionKicker: 'World Affairs',
      editionSlug: 'world',
      articles: pickForPage(pool, ['world'], usedIds, 8),
    },
    {
      pageNumber: 5,
      label: 'राज्य व ज़िला',
      sectionKicker: 'Regional Bureaus',
      editionSlug: 'states',
      articles: pickForPage(pool, ['jharkhand', 'schemes', 'agriculture', 'environment'], usedIds, 8),
    },
    {
      pageNumber: 6,
      label: 'बिज़नेस व बाज़ार',
      sectionKicker: 'Business & Economy',
      editionSlug: 'business',
      articles: pickForPage(pool, ['business', 'economy', 'infrastructure'], usedIds, 7),
    },
    {
      pageNumber: 7,
      label: 'खेल जगत',
      sectionKicker: 'Sports Desk',
      editionSlug: 'sports',
      articles: pickForPage(pool, ['sports'], usedIds, 8),
    },
    {
      pageNumber: 8,
      label: 'टेक, विज्ञान व शिक्षा',
      sectionKicker: 'Tech, Science & Education',
      editionSlug: 'tech-edu',
      articles: pickForPage(pool, ['technology', 'science', 'education', 'health', 'automobile'], usedIds, 8),
    },
  ].filter((pg) => pg.articles.length > 0);

  const todayHindi = new Intl.DateTimeFormat('hi-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(displayDate);

  const todayShort = new Intl.DateTimeFormat('hi-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(displayDate);

  const startOfYear = new Date(Date.UTC(displayDate.getUTCFullYear(), 0, 1));
  const editionNumber = Math.max(
    1,
    Math.floor((displayDate.getTime() - startOfYear.getTime()) / 86_400_000) + 1
  );

  const selectedDateIso = isValidDate
    ? rawDate
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'डिजिटल ई-पेपर', item: `${siteConfig.url}/epaper` },
    ],
  };

  return (
    <div style={EPAPER_FONT_STYLE}>
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Noto+Serif+Devanagari:wght@400;500;600;700;800&display=swap"
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <EpaperViewer
        pages={pages}
        todayHindi={todayHindi}
        todayShort={todayShort}
        editionNumber={editionNumber}
        selectedDate={selectedDateIso}
      />
    </div>
  );
}
