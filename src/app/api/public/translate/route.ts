import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';

export const dynamic = 'force-dynamic';

const translateSchema = z.object({
  target: z.enum(['en', 'hi']).default('en'),
  texts: z.array(z.string().min(1).max(1200)).min(1).max(45),
});

const translateLimiter = new RateLimiter({
  maxTokens: 25,
  refillRate: 15,
  refillIntervalMs: 60_000,
});

const GEMINI_MODEL_CHAIN = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest'] as const;
const MAX_CACHE_ENTRIES = 5000;
const KEY_CACHE_TTL_MS = 5 * 60 * 1000;

const g = globalThis as unknown as {
  __kcTranslateCache?: Map<string, string>;
  __kcGeminiKeyCache?: { key: string | null; expiresAt: number };
};

function getCache(): Map<string, string> {
  if (!g.__kcTranslateCache) {
    g.__kcTranslateCache = new Map<string, string>();
  }
  return g.__kcTranslateCache;
}

function setCached(cacheKey: string, value: string) {
  const cache = getCache();
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = cache.keys().next().value;
    if (firstKey !== undefined) cache.delete(firstKey);
  }
  cache.set(cacheKey, value);
}

async function getGeminiKey(): Promise<string | null> {
  const now = Date.now();
  if (g.__kcGeminiKeyCache && g.__kcGeminiKeyCache.expiresAt > now) {
    return g.__kcGeminiKeyCache.key;
  }

  let resolved: string | null = null;
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('settings')
      .select('value')
      .eq('key', 'gemini_api_key')
      .is('deleted_at', null)
      .maybeSingle();
    const val = typeof data?.value === 'string' ? data.value.trim() : '';
    if (val && val !== '••••••••') resolved = val;
  } catch {
    // Fallback to env below
  }

  if (!resolved) {
    resolved = process.env.GEMINI_API_KEY?.trim() || null;
  }

  g.__kcGeminiKeyCache = { key: resolved, expiresAt: now + KEY_CACHE_TTL_MS };
  return resolved;
}

function extractJsonArray(raw: string): string[] | null {
  const trimmed = raw.trim();
  const tryParse = (candidate: string): string[] | null => {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) {
        return parsed as string[];
      }
      if (
        parsed &&
        typeof parsed === 'object' &&
        'translations' in parsed &&
        Array.isArray((parsed as { translations?: unknown }).translations) &&
        (parsed as { translations: unknown[] }).translations.every((i) => typeof i === 'string')
      ) {
        return (parsed as { translations: string[] }).translations;
      }
    } catch {
      return null;
    }
    return null;
  };

  const direct = tryParse(trimmed);
  if (direct) return direct;

  const fenced = trimmed.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const fromFence = tryParse(fenced);
  if (fromFence) return fromFence;

  const start = trimmed.indexOf('[');
  const end = trimmed.lastIndexOf(']');
  if (start >= 0 && end > start) {
    return tryParse(trimmed.slice(start, end + 1));
  }
  return null;
}

async function translateBatchWithGemini(
  items: string[],
  target: 'en' | 'hi',
  apiKey: string
): Promise<string[] | null> {
  const targetLang = target === 'en' ? 'clear, natural Indian journalistic English' : 'natural Hindi (Devanagari)';
  const prompt = [
    `Translate every string in the JSON array below into ${targetLang}.`,
    'Rules:',
    '- Preserve exact array length and item order.',
    '- Keep numbers, currency symbols, brand names (Khabar Cut, G20, RBI, IPL, PM Modi, etc.), acronyms, and punctuation accurate.',
    '- Do NOT add commentary or extra items. Return ONLY a valid JSON array of translated strings.',
    '',
    JSON.stringify(items),
  ].join('\n');

  for (const modelName of GEMINI_MODEL_CHAIN) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18_000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 4096,
              responseMimeType: 'application/json',
            },
          }),
          signal: controller.signal,
        }
      );

      if (!res.ok) {
        if (res.status === 404 || res.status === 429 || res.status >= 500) continue;
        return null;
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const rawText = (data.candidates?.[0]?.content?.parts || [])
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text)
        .join('')
        .trim();

      const arr = extractJsonArray(rawText);
      if (arr && arr.length === items.length) {
        return arr;
      }
    } catch {
      continue;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = translateLimiter.consume(`tr:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many translation requests' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 30) } }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = translateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid translation payload' }, { status: 400 });
    }

    const { texts, target } = parsed.data;
    const cache = getCache();
    const translations: Record<string, string> = {};
    const uncached: string[] = [];
    const seenUncached = new Set<string>();

    for (const raw of texts) {
      const key = `${target}:${raw}`;
      const hit = cache.get(key);
      if (hit !== undefined) {
        translations[raw] = hit;
      } else if (!seenUncached.has(raw)) {
        seenUncached.add(raw);
        uncached.push(raw);
      }
    }

    if (uncached.length > 0) {
      const apiKey = await getGeminiKey();
      if (!apiKey) {
        return NextResponse.json(
          { translations, warning: 'Translation key unavailable' },
          { status: 200 }
        );
      }

      const translatedList = await translateBatchWithGemini(uncached, target, apiKey);
      if (translatedList) {
        uncached.forEach((src, i) => {
          const out = (translatedList[i] || src).trim() || src;
          translations[src] = out;
          setCached(`${target}:${src}`, out);
        });
      }
    }

    return NextResponse.json(
      { translations },
      { headers: { 'Cache-Control': 'public, max-age=300' } }
    );
  } catch (err: unknown) {
    console.error('[Public Translate Error]:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ translations: {} }, { status: 200 });
  }
}
