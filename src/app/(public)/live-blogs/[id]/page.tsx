import * as React from 'react';
import type { Metadata } from 'next';
import { getPublicClient } from '@/lib/supabase/server';
import { notFound } from 'next/navigation';
import { siteConfig } from '@/config/site';
import { LiveBlogReader } from './LiveBlogReader';

export const dynamic = 'force-dynamic';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PageParams {
  params: Promise<{ id: string }>;
}

async function fetchLiveBlogByIdOrSlug(rawParam: string) {
  let param = rawParam;
  try {
    param = decodeURIComponent(rawParam);
  } catch {}

  const supabase = getPublicClient();
  const baseQuery = supabase
    .from('live_blogs')
    .select(
      `
      id, title, slug, description, status, started_at, created_at,
      author:authors!author_id (display_name, avatar_url)
    `
    )
    .is('deleted_at', null);

  // Support BOTH UUID id and SEO slug so sitemap URLs never 404
  const { data } = UUID_REGEX.test(param)
    ? await baseQuery.eq('id', param).maybeSingle()
    : await baseQuery.eq('slug', param).maybeSingle();

  return data;
}

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { id } = await params;
  const blog = await fetchLiveBlogByIdOrSlug(id);
  if (!blog) {
    return { title: 'लाइव ब्लॉग नहीं मिला', robots: { index: false, follow: false } };
  }

  const canonicalHandle = blog.slug && !/\s/.test(String(blog.slug)) ? String(blog.slug) : String(blog.id);
  const canonical = `${siteConfig.url}/live-blogs/${encodeURIComponent(canonicalHandle)}`;
  const description =
    blog.description || `${blog.title} — खबर कट पर पल-पल के लाइव अपडेट्स।`;

  return {
    title: `${blog.title} — लाइव अपडेट्स`,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${blog.title} | Khabar Cut Live Blog`,
      description,
      url: canonical,
      type: 'article',
    },
  };
}

export default async function LiveBlogDetailPage({ params }: PageParams) {
  const { id } = await params;
  const blog = await fetchLiveBlogByIdOrSlug(id);

  if (!blog) {
    notFound();
  }

  const supabase = getPublicClient();
  // Fetch initial updates using resolved blog.id (works whether URL used slug or UUID)
  const { data: rawEntries } = await supabase
    .from('live_blog_entries')
    .select(`id, live_blog_id, content, created_at`)
    .eq('live_blog_id', blog.id)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const authorData = (Array.isArray(blog.author) ? blog.author[0] : blog.author) as
    | {
        display_name?: string | null;
        avatar_url?: string | null;
      }
    | null
    | undefined;

  const serializedBlog = {
    id: blog.id,
    title: blog.title,
    slug: blog.slug,
    description: blog.description,
    status: blog.status,
    startedAt: blog.started_at
      ? new Date(blog.started_at).toISOString()
      : new Date().toISOString(),
    author: {
      displayName: authorData?.display_name || 'खबर कट टीम',
      avatarUrl: authorData?.avatar_url || null,
    },
  };

  const serializedEntries = (rawEntries || []).map(
    (entry: {
      id: string;
      content: unknown;
      is_pinned?: boolean;
      entry_type?: string;
      created_at: string;
    }) => ({
      id: entry.id,
      content:
        typeof entry.content === 'string'
          ? entry.content
          : JSON.stringify(entry.content),
      isPinned: Boolean(entry.is_pinned),
      entryType: entry.entry_type || 'STANDARD',
      createdAt: entry.created_at,
      author: {
        displayName: 'खबर कट टीम',
      },
    })
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <LiveBlogReader blog={serializedBlog} initialEntries={serializedEntries} />
    </div>
  );
}
