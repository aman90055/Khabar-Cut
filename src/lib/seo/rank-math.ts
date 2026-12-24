import { containsNonAscii, isCleanEnglishSlug, MAX_SEO_SLUG_LENGTH } from '@/lib/seo/slug';

export type SeoGrade = 'good' | 'fair' | 'poor';
export type SeoCheckStatus = 'pass' | 'warn' | 'fail';
export type SeoCheckGroup = 'basic' | 'additional' | 'readability';

export interface SeoCheckItem {
  id: string;
  group: SeoCheckGroup;
  label: string;
  detail: string;
  points: number;
  maxPoints: number;
  status: SeoCheckStatus;
}

export interface SeoAuditInput {
  title: string;
  slug: string;
  excerpt?: string | null;
  content?: unknown;
  metaTitle?: string | null;
  metaDescription?: string | null;
  focusKeyword?: string | null;
  featuredImageUrl?: string | null;
  photoCredit?: string | null;
  tags?: string[] | null;
  siteHost?: string;
}

export interface SeoAuditResult {
  score: number;
  maxScore: number;
  grade: SeoGrade;
  passedCount: number;
  totalCount: number;
  wordCount: number;
  readingTime: number;
  headingCount: number;
  paragraphCount: number;
  maxParagraphWords: number;
  keywordMatches: number;
  keywordDensity: number;
  hasInternalLink: boolean;
  hasExternalLink: boolean;
  checks: SeoCheckItem[];
}

function extractHtmlFromContent(content: unknown): string {
  if (!content) return '';
  if (typeof content === 'string') return content;
  if (typeof content === 'object') {
    const obj = content as { blocks?: Array<{ type?: string; data?: { text?: string; items?: string[]; level?: number } }> };
    if (Array.isArray(obj.blocks)) {
      return obj.blocks
        .map((blk) => {
          if (!blk || typeof blk !== 'object') return '';
          if (blk.type === 'header' && blk.data?.text) {
            const lvl = blk.data.level === 3 ? 'h3' : 'h2';
            return `<${lvl}>${blk.data.text}</${lvl}>`;
          }
          if (blk.type === 'list' && Array.isArray(blk.data?.items)) {
            return `<ul>${blk.data.items.map((it) => `<li>${String(it)}</li>`).join('')}</ul>`;
          }
          if (blk.data?.text) return `<p>${blk.data.text}</p>`;
          return '';
        })
        .join('\n');
    }
  }
  return '';
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h1|h2|h3|h4|h5|h6|li|blockquote|div)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeForMatch(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2010-\u2015-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countOccurrences(haystack: string, needle: string): number {
  const cleanNeedle = normalizeForMatch(needle);
  if (!cleanNeedle) return 0;
  const normHaystack = normalizeForMatch(haystack);
  const re = new RegExp(escapeRegex(cleanNeedle), 'gi');
  const matches = normHaystack.match(re);
  return matches ? matches.length : 0;
}

function normalizeHost(siteHost?: string): string {
  return (siteHost || 'khabarcut.in').replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
}

/**
 * Deterministic Rank Math–style SEO scoring engine (0–100) tuned for Hindi & English newsrooms.
 * Works identically on client (live editor feedback) and server (API & site-wide SEO audit).
 */
export function evaluateArticleSeo(input: SeoAuditInput): SeoAuditResult {
  const title = (input.title || '').trim();
  const slug = (input.slug || '').trim();
  const excerpt = (input.excerpt || '').trim();
  const metaTitle = (input.metaTitle || '').trim();
  const metaDescription = (input.metaDescription || '').trim();
  const focusKeyword = (input.focusKeyword || '').trim();
  const featuredImageUrl = (input.featuredImageUrl || '').trim();
  const photoCredit = (input.photoCredit || '').trim();
  const tags = (input.tags || []).map((t) => String(t).trim()).filter(Boolean);
  const host = normalizeHost(input.siteHost);

  const html = extractHtmlFromContent(input.content);
  const plain = htmlToPlainText(html);
  const words = plain ? plain.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));
  const introText = words.slice(0, 100).join(' ');

  const headingMatches = html.match(/<h[23][^>]*>[\s\S]*?<\/h[23]>/gi) || [];
  const headingCount = headingMatches.length;

  const paragraphBlocks = plain
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const paragraphCount = paragraphBlocks.length;
  const maxParagraphWords = paragraphBlocks.reduce(
    (max, p) => Math.max(max, countWords(p)),
    0
  );

  // Links detection
  const hrefMatches = Array.from(html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)).map((m) => m[1]);
  let hasInternalLink = false;
  let hasExternalLink = false;
  for (const href of hrefMatches) {
    const trimmed = href.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('mailto:') || trimmed.startsWith('tel:')) {
      continue;
    }
    if (trimmed.startsWith('/')) {
      hasInternalLink = true;
      continue;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.hostname.toLowerCase() === host || parsed.hostname.toLowerCase().endsWith(`.${host}`)) {
        hasInternalLink = true;
      } else if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        hasExternalLink = true;
      }
    } catch {
      // Ignore malformed href
    }
  }

  // Keyword metrics (supports NFC Hindi normalization, hyphen/space flexibility & primary comma-separated keyword)
  const primaryFocusKeyword = focusKeyword.split(',')[0]?.trim() || focusKeyword;
  const kwLower = normalizeForMatch(primaryFocusKeyword);
  const hasKw = kwLower.length >= 2;
  const titleForSeo = metaTitle || title;
  const descForSeo = metaDescription || excerpt;
  const normTitle = normalizeForMatch(title);
  const normMetaTitle = normalizeForMatch(metaTitle);
  const normMetaDesc = normalizeForMatch(metaDescription);
  const normExcerpt = normalizeForMatch(excerpt);
  const normIntro = normalizeForMatch(introText);
  const keywordMatches = hasKw ? countOccurrences(plain, kwLower) : 0;
  const kwWordCount = hasKw ? countWords(kwLower) : 0;
  const keywordDensity =
    hasKw && wordCount > 0
      ? Math.round(((keywordMatches * Math.max(1, kwWordCount)) / wordCount) * 1000) / 10
      : 0;

  const checks: SeoCheckItem[] = [];

  // ── Basic SEO (55 pts) ───────────────────────────────────────────
  checks.push({
    id: 'focus_keyword_set',
    group: 'basic',
    label: 'Focus Keyword सेट है',
    detail: hasKw
      ? `मुख्य कीवर्ड: "${focusKeyword}"`
      : 'एक मुख्य कीवर्ड (जैसे: "झारखंड बजट 2026" या "Ranchi weather") जोड़ें।',
    points: hasKw ? 5 : 0,
    maxPoints: 5,
    status: hasKw ? 'pass' : 'fail',
  });

  const kwInHeadline =
    hasKw && (normTitle.includes(kwLower) || normMetaTitle.includes(kwLower));
  checks.push({
    id: 'keyword_in_title',
    group: 'basic',
    label: 'Title / Meta Title में Focus Keyword',
    detail: !hasKw
      ? 'पहले Focus Keyword सेट करें।'
      : kwInHeadline
        ? 'शानदार! कीवर्ड हेडलाइन / SEO Title में मौजूद है।'
        : 'बेहतर CTR और रैंकिंग के लिए कीवर्ड को Title या Meta Title में शामिल करें।',
    points: kwInHeadline ? 12 : 0,
    maxPoints: 12,
    status: kwInHeadline ? 'pass' : hasKw ? 'fail' : 'warn',
  });

  const kwInMetaDesc = hasKw && normMetaDesc.includes(kwLower);
  const kwInExcerpt = !kwInMetaDesc && hasKw && normExcerpt.includes(kwLower);
  checks.push({
    id: 'keyword_in_meta_desc',
    group: 'basic',
    label: 'Meta Description में Focus Keyword',
    detail: !hasKw
      ? 'पहले Focus Keyword सेट करें।'
      : kwInMetaDesc
        ? 'कीवर्ड Meta Description में सही से मौजूद है।'
        : kwInExcerpt
          ? 'कीवर्ड Excerpt में मिला — अलग Meta Description लिखने पर पूरे अंक मिलेंगे।'
          : 'Google स्निपेट में बोल्ड दिखने के लिए Meta Description में कीवर्ड जोड़ें।',
    points: kwInMetaDesc ? 10 : kwInExcerpt ? 5 : 0,
    maxPoints: 10,
    status: kwInMetaDesc ? 'pass' : kwInExcerpt ? 'warn' : 'fail',
  });

  const kwInIntro = hasKw && normIntro.includes(kwLower);
  checks.push({
    id: 'keyword_in_intro',
    group: 'basic',
    label: 'पहले 100 शब्दों में Focus Keyword',
    detail: !hasKw
      ? 'पहले Focus Keyword सेट करें।'
      : kwInIntro
        ? 'खबर की शुरुआत में मुख्य कीवर्ड मौजूद है।'
        : 'पहले पैराग्राफ़ (शुरुआती 100 शब्दों) में कीवर्ड लाएं।',
    points: kwInIntro ? 10 : 0,
    maxPoints: 10,
    status: kwInIntro ? 'pass' : 'fail',
  });

  let densityPoints = 0;
  let densityStatus: SeoCheckStatus = 'fail';
  let densityDetail = 'पहले Focus Keyword सेट करें।';
  if (hasKw) {
    if (keywordMatches === 0) {
      densityPoints = 0;
      densityStatus = 'fail';
      densityDetail = 'खबर की मुख्य बॉडी में Focus Keyword नहीं मिला।';
    } else if (keywordDensity <= 3.5) {
      densityPoints = 8;
      densityStatus = 'pass';
      densityDetail = `संतुलित उपयोग: ${keywordMatches} बार (${keywordDensity}% density).`;
    } else {
      densityPoints = 4;
      densityStatus = 'warn';
      densityDetail = `कीवर्ड बहुत ज़्यादा (${keywordMatches} बार, ${keywordDensity}%) — थोड़ा स्वाभाविक करें (≤3.5%)।`;
    }
  }
  checks.push({
    id: 'keyword_density',
    group: 'basic',
    label: 'Body में Keyword Density संतुलित है',
    detail: densityDetail,
    points: densityPoints,
    maxPoints: 8,
    status: densityStatus,
  });

  const slugClean = isCleanEnglishSlug(slug, MAX_SEO_SLUG_LENGTH);
  const slugAsciiOnly = Boolean(slug) && !containsNonAscii(slug);
  checks.push({
    id: 'clean_english_slug',
    group: 'basic',
    label: 'Clean English SEO URL Slug',
    detail: slugClean
      ? `परफ़ेक्ट! छोटा व साफ़ इंग्लिश URL (${slug.length} अक्षर)`
      : slugAsciiOnly
        ? `ASCII स्लग है पर लंबा (${slug.length} अक्षर) — ≤${MAX_SEO_SLUG_LENGTH} अक्षर रखें।`
        : 'हिंदी या टूटा हुआ URL मिला — "AI English Slug" से साफ़ इंग्लिश URL बनाएं।',
    points: slugClean ? 10 : slugAsciiOnly ? 4 : 0,
    maxPoints: 10,
    status: slugClean ? 'pass' : slugAsciiOnly ? 'warn' : 'fail',
  });

  // ── Additional SEO (30 pts) ──────────────────────────────────────
  const titleLen = titleForSeo.length;
  const titleOptimal = titleLen >= 35 && titleLen <= 65;
  const titleAcceptable = titleLen >= 20 && titleLen <= 80;
  checks.push({
    id: 'meta_title_length',
    group: 'additional',
    label: 'SEO Title लंबाई (35–65 अक्षर)',
    detail: titleOptimal
      ? `सही लंबाई: ${titleLen} अक्षर (Google में पूरा दिखेगा)।`
      : `अभी ${titleLen} अक्षर — Google के लिए 35–65 अक्षर आदर्श हैं।`,
    points: titleOptimal ? 6 : titleAcceptable ? 3 : 0,
    maxPoints: 6,
    status: titleOptimal ? 'pass' : titleAcceptable ? 'warn' : 'fail',
  });

  const descLen = descForSeo.length;
  const descOptimal = descLen >= 110 && descLen <= 160;
  const descAcceptable = descLen >= 70 && descLen <= 185;
  checks.push({
    id: 'meta_desc_length',
    group: 'additional',
    label: 'Meta Description लंबाई (110–160 अक्षर)',
    detail: descOptimal
      ? `आदर्श लंबाई: ${descLen} अक्षर।`
      : descLen === 0
        ? 'Meta Description या Excerpt खाली है।'
        : `अभी ${descLen} अक्षर — 110–160 अक्षर रखने पर पूरा स्निपेट दिखता है।`,
    points: descOptimal ? 6 : descAcceptable ? 3 : 0,
    maxPoints: 6,
    status: descOptimal ? 'pass' : descAcceptable ? 'warn' : 'fail',
  });

  const hasImg = /^https?:\/\//i.test(featuredImageUrl) || featuredImageUrl.startsWith('/');
  checks.push({
    id: 'featured_image',
    group: 'additional',
    label: 'Featured Image जुड़ी है',
    detail: hasImg
      ? 'Google Discover और सोशल शेयर थंबनेल तैयार है।'
      : 'Google Discover व WhatsApp प्रीव्यू के लिए 16:9 Featured Image जोड़ें।',
    points: hasImg ? 6 : 0,
    maxPoints: 6,
    status: hasImg ? 'pass' : 'fail',
  });

  checks.push({
    id: 'photo_credit_or_alt',
    group: 'additional',
    label: 'Photo Credit / Source सेट है',
    detail: photoCredit
      ? `क्रेडिट सेट है: ${photoCredit}`
      : 'सटीक सोर्स क्रेडिट (जैसे PTI, ANI, Khabar Cut) जोड़ना पत्रकारिता भरोसे के लिए बेहतर है।',
    points: photoCredit ? 3 : 0,
    maxPoints: 3,
    status: photoCredit ? 'pass' : 'warn',
  });

  const tagPts = tags.length >= 3 ? 4 : tags.length > 0 ? 2 : 0;
  checks.push({
    id: 'tags_count',
    group: 'additional',
    label: 'SEO Tags (NewsArticle JSON-LD keywords)',
    detail:
      tags.length >= 3
        ? `${tags.length} टैग्स जुड़े हैं (Google Schema में सुरक्षित)।`
        : tags.length > 0
          ? `${tags.length} टैग जुड़ा है — कम से कम 3 प्रासंगिक टैग जोड़ें।`
          : 'कम से कम 3 टैग जोड़ें (पेज पर नहीं दिखते, केवल Google Schema के लिए)।',
    points: tagPts,
    maxPoints: 4,
    status: tagPts === 4 ? 'pass' : tagPts > 0 ? 'warn' : 'fail',
  });

  const linkPts = hasInternalLink ? 5 : hasExternalLink ? 3 : 0;
  checks.push({
    id: 'links_present',
    group: 'additional',
    label: 'Internal / Source लिंक मौजूद हैं',
    detail: hasInternalLink && hasExternalLink
      ? 'Internal और External दोनों लिंक मौजूद हैं।'
      : hasInternalLink
        ? 'Internal लिंक मौजूद है (अथॉरिटी पास होती है)।'
        : hasExternalLink
          ? 'External लिंक है — अपनी पुरानी संबंधित खबर का 1 Internal लिंक भी जोड़ें।'
          : 'बेहतर क्रॉलिंग के लिए कम से कम 1 संबंधित खबर या विश्वसनीय सोर्स लिंक जोड़ें।',
    points: linkPts,
    maxPoints: 5,
    status: linkPts === 5 ? 'pass' : linkPts > 0 ? 'warn' : 'warn',
  });

  // ── Readability & Structure (15 pts) ─────────────────────────────
  const lenPts = wordCount >= 300 ? 8 : wordCount >= 150 ? 4 : 0;
  checks.push({
    id: 'content_length',
    group: 'readability',
    label: 'खबर की लंबाई (≥300 शब्द आदर्श)',
    detail:
      wordCount >= 300
        ? `अच्छी गहराई: ${wordCount} शब्द (~${readingTime} मिनट रीड)।`
        : wordCount >= 150
          ? `${wordCount} शब्द — Google News में बेहतर रैंकिंग के लिए 300+ शब्द बेहतर हैं।`
          : `केवल ${wordCount} शब्द (Thin Content) — कम से कम 300 शब्द की रिपोर्ट लिखें।`,
    points: lenPts,
    maxPoints: 8,
    status: lenPts === 8 ? 'pass' : lenPts > 0 ? 'warn' : 'fail',
  });

  const hasSubheading = headingCount >= 1;
  const goodParas = paragraphCount > 0 && maxParagraphWords <= 160;
  const structPts = (hasSubheading ? 4 : 0) + (goodParas ? 3 : 0);
  checks.push({
    id: 'structure_readability',
    group: 'readability',
    label: 'Subheadings (H2/H3) व छोटे पैराग्राफ़',
    detail:
      hasSubheading && goodParas
        ? `${headingCount} उपशीर्षक और साफ़ छोटे पैराग्राफ़ (अधिकतम ${maxParagraphWords} शब्द)।`
        : !hasSubheading
          ? 'पढ़ने में आसानी के लिए कम से कम 1 H2/H3 उपशीर्षक जोड़ें।'
          : `सबसे बड़ा पैराग्राफ़ ${maxParagraphWords} शब्द का है — छोटे टुकड़ों में बाँटें (≤160 शब्द)।`,
    points: structPts,
    maxPoints: 7,
    status: structPts === 7 ? 'pass' : structPts >= 3 ? 'warn' : 'fail',
  });

  const score = checks.reduce((sum, item) => sum + item.points, 0);
  const maxScore = checks.reduce((sum, item) => sum + item.maxPoints, 0);
  const passedCount = checks.filter((item) => item.status === 'pass').length;
  const grade: SeoGrade = score >= 80 ? 'good' : score >= 50 ? 'fair' : 'poor';

  return {
    score,
    maxScore,
    grade,
    passedCount,
    totalCount: checks.length,
    wordCount,
    readingTime,
    headingCount,
    paragraphCount,
    maxParagraphWords,
    keywordMatches,
    keywordDensity,
    hasInternalLink,
    hasExternalLink,
    checks,
  };
}
