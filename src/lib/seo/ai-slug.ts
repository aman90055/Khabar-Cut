import { AIService } from '@/lib/ai/service';
import {
  buildFallbackSeoSlug,
  isCleanEnglishSlug,
  MAX_SEO_SLUG_LENGTH,
  sanitizeAsciiSlug,
} from '@/lib/seo/slug';

export interface GeneratedSeoSlug {
  slug: string;
  source: 'ai' | 'transliteration';
}

const MAX_CACHE_ENTRIES = 500;
const slugCache = new Map<string, GeneratedSeoSlug>();

function setCache(key: string, value: GeneratedSeoSlug) {
  if (slugCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = slugCache.keys().next().value;
    if (oldestKey) slugCache.delete(oldestKey);
  }
  slugCache.set(key, value);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('slug-timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function extractCandidateSlug(rawText: string, maxLength: number): string {
  const firstLine = rawText
    .replace(/```[a-z]*\s*/gi, '')
    .replace(/```/g, '')
    .trim()
    .split(/\r?\n/)[0]
    ?.trim() || '';

  // Reject likely prose error messages or multi-sentence replies
  if (!firstLine || firstLine.length > 140) return '';
  if (/gemini api key|not configured|error|sorry|cannot/i.test(firstLine)) return '';

  const cleaned = sanitizeAsciiSlug(firstLine, maxLength);
  if (!isCleanEnglishSlug(cleaned, maxLength)) return '';

  const wordCount = cleaned.split('-').length;
  if (wordCount < 2 || wordCount > 12) return '';

  return cleaned;
}

/**
 * Generates a short, lowercase English Google News SEO slug from a Hindi or English headline.
 * Uses Gemini (fast lite model) with strict timeout & LRU cache, and falls back deterministically
 * to accurate Devanagari-to-Latin transliteration if AI is unavailable.
 */
async function translateHindiToEnglishFallback(
  text: string,
  maxLength: number
): Promise<string> {
  try {
    const url =
      `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=${encodeURIComponent(text)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) return '';
      const data = (await res.json()) as unknown;
      if (!Array.isArray(data) || !Array.isArray(data[0])) return '';
      const translated = data[0]
        .map((chunk: unknown) => (Array.isArray(chunk) && typeof chunk[0] === 'string' ? chunk[0] : ''))
        .join('')
        .trim();
      if (!translated) return '';
      const cleaned = sanitizeAsciiSlug(translated, maxLength);
      return isCleanEnglishSlug(cleaned, maxLength) ? cleaned : '';
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return '';
  }
}

export async function generateEnglishSeoSlug(
  title: string,
  options: { maxLength?: number } = {}
): Promise<GeneratedSeoSlug> {
  const maxLength = Math.min(80, Math.max(24, options.maxLength ?? MAX_SEO_SLUG_LENGTH));
  const cleanTitle = title.trim().slice(0, 240);
  if (!cleanTitle) {
    return { slug: `news-${Date.now().toString(36)}`, source: 'transliteration' };
  }

  const cacheKey = `${maxLength}:${cleanTitle.toLowerCase()}`;
  const cached = slugCache.get(cacheKey);
  if (cached) return cached;

  const fallback = buildFallbackSeoSlug(cleanTitle, maxLength) || `news-${Date.now().toString(36)}`;

  try {
    const res = await withTimeout(
      AIService.generate(
        `Headline: ${cleanTitle}\nReturn ONLY the SEO URL slug:`,
        {
          model: 'gemini',
          temperature: 0.2,
          maxTokens: 48,
          timeoutMs: 7000,
          systemInstruction:
            'You are a Google News SEO editor for Khabar Cut (an Indian news website). Translate or rewrite the given Hindi or English news headline into ONE short, clean, lowercase English URL slug using only a-z, 0-9, and hyphens (-). Rules: 5 to 9 meaningful words, maximum 65 characters, keep key names/places/numbers, drop filler words, no quotes, no prefix slash, no markdown, no explanation. Output ONLY the slug.',
        }
      ),
      8500
    );

    if (res.modelUsed !== 'gemini-fallback-failed' && res.text) {
      const candidate = extractCandidateSlug(res.text, maxLength);
      if (candidate) {
        const result: GeneratedSeoSlug = { slug: candidate, source: 'ai' };
        setCache(cacheKey, result);
        return result;
      }
    }
  } catch (err) {
    console.warn('[SEO Slug] AI generation failed, trying free translate fallback:', err instanceof Error ? err.message : '');
  }

  // Fast zero-key Hindi -> English translation fallback so slugs stay real English even if Gemini fails
  const translatedSlug = await translateHindiToEnglishFallback(cleanTitle, maxLength);
  if (translatedSlug) {
    const result: GeneratedSeoSlug = { slug: translatedSlug, source: 'ai' };
    setCache(cacheKey, result);
    return result;
  }

  const fallbackResult: GeneratedSeoSlug = { slug: fallback, source: 'transliteration' };
  return fallbackResult;
}
