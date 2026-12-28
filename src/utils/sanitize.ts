const ALLOWED_TAGS = new Set([
  'p', 'b', 'i', 'em', 'strong', 'u', 's', 'a', 'ul', 'ol', 'li', 'br', 'hr',
  'span', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'code',
  'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

const ALLOWED_KC_EMBEDS = new Set([
  'poll',
  'highlights',
  'faq',
  'timeline',
  'callout',
  'related',
  'video',
]);

const SAFE_KC_PAYLOAD_RE = /^[A-Za-z0-9_-]{1,8192}$/;

const DANGEROUS_CONTENT_TAGS =
  /<\s*(script|style|iframe|object|embed|applet|svg|math|noscript|template|form|input|textarea|button|select)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

const DANGEROUS_SELF_CLOSING =
  /<\s*(script|style|iframe|object|embed|applet|svg|math|noscript|template|form|input|textarea|button|select|meta|link|base)\b[^>]*\/?>/gi;

const ALLOWED_ATTRS_BY_TAG: Record<string, Set<string>> = {
  a: new Set(['href', 'target', 'rel', 'title', 'class']),
  img: new Set(['src', 'alt', 'title', 'class']),
  div: new Set(['data-kc-embed', 'data-kc-payload']),
};

const DEFAULT_ALLOWED_ATTRS = new Set(['class', 'title']);

function decodeHtmlEntitiesForUrlCheck(value: string): string {
  return value
    .replace(/&#(\d+);?/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/[\u0000-\u001f\u007f\s]+/g, '')
    .toLowerCase();
}

function isSafeUrl(rawUrl: string, allowDataImage = false): boolean {
  const normalized = decodeHtmlEntitiesForUrlCheck(rawUrl.trim());
  if (!normalized) return false;
  if (normalized.startsWith('/') || normalized.startsWith('#')) return true;
  if (normalized.startsWith('http://') || normalized.startsWith('https://')) return true;
  if (normalized.startsWith('mailto:') || normalized.startsWith('tel:')) return true;
  if (
    allowDataImage &&
    /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(normalized)
  ) {
    return true;
  }
  return false;
}

function escapeAttrValue(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeTagAttributes(tagName: string, rawAttrs: string): string {
  const allowedAttrs = ALLOWED_ATTRS_BY_TAG[tagName] || DEFAULT_ALLOWED_ATTRS;
  const attrRegex = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const kept: string[] = [];
  let hasTargetBlank = false;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const attrName = match[1].toLowerCase();
    if (!allowedAttrs.has(attrName) || attrName.startsWith('on')) continue;

    const attrValue = match[2] ?? match[3] ?? match[4] ?? '';
    if (tagName === 'div') {
      if (attrName === 'data-kc-embed' && !ALLOWED_KC_EMBEDS.has(attrValue)) continue;
      if (attrName === 'data-kc-payload' && !SAFE_KC_PAYLOAD_RE.test(attrValue)) continue;
      kept.push(`${attrName}="${attrValue}"`);
      continue;
    }
    if (attrName === 'href' && !isSafeUrl(attrValue, false)) continue;
    if (attrName === 'src' && !isSafeUrl(attrValue, tagName === 'img')) continue;
    if (attrName === 'target') {
      const safeTarget = attrValue === '_blank' ? '_blank' : '_self';
      if (safeTarget === '_blank') hasTargetBlank = true;
      kept.push(`target="${safeTarget}"`);
      continue;
    }
    kept.push(`${attrName}="${escapeAttrValue(attrValue)}"`);
  }

  if (tagName === 'a' && hasTargetBlank && !kept.some((a) => a.startsWith('rel='))) {
    kept.push('rel="noopener noreferrer"');
  }

  return kept.length > 0 ? ` ${kept.join(' ')}` : '';
}

export function sanitizeHtml(dirty: string): string {
  if (!dirty) return '';

  // Repeatedly strip HTML comments and dangerous tags so nested constructs cannot survive.
  let cleaned = String(dirty).replace(/<!--[\s\S]*?-->/g, '');
  let prev = '';
  let passes = 0;
  while (cleaned !== prev && passes < 5) {
    prev = cleaned;
    cleaned = cleaned
      .replace(DANGEROUS_CONTENT_TAGS, '')
      .replace(DANGEROUS_SELF_CLOSING, '');
    passes++;
  }

  return cleaned.replace(/<\/?([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g, (full, rawTag, rawAttrs) => {
    const tagName = String(rawTag).toLowerCase();
    if (!ALLOWED_TAGS.has(tagName)) return '';

    const isClosing = full.startsWith('</');
    if (isClosing) {
      return VOID_TAGS.has(tagName) ? '' : `</${tagName}>`;
    }

    const attrs = sanitizeTagAttributes(tagName, String(rawAttrs || ''));
    if (tagName === 'div' && (!attrs.includes('data-kc-embed=') || !attrs.includes('data-kc-payload='))) {
      return '';
    }
    return VOID_TAGS.has(tagName) ? `<${tagName}${attrs} />` : `<${tagName}${attrs}>`;
  });
}

export function sanitizeText(input: string): string {
  if (!input) return '';
  let text = String(input);
  let prev = '';
  let passes = 0;
  while (text !== prev && passes < 5) {
    prev = text;
    text = text.replace(/<[^>]*>/g, '');
    passes++;
  }
  return text.trim();
}

export function sanitizeSearchQuery(query: string): string {
  return query
    .replace(/[^\p{L}\p{M}\p{N}\s\-]/gu, '')
    .trim()
    .slice(0, 80);
}

/**
 * Strips PostgREST filter control characters while keeping Unicode (Hindi/Devanagari)
 * letters, combining marks, numbers, spaces, and hyphens.
 */
export function escapePostgrestFilter(input: string, maxLength = 80): string {
  if (!input) return '';
  return String(input)
    .replace(/[,()*%\\:."'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Safely serializes JSON-LD payloads for inline <script type="application/ld+json">
 * so "</script>" or Unicode line separators can never break out of the script tag.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function sanitizeFileName(name: string): string {
  const sanitized = name.replace(/[^a-zA-Z0-9\-_.]/g, '_');
  return sanitized.replace(/^\.+/g, '');
}
