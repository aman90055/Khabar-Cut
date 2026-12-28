import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AIService } from '@/lib/ai/service';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { generateEnglishSeoSlug } from '@/lib/seo/ai-slug';
import { isCleanEnglishSlug, sanitizeAsciiSlug } from '@/lib/seo/slug';
import { evaluateArticleSeo } from '@/lib/seo/rank-math';
import {
  enforceSeo100,
  isDevanagariDominant,
  type RelatedLinkCandidate,
} from '@/lib/seo/auto-optimizer';

const seoAiSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(260),
  content: z.string().max(80000).optional().default(''),
  excerpt: z.string().max(800).optional().default(''),
  slug: z.string().max(260).optional().default(''),
  categorySlug: z.string().max(80).optional().default('national'),
  featuredImageUrl: z.string().max(1000).optional().default(''),
  photoCredit: z.string().max(200).optional().default(''),
  focusKeyword: z.string().max(120).optional().default(''),
  tags: z.array(z.string().max(60)).max(25).optional().default([]),
});

async function findRealRelatedArticle(
  categorySlug: string,
  excludeSlug: string
): Promise<RelatedLinkCandidate | null> {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('articles')
      .select('title, slug, category:categories!category_id(slug)')
      .eq('status', 'PUBLISHED')
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
      .order('published_at', { ascending: false })
      .limit(12);

    const list = Array.isArray(data) ? data : [];
    const normalizedExclude = excludeSlug.trim().toLowerCase();

    const parsed = list
      .map((row) => {
        const cat = Array.isArray(row.category) ? row.category[0] : row.category;
        const cSlug = String(cat?.slug || 'national').trim();
        const aSlug = String(row.slug || '').trim();
        const aTitle = String(row.title || '').trim();
        if (!aSlug || !aTitle || aSlug.includes(' ')) return null;
        if (normalizedExclude && aSlug.toLowerCase() === normalizedExclude) return null;
        return { title: aTitle, href: `/${cSlug}/${aSlug}`, catSlug: cSlug };
      })
      .filter((x): x is { title: string; href: string; catSlug: string } => Boolean(x));

    if (parsed.length === 0) return null;
    const sameCat = parsed.find(
      (item) => item.catSlug.toLowerCase() === categorySlug.toLowerCase()
    );
    const chosen = sameCat || parsed[0];
    return { title: chosen.title, href: chosen.href };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    await requireStaff();

    const body = await request.json().catch(() => null);
    const parsed = seoAiSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid article title is required' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const {
      title,
      content,
      excerpt,
      slug,
      categorySlug,
      featuredImageUrl,
      photoCredit,
      focusKeyword,
      tags,
    } = parsed.data;

    // Baseline score before optimization
    const beforeAudit = evaluateArticleSeo({
      title,
      slug,
      excerpt,
      content,
      metaTitle: title,
      metaDescription: excerpt,
      focusKeyword,
      featuredImageUrl,
      photoCredit,
      tags,
    });

    const plainContent = content
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(p|h2|h3|li|blockquote)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 18000);

    const devArticle = isDevanagariDominant(`${title} ${plainContent.slice(0, 300)}`);
    const langInstruction = devArticle
      ? 'STRICT LANGUAGE RULE: The article is in HINDI (Devanagari). focusKeyword, metaTitle, metaDescription, excerpt, tags, and subheadings MUST ALL be in natural Hindi (Devanagari). ONLY "slug" must be lowercase English hyphenated words.'
      : 'STRICT LANGUAGE RULE: The article is in ENGLISH. focusKeyword, metaTitle, metaDescription, excerpt, tags, and subheadings must be in natural English.';

    const systemPrompt = `You are a Principal Google News & Rank Math 100/100 SEO Architect for Khabar Cut (Indian digital newsroom).
Read the ENTIRE news report carefully before optimizing. Never invent fake facts, quotes, or numbers.
${langInstruction}
Return ONLY raw valid JSON (no markdown fences, no commentary) with exact keys:
- "focusKeyword": string (2-3 word exact phrase that LITERALLY appears verbatim in BOTH the headline AND the first 100 words of the article body)
- "metaTitle": string (42-60 chars STRICT, high CTR news style, MUST include focusKeyword verbatim)
- "metaDescription": string (125-152 chars STRICT, compelling factual summary, MUST include focusKeyword verbatim)
- "excerpt": string (1-2 factual sentences summarizing the news, containing focusKeyword)
- "tags": string[] (5-7 concise searchable newsroom tags matching article language)
- "slug": string (5-8 lowercase ASCII English words separated by hyphens, <=62 chars, no slash)
- "subheadings": string[] (2 crisp factual H2 subheadings matching the actual sections of the report)
- "internalLinkSuggestions": string[] (2-3 relevant category paths like "/national", "/politics", "/jharkhand", "/bihar", "/uttar-pradesh", "/world", "/business", "/sports", "/technology")`;

    const userPrompt = `Category: ${categorySlug || 'national'}
Headline: ${title}
${focusKeyword ? `Existing Focus Keyword (replace if wrong language or missing from title/intro): ${focusKeyword}\n` : ''}Existing Excerpt: ${excerpt || 'None'}
Full Article Report (${beforeAudit.wordCount} words):
${plainContent || 'Draft headline only'}`;

    const [aiRes, fallbackSlugObj, relatedLink] = await Promise.all([
      AIService.generate(userPrompt, {
        model: 'gemini',
        temperature: 0.25,
        maxTokens: 1100,
        timeoutMs: 18000,
        systemInstruction: systemPrompt,
      }),
      generateEnglishSeoSlug(title),
      findRealRelatedArticle(categorySlug || 'national', slug),
    ]);

    let candMetaTitle = title;
    let candMetaDesc = excerpt || plainContent.slice(0, 160);
    let candKeyword = focusKeyword;
    let candExcerpt = excerpt;
    let candTags = [...tags];
    let resolvedSlug = isCleanEnglishSlug(slug, 65) ? slug : fallbackSlugObj.slug;
    let suggestedSubheadings: string[] = [];
    let internalLinkSuggestions = [`/${categorySlug || 'national'}`, '/trending'];

    if (aiRes.modelUsed !== 'gemini-fallback-failed' && aiRes.text) {
      try {
        const cleanJson = aiRes.text.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
        const jsonStart = cleanJson.indexOf('{');
        const jsonEnd = cleanJson.lastIndexOf('}');
        const objText =
          jsonStart !== -1 && jsonEnd > jsonStart
            ? cleanJson.slice(jsonStart, jsonEnd + 1)
            : cleanJson;
        const aiObj = JSON.parse(objText) as Record<string, unknown>;

        if (typeof aiObj.metaTitle === 'string' && aiObj.metaTitle.trim().length >= 10) {
          candMetaTitle = aiObj.metaTitle.trim();
        }
        if (typeof aiObj.metaDescription === 'string' && aiObj.metaDescription.trim().length >= 30) {
          candMetaDesc = aiObj.metaDescription.trim();
        }
        if (typeof aiObj.focusKeyword === 'string' && aiObj.focusKeyword.trim().length >= 2) {
          candKeyword = aiObj.focusKeyword.trim().slice(0, 80);
        }
        if (typeof aiObj.excerpt === 'string' && aiObj.excerpt.trim().length >= 25) {
          candExcerpt = aiObj.excerpt.trim().slice(0, 320);
        }
        if (Array.isArray(aiObj.tags)) {
          const cleanTags = aiObj.tags
            .map((t) => (typeof t === 'string' ? t.trim() : ''))
            .filter(Boolean)
            .slice(0, 8);
          if (cleanTags.length > 0) {
            candTags = Array.from(new Set([...tags, ...cleanTags])).slice(0, 8);
          }
        }
        if (typeof aiObj.slug === 'string') {
          const cand = sanitizeAsciiSlug(aiObj.slug, 62);
          if (isCleanEnglishSlug(cand, 65)) resolvedSlug = cand;
        }
        if (Array.isArray(aiObj.subheadings)) {
          suggestedSubheadings = aiObj.subheadings
            .map((h) => (typeof h === 'string' ? h.trim() : ''))
            .filter(Boolean)
            .slice(0, 3);
        }
        if (Array.isArray(aiObj.internalLinkSuggestions)) {
          const links = aiObj.internalLinkSuggestions
            .map((l) => (typeof l === 'string' ? l.trim() : ''))
            .filter((l) => l.startsWith('/'))
            .slice(0, 4);
          if (links.length > 0) internalLinkSuggestions = links;
        }
      } catch {
        // Safe deterministic fallback below
      }
    }

    // Ensure at least 5 tags when Gemini failed or returned few
    if (candTags.length < 3) {
      const seedWords = title
        .replace(/[:|।–—,"'()!?]/g, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 3)
        .slice(0, 5);
      candTags = Array.from(new Set([...candTags, ...seedWords, categorySlug || 'news'])).slice(0, 6);
    }

    // Hard deterministic Rank Math 100/100 enforcement pass
    const enforced = enforceSeo100({
      title,
      slug: resolvedSlug,
      categorySlug: categorySlug || 'national',
      excerpt: candExcerpt,
      content,
      metaTitle: candMetaTitle,
      metaDescription: candMetaDesc,
      focusKeyword: candKeyword,
      featuredImageUrl,
      photoCredit,
      tags: candTags,
      suggestedSubheadings,
      relatedLink,
    });

    const audit = evaluateArticleSeo({
      title,
      slug: resolvedSlug,
      excerpt: enforced.excerpt,
      content: enforced.content,
      metaTitle: enforced.metaTitle,
      metaDescription: enforced.metaDescription,
      focusKeyword: enforced.focusKeyword,
      featuredImageUrl,
      photoCredit: enforced.photoCredit,
      tags: enforced.tags,
    });

    const readabilityPoints = audit.checks
      .filter((c) => c.group === 'readability')
      .reduce((s, c) => s + c.points, 0);
    const readabilityMax = audit.checks
      .filter((c) => c.group === 'readability')
      .reduce((s, c) => s + c.maxPoints, 0);
    const readabilityScore =
      readabilityMax > 0 ? Math.round((readabilityPoints / readabilityMax) * 100) : 0;

    return NextResponse.json(
      {
        metaTitle: enforced.metaTitle,
        metaDescription: enforced.metaDescription,
        focusKeyword: enforced.focusKeyword,
        excerpt: enforced.excerpt,
        photoCredit: enforced.photoCredit,
        optimizedContent: enforced.content,
        keywords: enforced.tags.join(', '),
        tags: enforced.tags,
        slug: resolvedSlug,
        beforeScore: beforeAudit.score,
        seoScore: audit.score,
        passedCount: audit.passedCount,
        totalCount: audit.totalCount,
        grade: audit.grade,
        readabilityScore,
        checks: audit.checks,
        wordCount: audit.wordCount,
        appliedFixes: enforced.appliedFixes,
        remainingManualFixes: enforced.remainingManualFixes,
        internalLinkSuggestions,
        modelUsed: aiRes.modelUsed,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Server error');
  }
}
