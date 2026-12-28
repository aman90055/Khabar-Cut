import { z } from 'zod';

export const ARTICLE_EMBED_TYPES = [
  'poll',
  'highlights',
  'faq',
  'timeline',
  'callout',
  'related',
  'video',
] as const;

export type ArticleEmbedType = (typeof ARTICLE_EMBED_TYPES)[number];

export interface ArticlePollOptionDef {
  id: string;
  label: string;
}

export interface ArticlePollEmbed {
  type: 'poll';
  id: string;
  kicker?: string;
  question: string;
  options: ArticlePollOptionDef[];
}

export interface ArticleHighlightsEmbed {
  type: 'highlights';
  id: string;
  title: string;
  items: string[];
}

export interface ArticleFaqEmbed {
  type: 'faq';
  id: string;
  title: string;
  items: Array<{ q: string; a: string }>;
}

export interface ArticleTimelineEmbed {
  type: 'timeline';
  id: string;
  title: string;
  items: Array<{ time: string; title: string; detail?: string }>;
}

export type ArticleCalloutTone = 'important' | 'note' | 'fact-true' | 'fact-false';

export interface ArticleCalloutEmbed {
  type: 'callout';
  id: string;
  tone: ArticleCalloutTone;
  title: string;
  body: string;
}

export interface ArticleRelatedEmbed {
  type: 'related';
  id: string;
  kicker?: string;
  title: string;
  href: string;
  imageUrl?: string;
}

export interface ArticleVideoEmbed {
  type: 'video';
  id: string;
  title?: string;
  url: string;
  aspect?: '16:9' | '9:16';
}

export type ArticleEmbedBlock =
  | ArticlePollEmbed
  | ArticleHighlightsEmbed
  | ArticleFaqEmbed
  | ArticleTimelineEmbed
  | ArticleCalloutEmbed
  | ArticleRelatedEmbed
  | ArticleVideoEmbed;

const safeLinkSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (v) => v.startsWith('/') || /^https?:\/\//i.test(v),
    'Link must start with / or https://'
  );

const articleEmbedSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('poll'),
    id: z.string().trim().min(3).max(80),
    kicker: z.string().trim().max(60).optional(),
    question: z.string().trim().min(3).max(260),
    options: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(40),
          label: z.string().trim().min(1).max(120),
        })
      )
      .min(2)
      .max(4),
  }),
  z.object({
    type: z.literal('highlights'),
    id: z.string().trim().min(3).max(80),
    title: z.string().trim().min(1).max(120),
    items: z.array(z.string().trim().min(1).max(280)).min(1).max(8),
  }),
  z.object({
    type: z.literal('faq'),
    id: z.string().trim().min(3).max(80),
    title: z.string().trim().min(1).max(120),
    items: z
      .array(
        z.object({
          q: z.string().trim().min(2).max(220),
          a: z.string().trim().min(2).max(500),
        })
      )
      .min(1)
      .max(8),
  }),
  z.object({
    type: z.literal('timeline'),
    id: z.string().trim().min(3).max(80),
    title: z.string().trim().min(1).max(120),
    items: z
      .array(
        z.object({
          time: z.string().trim().min(1).max(60),
          title: z.string().trim().min(1).max(180),
          detail: z.string().trim().max(340).optional(),
        })
      )
      .min(1)
      .max(10),
  }),
  z.object({
    type: z.literal('callout'),
    id: z.string().trim().min(3).max(80),
    tone: z.enum(['important', 'note', 'fact-true', 'fact-false']),
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(600),
  }),
  z.object({
    type: z.literal('related'),
    id: z.string().trim().min(3).max(80),
    kicker: z.string().trim().max(60).optional(),
    title: z.string().trim().min(2).max(220),
    href: safeLinkSchema,
    imageUrl: safeLinkSchema.optional(),
  }),
  z.object({
    type: z.literal('video'),
    id: z.string().trim().min(3).max(80),
    title: z.string().trim().max(180).optional(),
    url: safeLinkSchema,
    aspect: z.enum(['16:9', '9:16']).optional(),
  }),
]);

export const EMBED_META: Record<
  ArticleEmbedType,
  { label: string; shortDesc: string; previewLabel: string }
> = {
  poll: {
    label: 'जनमत पोल',
    shortDesc: 'अपनी राय दें — वोट व % बार',
    previewLabel: 'ओपिनियन पोल',
  },
  highlights: {
    label: 'मुख्य बिंदु',
    shortDesc: 'खबर का तेज़ बुलेट सारांश',
    previewLabel: 'मुख्य बातें',
  },
  faq: {
    label: 'सवाल-जवाब',
    shortDesc: 'खुलने वाले FAQ कार्ड',
    previewLabel: 'FAQ',
  },
  timeline: {
    label: 'घटनाक्रम',
    shortDesc: 'समय के अनुसार पूरा विवरण',
    previewLabel: 'टाइमलाइन',
  },
  callout: {
    label: 'तथ्य / फैक्ट चेक',
    shortDesc: 'खास बात, अलर्ट या सच/झूठ',
    previewLabel: 'फैक्ट चेक',
  },
  related: {
    label: 'यह भी पढ़ें',
    shortDesc: 'जुड़ी हुई खबर का लिंक कार्ड',
    previewLabel: 'जुड़ी खबर',
  },
  video: {
    label: 'वीडियो एम्बेड',
    shortDesc: 'YouTube या MP4 वीडियो प्लेयर',
    previewLabel: 'वीडियो',
  },
};

export function createEmbedId(prefix = 'blk'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}-${rand}`;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(binary, 'binary').toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const b64 = padded + '='.repeat(padLen);
  try {
    const binary =
      typeof atob === 'function'
        ? atob(b64)
        : Buffer.from(b64, 'base64').toString('binary');
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function encodeEmbedPayload(block: ArticleEmbedBlock): string {
  const json = JSON.stringify(block);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeEmbedPayload(raw: string): ArticleEmbedBlock | null {
  if (!raw || raw.length > 8192) return null;
  const bytes = base64UrlToBytes(raw.trim());
  if (!bytes) return null;
  try {
    const jsonStr = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(jsonStr) as unknown;
    const validated = articleEmbedSchema.safeParse(parsed);
    if (!validated.success) return null;
    return validated.data;
  } catch {
    return null;
  }
}

export function getEmbedSummaryText(block: ArticleEmbedBlock): {
  title: string;
  subtitle: string;
} {
  switch (block.type) {
    case 'poll':
      return {
        title: block.question,
        subtitle: `${block.options.length} विकल्प · ${block.kicker || 'अपनी राय दें'}`,
      };
    case 'highlights':
      return {
        title: block.title,
        subtitle: `${block.items.length} मुख्य बिंदु`,
      };
    case 'faq':
      return {
        title: block.title,
        subtitle: `${block.items.length} सवाल-जवाब`,
      };
    case 'timeline':
      return {
        title: block.title,
        subtitle: `${block.items.length} घटनाक्रम चरण`,
      };
    case 'callout':
      return {
        title: block.title,
        subtitle: block.body.slice(0, 75),
      };
    case 'related':
      return {
        title: block.title,
        subtitle: block.href,
      };
    case 'video':
      return {
        title: block.title || 'एम्बेडेड वीडियो',
        subtitle: block.url,
      };
  }
}

export type ArticleContentSegment =
  | { kind: 'html'; html: string }
  | { kind: 'poll-group'; polls: ArticlePollEmbed[] }
  | { kind: 'embed'; block: Exclude<ArticleEmbedBlock, ArticlePollEmbed> };

const EMBED_DIV_RE =
  /<div\b([^>]*\bdata-kc-embed="(?:poll|highlights|faq|timeline|callout|related|video)"[^>]*)>\s*<\/div>/gi;

const PAYLOAD_ATTR_RE = /\bdata-kc-payload="([A-Za-z0-9_-]{1,8192})"/i;

export function splitHtmlByEmbeds(html: string): ArticleContentSegment[] {
  if (!html || !html.includes('data-kc-embed=')) {
    return html ? [{ kind: 'html', html }] : [];
  }

  const rawSegments: Array<
    { kind: 'html'; html: string } | { kind: 'embed'; block: ArticleEmbedBlock }
  > = [];

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  EMBED_DIV_RE.lastIndex = 0;

  while ((match = EMBED_DIV_RE.exec(html)) !== null) {
    if (match.index > lastIndex) {
      const chunk = html.slice(lastIndex, match.index);
      if (chunk.trim()) rawSegments.push({ kind: 'html', html: chunk });
    }
    const payloadMatch = PAYLOAD_ATTR_RE.exec(match[1] || '');
    if (payloadMatch?.[1]) {
      const block = decodeEmbedPayload(payloadMatch[1]);
      if (block) {
        rawSegments.push({ kind: 'embed', block });
      }
    }
    lastIndex = EMBED_DIV_RE.lastIndex;
  }

  if (lastIndex < html.length) {
    const tail = html.slice(lastIndex);
    if (tail.trim()) rawSegments.push({ kind: 'html', html: tail });
  }

  // Auto-group consecutive poll embeds into a single "< 1 of N >" carousel card
  const grouped: ArticleContentSegment[] = [];
  for (const seg of rawSegments) {
    if (seg.kind === 'embed') {
      if (seg.block.type === 'poll') {
        const prev = grouped[grouped.length - 1];
        if (prev && prev.kind === 'poll-group') {
          prev.polls.push(seg.block);
        } else {
          grouped.push({ kind: 'poll-group', polls: [seg.block] });
        }
      } else {
        grouped.push({ kind: 'embed', block: seg.block });
      }
    } else {
      grouped.push(seg);
    }
  }

  return grouped;
}

export function extractPollIdsFromSegments(segments: ArticleContentSegment[]): string[] {
  const ids = new Set<string>();
  for (const seg of segments) {
    if (seg.kind === 'poll-group') {
      for (const p of seg.polls) ids.add(p.id);
    }
  }
  return Array.from(ids);
}
