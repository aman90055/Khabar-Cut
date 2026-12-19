import { getCategoryLabel } from './category-labels';

export interface EpaperArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  paragraphs: string[];
  publishedAt: string | null;
  categorySlug: string;
  categoryLabel: string;
  authorName: string;
  imageUrl: string;
  imageAlt: string;
  readingTime: number;
}

export interface EpaperPageData {
  pageNumber: number;
  label: string;
  sectionKicker: string;
  editionSlug: string;
  articles: EpaperArticle[];
}

const DEFAULT_NEWSPAPER_IMG =
  'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=900&q=80';

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractParagraphsFromContent(content: unknown, fallbackExcerpt?: string | null): string[] {
  const out: string[] = [];

  const pushText = (val: unknown) => {
    if (typeof val !== 'string') return;
    const cleaned = stripHtmlTags(val);
    if (cleaned.length > 0) out.push(cleaned);
  };

  let parsed: unknown = content;
  if (typeof content === 'string') {
    const trimmed = content.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = trimmed;
      }
    }
  }

  if (parsed && typeof parsed === 'object') {
    const obj = parsed as { blocks?: Array<{ type?: string; data?: { text?: string; items?: unknown[] } }> };
    if (Array.isArray(obj.blocks)) {
      for (const blk of obj.blocks) {
        if (!blk?.data) continue;
        if (typeof blk.data.text === 'string') {
          pushText(blk.data.text);
        } else if (Array.isArray(blk.data.items)) {
          for (const item of blk.data.items) {
            if (typeof item === 'string') pushText(item);
            else if (item && typeof item === 'object' && 'content' in item) {
              pushText((item as { content?: string }).content);
            }
          }
        }
      }
    } else if (Array.isArray(parsed)) {
      for (const node of parsed) {
        if (typeof node === 'string') pushText(node);
        else if (node && typeof node === 'object') {
          const n = node as { text?: string; children?: Array<{ text?: string }> };
          if (typeof n.text === 'string') pushText(n.text);
          else if (Array.isArray(n.children)) {
            pushText(n.children.map((c) => c?.text || '').join(' '));
          }
        }
      }
    }
  } else if (typeof parsed === 'string') {
    parsed
      .split(/\n{2,}|<\/p>/i)
      .forEach((chunk) => pushText(chunk));
  }

  if (out.length === 0 && fallbackExcerpt) {
    pushText(fallbackExcerpt);
  }
  return out;
}

interface RawSupabaseEpaperRow {
  id: string;
  title?: string | null;
  slug?: string | null;
  excerpt?: string | null;
  content?: unknown;
  published_at?: string | null;
  reading_time?: number | null;
  category?: { name?: string | null; slug?: string | null } | Array<{ name?: string | null; slug?: string | null }> | null;
  author?: { full_name?: string | null } | Array<{ full_name?: string | null }> | null;
  featured_image?: { url?: string | null; alt_text?: string | null } | Array<{ url?: string | null; alt_text?: string | null }> | null;
}

export function normalizeEpaperArticle(row: RawSupabaseEpaperRow): EpaperArticle | null {
  const title = (row.title || '').trim();
  const slug = (row.slug || '').trim();
  if (!title || !slug || slug.includes(' ')) return null;

  const cat = Array.isArray(row.category) ? row.category[0] : row.category;
  const auth = Array.isArray(row.author) ? row.author[0] : row.author;
  const img = Array.isArray(row.featured_image) ? row.featured_image[0] : row.featured_image;
  const rawImg = img?.url || DEFAULT_NEWSPAPER_IMG;
  const sizedImg = rawImg.includes('images.unsplash.com') && rawImg.includes('w=')
    ? rawImg.replace(/w=\d+/, 'w=840')
    : rawImg;

  const excerpt = stripHtmlTags(row.excerpt || '');
  const paragraphs = extractParagraphsFromContent(row.content, excerpt);

  return {
    id: row.id,
    title,
    slug,
    excerpt: excerpt || (paragraphs[0] ? paragraphs[0].slice(0, 180) : ''),
    paragraphs,
    publishedAt: row.published_at || null,
    categorySlug: cat?.slug || 'national',
    categoryLabel: getCategoryLabel(cat?.slug, cat?.name),
    authorName: auth?.full_name?.trim() || 'खबर कट ब्यूरो',
    imageUrl: sizedImg,
    imageAlt: img?.alt_text || title,
    readingTime: Number(row.reading_time || 3),
  };
}

export function getCityDateline(categorySlug: string): string {
  switch (categorySlug) {
    case 'jharkhand':
      return 'रांची';
    case 'world':
      return 'नई दिल्ली / अंतरराष्ट्रीय डेस्क';
    case 'business':
    case 'economy':
      return 'मुंबई / नई दिल्ली';
    case 'sports':
      return 'खेल डेस्क';
    case 'technology':
    case 'science':
      return 'टेक ब्यूरो';
    case 'education':
      return 'शिक्षा डेस्क';
    case 'defense':
      return 'नई दिल्ली';
    default:
      return 'नई दिल्ली';
  }
}
