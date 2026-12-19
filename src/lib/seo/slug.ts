export const MAX_SEO_SLUG_LENGTH = 72;

const ASCII_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NON_ASCII_PATTERN = /[^\x00-\x7F]/;

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const INDEPENDENT_VOWELS: Record<string, string> = {
  'अ': 'a',
  'आ': 'aa',
  'इ': 'i',
  'ई': 'i',
  'उ': 'u',
  'ऊ': 'u',
  'ऋ': 'ri',
  'ए': 'e',
  'ऐ': 'ai',
  'ओ': 'o',
  'औ': 'au',
  'ऑ': 'o',
  'ॲ': 'a',
  'ऍ': 'e',
};

const VOWEL_MATRAS: Record<string, string> = {
  'ा': 'a',
  'ि': 'i',
  'ी': 'i',
  'ु': 'u',
  'ू': 'u',
  'ृ': 'ri',
  'ॄ': 'ri',
  'े': 'e',
  'ै': 'ai',
  'ो': 'o',
  'ौ': 'au',
  'ॉ': 'o',
  'ॅ': 'e',
};

const CONSONANTS: Record<string, string> = {
  'क': 'k',
  'ख': 'kh',
  'ग': 'g',
  'घ': 'gh',
  'ङ': 'ng',
  'च': 'ch',
  'छ': 'chh',
  'ज': 'j',
  'झ': 'jh',
  'ञ': 'ny',
  'ट': 't',
  'ठ': 'th',
  'ड': 'd',
  'ढ': 'dh',
  'ण': 'n',
  'त': 't',
  'थ': 'th',
  'द': 'd',
  'ध': 'dh',
  'न': 'n',
  'प': 'p',
  'फ': 'ph',
  'ब': 'b',
  'भ': 'bh',
  'म': 'm',
  'य': 'y',
  'र': 'r',
  'ल': 'l',
  'ळ': 'l',
  'व': 'v',
  'श': 'sh',
  'ष': 'sh',
  'स': 's',
  'ह': 'h',
  // Precomposed nukta consonants
  'क़': 'q',
  'ख़': 'kh',
  'ग़': 'gh',
  'ज़': 'z',
  'ड़': 'r',
  'ढ़': 'rh',
  'फ़': 'f',
  'य़': 'y',
  '\u0958': 'q',
  '\u0959': 'kh',
  '\u095A': 'gh',
  '\u095B': 'z',
  '\u095C': 'r',
  '\u095D': 'rh',
  '\u095E': 'f',
  '\u095F': 'y',
};

const NUKTA = '\u093C';
const HALANT = '\u094D';
const ANUSVARA = '\u0902';
const CHANDRABINDU = '\u0901';
const VISARGA = '\u0903';

const NUKTA_OVERRIDES: Record<string, string> = {
  'क': 'q',
  'ख': 'kh',
  'ग': 'gh',
  'ज': 'z',
  'ड': 'r',
  'ढ': 'rh',
  'फ': 'f',
  'य': 'y',
};

const MODIFIER_CHARS = new Set([
  ...Object.keys(VOWEL_MATRAS),
  HALANT,
  ANUSVARA,
  CHANDRABINDU,
  VISARGA,
  NUKTA,
]);

export function containsNonAscii(text: string): boolean {
  return NON_ASCII_PATTERN.test(text);
}

export function isCleanEnglishSlug(slug: string, maxLength = 90): boolean {
  const trimmed = slug.trim();
  return (
    trimmed.length >= 3 &&
    trimmed.length <= maxLength &&
    ASCII_SLUG_PATTERN.test(trimmed)
  );
}

/**
 * Truncates on a clean hyphen word boundary so URLs never end in clipped fragments.
 */
function truncateAtWordBoundary(slug: string, maxLength: number): string {
  if (slug.length <= maxLength) return slug;
  const sliced = slug.slice(0, maxLength);
  const lastHyphen = sliced.lastIndexOf('-');
  if (lastHyphen >= Math.min(20, Math.floor(maxLength / 2))) {
    return sliced.slice(0, lastHyphen).replace(/-+$/g, '');
  }
  return sliced.replace(/-+$/g, '');
}

/**
 * Normalizes any ASCII text into a clean lowercase hyphenated SEO slug.
 */
export function sanitizeAsciiSlug(raw: string, maxLength = MAX_SEO_SLUG_LENGTH): string {
  const normalized = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['"`’‘“”]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  return truncateAtWordBoundary(normalized, maxLength);
}

/**
 * Deterministic Devanagari-to-Latin transliteration for instant slugs & AI fallback.
 * Properly handles vowel matras (\p{M}), nukta, halant, anusvara, and Devanagari digits.
 */
export function transliterateHindiToAsciiSlug(
  input: string,
  maxLength = MAX_SEO_SLUG_LENGTH
): string {
  const text = input.normalize('NFC');
  let out = '';

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
      continue;
    }

    if (ch === '।' || ch === '॥' || ch === '–' || ch === '—') {
      out += ' ';
      continue;
    }

    if (INDEPENDENT_VOWELS[ch]) {
      out += INDEPENDENT_VOWELS[ch];
      continue;
    }

    if (VOWEL_MATRAS[ch]) {
      out += VOWEL_MATRAS[ch];
      continue;
    }

    if (ch === ANUSVARA || ch === CHANDRABINDU) {
      out += 'n';
      continue;
    }

    if (ch === VISARGA) {
      out += 'h';
      continue;
    }

    if (ch === HALANT || ch === NUKTA) {
      continue;
    }

    if (CONSONANTS[ch]) {
      let base = CONSONANTS[ch];
      let nextIdx = i + 1;

      if (text[nextIdx] === NUKTA) {
        if (NUKTA_OVERRIDES[ch]) base = NUKTA_OVERRIDES[ch];
        i = nextIdx;
        nextIdx = i + 1;
      }

      out += base;

      const nextCh = text[nextIdx];
      // Add inherent 'a' only when followed by another consonant or nasal/visarga modifier,
      // avoiding trailing schwas at the end of words or before explicit vowel matras / halant.
      if (
        nextCh &&
        nextCh !== HALANT &&
        !VOWEL_MATRAS[nextCh] &&
        (CONSONANTS[nextCh] ||
          nextCh === ANUSVARA ||
          nextCh === CHANDRABINDU ||
          nextCh === VISARGA)
      ) {
        out += 'a';
      }
      continue;
    }

    // Preserve ASCII characters and separators as-is
    if (/[\x00-\x7F]/.test(ch)) {
      out += ch;
    } else if (!MODIFIER_CHARS.has(ch)) {
      out += ' ';
    }
  }

  return sanitizeAsciiSlug(out, maxLength);
}

/**
 * Instant, deterministic SEO-safe ASCII slug from any Hindi or English headline.
 */
export function buildFallbackSeoSlug(
  title: string,
  maxLength = MAX_SEO_SLUG_LENGTH
): string {
  const trimmed = title.trim();
  if (!trimmed) return '';
  const candidate = containsNonAscii(trimmed)
    ? transliterateHindiToAsciiSlug(trimmed, maxLength)
    : sanitizeAsciiSlug(trimmed, maxLength);
  return candidate;
}
