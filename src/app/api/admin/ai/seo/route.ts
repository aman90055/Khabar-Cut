import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AIService } from '@/lib/ai/service';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { generateEnglishSeoSlug } from '@/lib/seo/ai-slug';
import { isCleanEnglishSlug, sanitizeAsciiSlug } from '@/lib/seo/slug';
import { evaluateArticleSeo } from '@/lib/seo/rank-math';

const seoAiSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(240),
  content: z.string().max(40000).optional().default(''),
  excerpt: z.string().max(600).optional().default(''),
  slug: z.string().max(240).optional().default(''),
  featuredImageUrl: z.string().max(1000).optional().default(''),
  photoCredit: z.string().max(200).optional().default(''),
  focusKeyword: z.string().max(100).optional().default(''),
  tags: z.array(z.string().max(60)).max(20).optional().default([]),
});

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

    const { title, content, excerpt, slug, featuredImageUrl, photoCredit, focusKeyword, tags } =
      parsed.data;

    const plainContent = content
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 3500);

    const systemPrompt = `You are a Principal Google News SEO Architect for Khabar Cut (an Indian Hindi & English newsroom).
Return ONLY raw valid JSON (no markdown fences, no commentary) with exact keys:
- "metaTitle": string (35-60 chars, matching headline language, MUST include focusKeyword)
- "metaDescription": string (120-155 chars, matching headline language, engaging summary, MUST include focusKeyword)
- "focusKeyword": string (2-4 words main searchable keyword phrase present naturally in headline/body, matching headline language)
- "tags": string[] (5 relevant concise tags matching article language)
- "slug": string (5-9 lowercase English words separated by hyphens, <=65 chars, no slash)
- "internalLinkSuggestions": string[] (2-3 relevant category paths like "/national", "/world", "/business", "/sports", "/politics", "/jharkhand", "/bihar", "/uttar-pradesh", "/technology", "/security")`;

    const userPrompt = `Headline: ${title}
${focusKeyword ? `Existing Focus Keyword (keep or refine): ${focusKeyword}\n` : ''}Excerpt: ${excerpt || 'None'}
Article Content: ${plainContent || 'Draft headline only'}`;

    const aiRes = await AIService.generate(userPrompt, {
      model: 'gemini',
      temperature: 0.3,
      maxTokens: 600,
      timeoutMs: 12000,
      systemInstruction: systemPrompt,
    });

    const fallbackSlugObj = await generateEnglishSeoSlug(title);

    let metaTitle = title.slice(0, 62);
    let metaDescription = (excerpt || plainContent || title).slice(0, 155);
    let resolvedKeyword = focusKeyword || title.split(/\s+/).slice(0, 3).join(' ').slice(0, 60);
    let resolvedTags = tags.length > 0 ? tags : [];
    let resolvedSlug = isCleanEnglishSlug(slug, 72) ? slug : fallbackSlugObj.slug;
    let internalLinkSuggestions = ['/national', '/trending'];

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
          metaTitle = aiObj.metaTitle.trim().slice(0, 70);
        }
        if (typeof aiObj.metaDescription === 'string' && aiObj.metaDescription.trim().length >= 30) {
          metaDescription = aiObj.metaDescription.trim().slice(0, 165);
        }
        if (typeof aiObj.focusKeyword === 'string' && aiObj.focusKeyword.trim().length >= 2) {
          resolvedKeyword = aiObj.focusKeyword.trim().slice(0, 80);
        }
        if (Array.isArray(aiObj.tags)) {
          const cleanTags = aiObj.tags
            .map((t) => (typeof t === 'string' ? t.trim() : ''))
            .filter(Boolean)
            .slice(0, 8);
          if (cleanTags.length > 0) resolvedTags = cleanTags;
        }
        if (typeof aiObj.slug === 'string') {
          const cand = sanitizeAsciiSlug(aiObj.slug, 72);
          if (isCleanEnglishSlug(cand, 72)) resolvedSlug = cand;
        }
        if (Array.isArray(aiObj.internalLinkSuggestions)) {
          const links = aiObj.internalLinkSuggestions
            .map((l) => (typeof l === 'string' ? l.trim() : ''))
            .filter((l) => l.startsWith('/'))
            .slice(0, 4);
          if (links.length > 0) internalLinkSuggestions = links;
        }
      } catch {
        // Keep safe deterministic fallback values
      }
    }

    // Real deterministic Rank Math evaluation (no hardcoded scores!)
    const audit = evaluateArticleSeo({
      title,
      slug: resolvedSlug,
      excerpt: excerpt || metaDescription,
      content,
      metaTitle,
      metaDescription,
      focusKeyword: resolvedKeyword,
      featuredImageUrl,
      photoCredit,
      tags: resolvedTags,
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
        metaTitle,
        metaDescription,
        focusKeyword: resolvedKeyword,
        keywords: resolvedTags.join(', '),
        tags: resolvedTags,
        slug: resolvedSlug,
        seoScore: audit.score,
        grade: audit.grade,
        readabilityScore,
        checks: audit.checks,
        wordCount: audit.wordCount,
        internalLinkSuggestions,
        modelUsed: aiRes.modelUsed,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Server error');
  }
}
