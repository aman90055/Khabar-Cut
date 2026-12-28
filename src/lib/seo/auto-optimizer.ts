import { evaluateArticleSeo } from '@/lib/seo/rank-math';

const STOP_WORDS = new Set([
  // Hindi common function words
  'के', 'का', 'की', 'को', 'से', 'में', 'पर', 'ने', 'और', 'या', 'है', 'हैं', 'था', 'थे', 'थी',
  'हुआ', 'हुई', 'हुए', 'हो', 'होगा', 'होगी', 'कहा', 'किया', 'गया', 'गई', 'गए', 'दिया', 'लिए',
  'साथ', 'बाद', 'पहले', 'भी', 'तो', 'ही', 'यह', 'वह', 'इस', 'उस', 'इन', 'उन', 'जो', 'एक',
  'तक', 'अब', 'जब', 'कब', 'क्या', 'क्यों', 'कैसे', 'नहीं', 'रहा', 'रही', 'रहे', 'कर', 'करने',
  // English common stop words
  'the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'and', 'or', 'is', 'are',
  'was', 'were', 'be', 'been', 'by', 'as', 'from', 'that', 'this', 'it', 'its', 'will', 'can',
  'after', 'before', 'over', 'into', 'about', 'how', 'why', 'what', 'when', 'who',
]);

export interface RelatedLinkCandidate {
  title: string;
  href: string;
}

export interface AutoOptimizeSeoInput {
  title: string;
  slug: string;
  categorySlug: string;
  excerpt: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  featuredImageUrl: string;
  photoCredit: string;
  tags: string[];
  suggestedSubheadings?: string[];
  relatedLink?: RelatedLinkCandidate | null;
}

export interface AutoOptimizeSeoOutput {
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  excerpt: string;
  photoCredit: string;
  tags: string[];
  content: string;
  appliedFixes: string[];
  remainingManualFixes: string[];
}

function normalize(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2010-\u2015-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTagsKeepSpaces(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function isDevanagariDominant(text: string): boolean {
  const devCount = (text.match(/[\u0900-\u097F]/g) || []).length;
  const latCount = (text.match(/[a-zA-Z]/g) || []).length;
  return devCount >= latCount * 0.5 && devCount >= 4;
}

function keywordMatchesScript(kw: string, devanagariExpected: boolean): boolean {
  const dev = (kw.match(/[\u0900-\u097F]/g) || []).length;
  const lat = (kw.match(/[a-zA-Z]/g) || []).length;
  if (devanagariExpected) return dev >= 2;
  return lat >= 2;
}

function tokenizeCleanWords(text: string): string[] {
  return text
    .replace(/[:|।–—,"'()!?[\]{}]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
}

function countOccurrences(haystack: string, needle: string): number {
  const clean = normalize(needle);
  if (!clean) return 0;
  const esc = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (normalize(haystack).match(new RegExp(esc, 'gi')) || []).length;
}

function selectBestVerbatimKeyword(
  title: string,
  plainBody: string,
  candidateKeyword: string
): string {
  const words = plainBody.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const intro100 = normalize(words.slice(0, 100).join(' '));
  const normTitle = normalize(title);
  const devExpected = isDevanagariDominant(`${title} ${plainBody.slice(0, 300)}`);

  const isBalanced = (kw: string): boolean => {
    const nKw = normalize(kw);
    if (!nKw || nKw.length < 2) return false;
    if (!keywordMatchesScript(kw, devExpected)) return false;
    const inTitle = normTitle.includes(nKw);
    const inIntro = intro100.includes(nKw);
    if (!inTitle && !inIntro) return false;
    const matches = countOccurrences(plainBody, nKw);
    if (wordCount === 0) return inTitle;
    if (matches === 0) return false;
    const density = ((matches * Math.max(1, nKw.split(/\s+/).length)) / wordCount) * 100;
    return density <= 3.4;
  };

  const candTrim = candidateKeyword.trim().split(',')[0]?.trim() || '';
  if (
    candTrim &&
    isBalanced(candTrim) &&
    normTitle.includes(normalize(candTrim)) &&
    intro100.includes(normalize(candTrim))
  ) {
    return candTrim.slice(0, 60);
  }

  // Scan real 3-word and 2-word n-grams from the title that ALSO appear verbatim in intro
  const titleWords = tokenizeCleanWords(title);
  const candidates: Array<{ phrase: string; score: number }> = [];

  for (const size of [3, 2, 1]) {
    for (let i = 0; i <= titleWords.length - size; i++) {
      const slice = titleWords.slice(i, i + size);
      if (size === 1 && STOP_WORDS.has(slice[0].toLowerCase())) continue;
      if (size > 1 && STOP_WORDS.has(slice[0].toLowerCase()) && STOP_WORDS.has(slice[slice.length - 1].toLowerCase())) {
        continue;
      }
      const phrase = slice.join(' ');
      if (phrase.length < 3 || phrase.length > 52) continue;
      const nPhrase = normalize(phrase);
      if (!intro100.includes(nPhrase)) continue;
      if (!keywordMatchesScript(phrase, devExpected)) continue;
      const matches = countOccurrences(plainBody, nPhrase);
      const density = wordCount > 0 ? ((matches * size) / wordCount) * 100 : 1;
      if (matches === 0 || density > 3.4) continue;
      const nonStopCount = slice.filter((w) => !STOP_WORDS.has(w.toLowerCase())).length;
      if (nonStopCount === 0) continue;
      // Prefer earlier, multi-word, high-meaning phrases with healthy count
      const score = nonStopCount * 10 + size * 6 + Math.min(matches, 6) * 2 - i * 0.5;
      candidates.push({ phrase, score });
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].phrase.slice(0, 60);
  }

  // If title didn't share exact phrase with intro, prefer candidate matching intro/title or clean title prefix
  if (candTrim && isBalanced(candTrim)) return candTrim.slice(0, 60);

  const nonStopTitle = titleWords.filter((w) => !STOP_WORDS.has(w.toLowerCase()));
  if (nonStopTitle.length >= 2) return nonStopTitle.slice(0, 3).join(' ').slice(0, 60);
  return (titleWords.slice(0, 3).join(' ') || candTrim || title).slice(0, 60);
}

function fitMetaTitle(rawMetaTitle: string, title: string, focusKeyword: string): string {
  let out = (rawMetaTitle || title).replace(/\s+/g, ' ').trim();
  const nKw = normalize(focusKeyword);
  if (nKw && !normalize(out).includes(nKw) && !normalize(title).includes(nKw)) {
    out = `${focusKeyword}: ${out}`;
  } else if (nKw && !normalize(out).includes(nKw) && normalize(title).includes(nKw)) {
    out = title;
  }

  if (out.length > 65) {
    const sliced = out.slice(0, 64);
    const lastSpace = sliced.lastIndexOf(' ');
    out = (lastSpace >= 35 ? sliced.slice(0, lastSpace) : sliced).trim();
    // Make sure trimming didn't cut off focusKeyword when possible
    if (nKw && !normalize(out).includes(nKw) && focusKeyword.length <= 50) {
      const restMax = Math.max(0, 63 - focusKeyword.length - 3);
      const rest = title.replace(focusKeyword, '').replace(/\s+/g, ' ').trim().slice(0, restMax);
      out = rest ? `${focusKeyword} | ${rest}` : focusKeyword;
    }
  }

  if (out.length < 35) {
    const additions = [' | Khabar Cut News', ' | ताज़ा अपडेट', ' - पूरी रिपोर्ट'];
    for (const suffix of additions) {
      if (out.length >= 35) break;
      if (out.length + suffix.length <= 65) out = `${out}${suffix}`;
    }
  }

  return out.trim().slice(0, 65);
}

function fitMetaDescription(
  rawDesc: string,
  excerpt: string,
  plainBody: string,
  focusKeyword: string,
  devExpected: boolean
): string {
  let out = (rawDesc || excerpt || plainBody).replace(/\s+/g, ' ').trim();
  const nKw = normalize(focusKeyword);
  if (nKw && !normalize(out).includes(nKw)) {
    out = `${focusKeyword}: ${out}`;
  }

  // Enrich from real body sentences (never hallucinate!) if under 112 chars
  if (out.length < 112 && plainBody) {
    const sentences = plainBody
      .split(/(?<=[।.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 18);
    for (const s of sentences) {
      if (out.length >= 120) break;
      const head = normalize(s.slice(0, 28));
      if (!normalize(out).includes(head)) {
        out = `${out} ${s}`.replace(/\s+/g, ' ').trim();
      }
    }
  }

  if (out.length < 112) {
    const tail = devExpected
      ? ' पूरी सत्यापित रिपोर्ट और ताज़ा अपडेट पढ़ें Khabar Cut पर।'
      : ' Read the full verified report and latest updates on Khabar Cut.';
    if (out.length + tail.length <= 160) {
      out = `${out}${tail}`.trim();
    }
  }

  if (out.length > 158) {
    const sliced = out.slice(0, 155);
    const purna = Math.max(sliced.lastIndexOf('।'), sliced.lastIndexOf('.'));
    if (purna >= 110) {
      out = sliced.slice(0, purna + 1).trim();
    } else {
      const sp = sliced.lastIndexOf(' ');
      out = `${(sp >= 110 ? sliced.slice(0, sp) : sliced).trim()}...`;
    }
  }

  return out.trim().slice(0, 160);
}

function splitLongParagraphs(html: string): { html: string; splitCount: number } {
  let splitCount = 0;
  const updated = html.replace(/<p(\s[^>]*)?>([\s\S]*?)<\/p>/gi, (full, attrs = '', inner: string) => {
    // Do not split paragraphs containing links, images, or embeds
    if (/<(img|a|div|iframe|table)\b/i.test(inner)) return full;
    const text = stripTagsKeepSpaces(inner);
    const wc = text.split(/\s+/).filter(Boolean).length;
    if (wc <= 140) return full;

    const sentences = inner
      .split(/(?<=[।.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sentences.length < 2) return full;

    const chunks: string[] = [];
    let current = '';
    for (const s of sentences) {
      const curWc = stripTagsKeepSpaces(current).split(/\s+/).filter(Boolean).length;
      const sWc = stripTagsKeepSpaces(s).split(/\s+/).filter(Boolean).length;
      if (current && curWc + sWc > 95) {
        chunks.push(current.trim());
        current = s;
      } else {
        current = current ? `${current} ${s}` : s;
      }
    }
    if (current.trim()) chunks.push(current.trim());
    if (chunks.length <= 1) return full;

    splitCount += chunks.length - 1;
    return chunks.map((c) => `<p${attrs}>${c}</p>`).join('\n');
  });

  return { html: updated, splitCount };
}

function injectMissingSubheadings(
  html: string,
  focusKeyword: string,
  suggested: string[],
  devExpected: boolean
): { html: string; added: number } {
  if (/<h[23]\b[^>]*>[\s\S]*?<\/h[23]>/i.test(html)) {
    return { html, added: 0 };
  }

  const cleanSuggestions = suggested
    .map((h) => h.replace(/<[^>]+>/g, '').trim())
    .filter((h) => h.length >= 6 && h.length <= 85)
    .slice(0, 2);

  const fallback = devExpected
    ? [`${focusKeyword}: मुख्य जानकारी`, 'आगे क्या होगा?']
    : [`${focusKeyword}: Key Details`, 'What Happens Next'];

  const headings = cleanSuggestions.length > 0 ? cleanSuggestions : fallback;

  // Find closing </p> positions (ignore inline data-kc-embed divs)
  const paraCloseMatches = Array.from(html.matchAll(/<\/p>/gi));
  if (paraCloseMatches.length < 2) {
    return { html: `<h2>${headings[0]}</h2>\n${html}`, added: 1 };
  }

  let updated = html;
  let added = 0;

  // Insert second heading first (from back to front so indices stay exact)
  if (paraCloseMatches.length >= 4 && headings[1]) {
    const pos2 = paraCloseMatches[Math.floor(paraCloseMatches.length * 0.65)].index! + 4;
    updated = `${updated.slice(0, pos2)}\n<h2>${headings[1]}</h2>\n${updated.slice(pos2)}`;
    added++;
  }

  const pos1 = paraCloseMatches[0].index! + 4;
  updated = `${updated.slice(0, pos1)}\n<h2>${headings[0]}</h2>\n${updated.slice(pos1)}`;
  added++;

  return { html: updated, added };
}

function appendInternalLinkIfMissing(
  html: string,
  hasInternalLink: boolean,
  categorySlug: string,
  relatedLink?: RelatedLinkCandidate | null,
  devExpected = true
): { html: string; added: boolean } {
  if (hasInternalLink) return { html, added: false };

  const safeHref =
    relatedLink?.href && relatedLink.href.startsWith('/')
      ? relatedLink.href
      : `/${(categorySlug || 'national').replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'national'}`;
  const safeLabel =
    relatedLink?.title?.trim() ||
    (devExpected ? 'ताज़ा और जुड़ी खबरें यहाँ पढ़ें' : 'Read more related news here');
  const prefix = devExpected ? 'यह भी पढ़ें:' : 'Read Also:';

  const block = `\n<p><strong>${prefix}</strong> <a href="${safeHref}">${safeLabel
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')}</a></p>`;

  return { html: `${html.trim()}${block}`, added: true };
}

function ensureKeywordInIntro(
  html: string,
  focusKeyword: string,
  plainBody: string
): { html: string; fixed: boolean } {
  const words = plainBody.split(/\s+/).filter(Boolean);
  if (words.length === 0 || !focusKeyword.trim()) return { html, fixed: false };
  const intro100 = normalize(words.slice(0, 100).join(' '));
  const nKw = normalize(focusKeyword);
  if (intro100.includes(nKw)) return { html, fixed: false };

  // Prepend bold focus-topic lead tag only if keyword wasn't naturally in intro
  const firstP = html.match(/<p(\s[^>]*)?>/i);
  if (firstP && firstP.index !== undefined) {
    const insertAt = firstP.index + firstP[0].length;
    const escaped = focusKeyword
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return {
      html: `${html.slice(0, insertAt)}<strong>${escaped}:</strong> ${html.slice(insertAt)}`,
      fixed: true,
    };
  }
  return { html, fixed: false };
}

export function enforceSeo100(input: AutoOptimizeSeoInput): AutoOptimizeSeoOutput {
  const appliedFixes: string[] = [];
  const plainBody = stripTagsKeepSpaces(input.content);
  const devExpected = isDevanagariDominant(`${input.title} ${plainBody.slice(0, 300)}`);

  // 1. Pick best verbatim keyword matching article language
  const focusKeyword = selectBestVerbatimKeyword(
    input.title,
    plainBody,
    input.focusKeyword
  );
  if (focusKeyword !== input.focusKeyword.trim()) {
    appliedFixes.push(`Focus Keyword सेट: "${focusKeyword}"`);
  }

  // 2. Fit Meta Title (35–65 chars, contains focusKeyword)
  const metaTitle = fitMetaTitle(input.metaTitle, input.title, focusKeyword);
  if (metaTitle !== input.metaTitle.trim()) {
    appliedFixes.push(`Meta Title ऑप्टिमाइज़ (${metaTitle.length} अक्षर)`);
  }

  // 3. Fit Meta Description (110–160 chars, contains focusKeyword)
  const metaDescription = fitMetaDescription(
    input.metaDescription,
    input.excerpt,
    plainBody,
    focusKeyword,
    devExpected
  );
  if (metaDescription !== input.metaDescription.trim()) {
    appliedFixes.push(`Meta Description ऑप्टिमाइज़ (${metaDescription.length} अक्षर)`);
  }

  // 4. Clean Excerpt
  let excerpt = input.excerpt.trim();
  if (excerpt.length < 30) {
    excerpt = metaDescription;
    appliedFixes.push('Excerpt ऑटो-फ़िल किया गया');
  }

  // 5. Photo credit default only when featured image exists and credit is blank
  let photoCredit = input.photoCredit.trim();
  if (!photoCredit && input.featuredImageUrl.trim()) {
    photoCredit = devExpected ? 'Khabar Cut न्यूज़ डेस्क' : 'Khabar Cut News Desk';
    appliedFixes.push('Photo Credit सेट किया गया');
  }

  // 6. Body readability, headings, intro keyword & real internal link
  let content = input.content || '';
  if (plainBody.length > 0) {
    const paraRes = splitLongParagraphs(content);
    if (paraRes.splitCount > 0) {
      content = paraRes.html;
      appliedFixes.push(`लंबे पैराग्राफ़ ${paraRes.splitCount} छोटे हिस्सों में बाँटे`);
    }

    const headRes = injectMissingSubheadings(
      content,
      focusKeyword,
      input.suggestedSubheadings || [],
      devExpected
    );
    if (headRes.added > 0) {
      content = headRes.html;
      appliedFixes.push(`${headRes.added} H2 उपशीर्षक जोड़े`);
    }

    const introRes = ensureKeywordInIntro(content, focusKeyword, stripTagsKeepSpaces(content));
    if (introRes.fixed) {
      content = introRes.html;
      appliedFixes.push('शुरुआती 100 शब्दों में Focus Keyword जोड़ा');
    }

    const preAudit = evaluateArticleSeo({
      title: input.title,
      slug: input.slug,
      excerpt,
      content,
      metaTitle,
      metaDescription,
      focusKeyword,
      featuredImageUrl: input.featuredImageUrl,
      photoCredit,
      tags: input.tags,
    });

    const linkRes = appendInternalLinkIfMissing(
      content,
      preAudit.hasInternalLink,
      input.categorySlug,
      input.relatedLink,
      devExpected
    );
    if (linkRes.added) {
      content = linkRes.html;
      appliedFixes.push(
        input.relatedLink?.title
          ? `संबंधित खबर का Internal लिंक जोड़ा`
          : `कैटेगरी Internal लिंक जोड़ा`
      );
    }
  }

  // 7. Honest remaining checks that genuinely require human input
  const postAudit = evaluateArticleSeo({
    title: input.title,
    slug: input.slug,
    excerpt,
    content,
    metaTitle,
    metaDescription,
    focusKeyword,
    featuredImageUrl: input.featuredImageUrl,
    photoCredit,
    tags: input.tags,
  });

  const remainingManualFixes: string[] = [];
  for (const c of postAudit.checks) {
    if (c.status !== 'pass') {
      if (c.id === 'featured_image') {
        remainingManualFixes.push('Featured Image अपलोड करें (+6 अंक)');
      } else if (c.id === 'content_length') {
        remainingManualFixes.push(`खबर में कम से कम ${300 - postAudit.wordCount} और शब्द जोड़ें (+${c.maxPoints - c.points} अंक)`);
      } else if (c.id === 'photo_credit_or_alt') {
        remainingManualFixes.push('Photo Credit भरें (+3 अंक)');
      } else {
        remainingManualFixes.push(`${c.label} (${c.points}/${c.maxPoints})`);
      }
    }
  }

  return {
    metaTitle,
    metaDescription,
    focusKeyword,
    excerpt,
    photoCredit,
    tags: input.tags.slice(0, 10),
    content,
    appliedFixes,
    remainingManualFixes,
  };
}
