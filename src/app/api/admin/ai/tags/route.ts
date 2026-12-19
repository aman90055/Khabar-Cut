import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { AIService } from '@/lib/ai/service';

const tagsRequestSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(260),
  excerpt: z.string().trim().max(600).optional().default(''),
  content: z.string().trim().max(4000).optional().default(''),
  category: z.string().trim().max(80).optional().default(''),
  existingTags: z.array(z.string().trim().max(40)).max(20).optional().default([]),
});

const STOP_WORDS = new Set([
  'और', 'का', 'की', 'के', 'में', 'से', 'पर', 'को', 'ने', 'है', 'हैं', 'था', 'थी', 'थे', 'गया', 'गई', 'गए',
  'हुआ', 'हुई', 'हुए', 'लिए', 'भी', 'तो', 'कि', 'यह', 'वह', 'अब', 'तक', 'बाद', 'साथ', 'नहीं', 'क्या', 'क्यों',
  'कैसे', 'कब', 'कहां', 'बड़ा', 'बड़ी', 'बड़े', 'किया', 'कर', 'करने', 'रहा', 'रही', 'रहे', 'हो', 'होगा', 'होगी',
  'दिया', 'दी', 'दिए', 'लिए', 'एक', 'दो', 'तीन', 'इस', 'उस', 'इन', 'उन', 'अपने', 'अपनी', 'ही', 'जो', 'जब',
  'कहा', 'बताया', 'बोले', 'सामने', 'आया', 'आई', 'आए', 'वाला', 'वाले', 'वाली', 'होता', 'होती', 'होते', 'जाएगा',
  'जानें', 'देखें', 'पढ़ें', 'ताजा', 'ताज़ा', 'खबर', 'खबरें', 'अपडेट', 'लाइव', 'वीडियो', 'फोटो', 'रिपोर्ट',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'after', 'over', 'into', 'about', 'under', 'amid',
  'news', 'live', 'latest', 'update', 'video', 'watch', 'read', 'know', 'why', 'how', 'what', 'when', 'where',
  'will', 'has', 'have', 'had', 'are', 'was', 'were', 'been', 'says', 'said', 'gets', 'got', 'here', 'more',
]);

function cleanTag(raw: string): string {
  return raw
    .replace(/^#+/, '')
    .replace(/["'`*•\-–—|।,:;!?()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
}

function dedupeTags(candidates: string[], existingTags: string[], limit = 8): string[] {
  const seen = new Set(existingTags.map((t) => cleanTag(t).toLowerCase()).filter(Boolean));
  const out: string[] = [];
  for (const raw of candidates) {
    const cleaned = cleanTag(raw);
    if (!cleaned || cleaned.length < 2) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    if (STOP_WORDS.has(key)) continue;
    if (/^\d+$/.test(key)) continue;
    if (cleaned.split(' ').length > 3) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= limit) break;
  }
  return out;
}

function extractFallbackTags(
  title: string,
  excerpt: string,
  content: string,
  category: string,
  existingTags: string[]
): string[] {
  const counts = new Map<string, { label: string; score: number }>();
  const addTokens = (text: string, weight: number) => {
    const normalized = text.replace(/[|।,.:;!?()"'""''—–\-_/\\#]/g, ' ');
    const tokens = normalized.split(/\s+/).filter((t) => t.length >= 2 && t.length <= 24);
    for (const token of tokens) {
      const key = token.toLowerCase();
      if (STOP_WORDS.has(key) || /^\d+$/.test(key)) continue;
      // Skip single-character-like Devanagari fragments
      if (!/[a-zA-Z0-9\u0900-\u097F]{2,}/.test(token)) continue;
      const prev = counts.get(key);
      if (prev) {
        prev.score += weight;
      } else {
        counts.set(key, { label: token, score: weight });
      }
    }
  };

  addTokens(title, 5);
  if (excerpt) addTokens(excerpt, 2);
  if (content) addTokens(content.slice(0, 1200), 1);

  const ranked = [...counts.values()]
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.label);

  const pool = category ? [category, ...ranked] : ranked;
  return dedupeTags(pool, existingTags, 8);
}

function parseAiTags(rawText: string): string[] {
  if (!rawText) return [];
  if (/gemini api key|not configured|sorry|cannot assist/i.test(rawText)) return [];
  const cleaned = rawText
    .replace(/```[a-z]*\s*/gi, '')
    .replace(/```/g, '')
    .trim();

  // Accept either JSON array or comma/newline separated list
  if (cleaned.startsWith('[')) {
    try {
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // fall through to delimiter split
    }
  }

  return cleaned
    .split(/[\n,|]+/)
    .map((s) => s.replace(/^\d+[\.\)]\s*/, '').trim())
    .filter(Boolean);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('tag-timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

export async function POST(request: Request) {
  try {
    await requireStaff();

    const body = await request.json().catch(() => null);
    const parsed = tagsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Headline title is required' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const { title, excerpt, content, category, existingTags } = parsed.data;
    const fallbackTags = extractFallbackTags(title, excerpt, content, category, existingTags);

    try {
      const prompt = [
        `Headline: ${title}`,
        category ? `Category: ${category}` : '',
        excerpt ? `Summary: ${excerpt}` : '',
        content ? `Body excerpt: ${content.slice(0, 700)}` : '',
        existingTags.length > 0 ? `Already added (do NOT repeat): ${existingTags.join(', ')}` : '',
        'Return 8 concise, SEO-relevant news tags separated by commas ONLY:',
      ]
        .filter(Boolean)
        .join('\n');

      const ai = await withTimeout(
        AIService.generate(prompt, {
          model: 'gemini',
          temperature: 0.25,
          maxTokens: 120,
          timeoutMs: 7000,
          systemInstruction:
            'You are a senior Hindi/Indian digital newsroom SEO editor for Khabar Cut. Suggest 8 high-value Google News & Discover tags (1 to 3 words each) based on the headline, category, and story. Keep the primary language matching the headline (Hindi entities in Devanagari when headline is Hindi, keep well-known English acronyms like BJP, IPL, ISRO, G20, RBI, UP). Include key people, places, organizations, and broad topic. NO hashtags (#), NO numbering, NO explanations. Output ONLY a single comma-separated line of tags.',
        }),
        8500
      );

      if (ai.modelUsed !== 'gemini-fallback-failed' && ai.text) {
        const aiCandidates = parseAiTags(ai.text);
        const tags = dedupeTags(aiCandidates, existingTags, 8);
        if (tags.length >= 3) {
          return NextResponse.json(
            { tags, source: 'ai' },
            { headers: { 'Cache-Control': 'no-store' } }
          );
        }
      }
    } catch (err) {
      console.warn('[Auto Tag Suggest] AI fallback used:', err instanceof Error ? err.message : '');
    }

    return NextResponse.json(
      { tags: fallbackTags, source: 'keyword' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to suggest tags');
  }
}
