'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Loader2,
  Send,
  Save,
  Eye,
  Hash,
  ChevronDown,
  Flame,
  Star,
  AlertCircle,
  X,
  RotateCcw,
  CheckCircle2,
  Circle,
  Clock,
  Sparkles,
  Plus,
} from 'lucide-react';
import { ImageUploader } from '@/components/editor/image-uploader';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { SeoRankPanel } from '@/components/editor/seo-rank-panel';
import { stripHtmlToText } from '@/lib/content-format';
import { sanitizeHtml } from '@/utils/sanitize';
import { buildFallbackSeoSlug, containsNonAscii } from '@/lib/seo/slug';

interface Category {
  id: string;
  name: string;
  slug: string;
}

type ArticleStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED';

const RESTRICTED_AUTHOR_ROLES = new Set([
  'reporter',
  'district-reporter',
  'contributor',
]);

function slugify(text: string) {
  return buildFallbackSeoSlug(text);
}

export default function NewArticlePage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [authorId, setAuthorId] = useState<string | null>(null);
  const [roleSlug, setRoleSlug] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugMode, setSlugMode] = useState<'auto' | 'ai' | 'manual'>('auto');
  const [isGeneratingSlug, setIsGeneratingSlug] = useState(false);
  const slugAbortRef = useRef<AbortController | null>(null);
  const slugModeRef = useRef<'auto' | 'ai' | 'manual'>('auto');
  const slugDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    slugModeRef.current = slugMode;
  }, [slugMode]);
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<ArticleStatus>('DRAFT');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBreaking, setIsBreaking] = useState(false);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [focusKeyword, setFocusKeyword] = useState('');
  const [featuredImageUrl, setFeaturedImageUrl] = useState('');
  const [featuredImageMediaId, setFeaturedImageMediaId] = useState<string | null>(null);
  const [photoCredit, setPhotoCredit] = useState('');
  const [tagList, setTagList] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((data) => setCategories(data.data ?? []))
      .catch(() => toast.error('Failed to load categories'));

    fetch('/api/auth/session')
      .then((r) => r.json())
      .then((data) => {
        if (data.data?.id) setAuthorId(data.data.id);
        const rSlug = data.data?.role?.slug;
        if (rSlug) setRoleSlug(rSlug);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!previewOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [previewOpen]);

  const canPublishDirectly = !roleSlug || !RESTRICTED_AUTHOR_ROLES.has(roleSlug);
  const primaryStatus: ArticleStatus = canPublishDirectly ? 'PUBLISHED' : 'IN_REVIEW';

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || null,
    [categories, categoryId]
  );

  const plainBody = useMemo(() => stripHtmlToText(body), [body]);
  const wordCount = plainBody ? plainBody.split(/\s+/).filter(Boolean).length : 0;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const checklist = useMemo(
    () => [
      { label: 'Headline added', done: title.trim().length >= 8 },
      { label: 'Category selected', done: Boolean(categoryId) },
      { label: 'Featured image added', done: Boolean(featuredImageUrl.trim()) },
      { label: 'Summary / Excerpt written', done: excerpt.trim().length >= 20 },
      { label: 'Body ≥ 50 words', done: wordCount >= 50 },
    ],
    [title, categoryId, featuredImageUrl, excerpt, wordCount]
  );
  const readyCount = checklist.filter((i) => i.done).length;
  const readyPct = Math.round((readyCount / checklist.length) * 100);

  const commitTags = (raw: string) => {
    const parts = raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setTagList((prev) => {
      const next = [...prev];
      for (const p of parts) {
        if (!next.includes(p) && next.length < 15) next.push(p);
      }
      return next;
    });
    setTagInput('');
  };

  const removeTag = (tag: string) => {
    setTagList((prev) => prev.filter((t) => t !== tag));
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = 'कृपया खबर का शीर्षक (Title) लिखें';
    if (!slug.trim()) errs.slug = 'URL Slug आवश्यक है';
    if (!plainBody.trim()) errs.body = 'कृपया खबर की मुख्य सामग्री लिखें';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  useEffect(() => {
    return () => {
      if (slugDebounceRef.current) clearTimeout(slugDebounceRef.current);
      slugAbortRef.current?.abort();
    };
  }, []);

  const requestAiSlug = async (headline: string, silent = false) => {
    const cleanHeadline = headline.trim();
    if (cleanHeadline.length < 4) {
      if (!silent) toast.error('पहले खबर का शीर्षक (Title) लिखें');
      return;
    }

    slugAbortRef.current?.abort();
    const controller = new AbortController();
    slugAbortRef.current = controller;
    setIsGeneratingSlug(true);
    try {
      const res = await fetch('/api/admin/ai/slug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: cleanHeadline }),
        signal: controller.signal,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.slug) {
        if (!silent) toast.error(json?.error || 'English slug नहीं बन सका');
        return;
      }
      if (controller.signal.aborted) return;
      if (silent && slugModeRef.current === 'manual') return;
      setSlug(json.slug);
      setSlugMode(json.source === 'ai' ? 'ai' : 'auto');
      if (errors.slug) setErrors((prev) => ({ ...prev, slug: '' }));
      if (!silent) {
        toast.success(
          json.source === 'ai'
            ? '✨ Clean English SEO slug तैयार है!'
            : 'ASCII transliterated slug तैयार है'
        );
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      if (!silent) toast.error('Slug बनाने में समस्या आई');
    } finally {
      if (slugAbortRef.current === controller) {
        setIsGeneratingSlug(false);
      }
    }
  };

  const handleSubmit = async (submitStatus: ArticleStatus) => {
    if (!validate()) {
      toast.error('कृपया आवश्यक फ़ील्ड भरकर दोबारा प्रयास करें');
      return;
    }
    const finalTags = tagInput.trim()
      ? Array.from(
          new Set([
            ...tagList,
            ...tagInput
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
          ])
        )
      : tagList;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          slug: slugMode === 'auto' ? '' : slug.trim(),
          short_description: excerpt.trim() || null,
          excerpt: excerpt.trim() || null,
          content: body,
          category_id: categoryId || null,
          status: submitStatus.toLowerCase(),
          is_featured: isFeatured,
          is_breaking: isBreaking,
          author_id: authorId,
          seo_title: metaTitle.trim() || null,
          seo_description: metaDescription.trim() || null,
          focus_keyword: focusKeyword.trim() || null,
          featured_image_url: featuredImageUrl || null,
          featured_image_media_id: featuredImageMediaId || null,
          photo_credit: photoCredit.trim() || null,
          tags: finalTags,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to create article');
      }

      toast.success(
        submitStatus === 'PUBLISHED'
          ? 'आर्टिकल सफलतापूर्वक प्रकाशित हो गया!'
          : submitStatus === 'IN_REVIEW'
            ? 'आर्टिकल समीक्षा (In Review) के लिए भेज दिया गया!'
            : 'ड्राफ्ट सुरक्षित सेव हो गया!'
      );
      router.push('/admin/articles');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusOptions: Array<{ value: ArticleStatus; label: string }> = canPublishDirectly
    ? [
        { value: 'DRAFT', label: 'Draft' },
        { value: 'IN_REVIEW', label: 'Review' },
        { value: 'PUBLISHED', label: 'Live' },
      ]
    : [
        { value: 'DRAFT', label: 'Draft' },
        { value: 'IN_REVIEW', label: 'In Review' },
      ];

  const categorySlug = selectedCategory?.slug || 'national';

  return (
    <div className="max-w-[1280px] mx-auto pb-14 space-y-5">
      {/* ── Sticky Glass Editorial Command Bar ── */}
      <header className="sticky top-0 z-20 -mx-2 sm:mx-0 px-3 sm:px-4 py-3 rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white/95 dark:bg-[#0D1526]/95 backdrop-blur-md shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/admin/articles"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/10 text-xs font-bold text-[#101A2C] dark:text-slate-200 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Articles
          </Link>
          <div className="hidden sm:flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-black uppercase tracking-wider border border-amber-200/80 dark:border-amber-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              {status === 'PUBLISHED' ? 'Live' : status === 'IN_REVIEW' ? 'In Review' : 'Draft'}
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {wordCount} words · ~{readingTime} min read
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#101A2C] hover:bg-slate-50 dark:hover:bg-[#152136] text-xs font-bold text-[#101A2C] dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#D71920]" />
            <span className="hidden sm:inline">Preview</span>
          </button>
          <button
            type="button"
            onClick={() => handleSubmit('DRAFT')}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#101A2C] hover:bg-slate-50 dark:hover:bg-[#152136] text-xs font-bold text-[#101A2C] dark:text-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(status === 'DRAFT' ? primaryStatus : status)}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold shadow-sm shadow-red-600/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {canPublishDirectly ? 'Publish Now' : 'Submit for Review'}
          </button>
        </div>
      </header>

      {/* ── Main 2-Column Editorial Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_348px] gap-6 items-start">
        {/* LEFT: Distraction-Free Writing Sheet */}
        <div className="space-y-5 min-w-0">
          {/* Headline, Permalink & Summary */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 sm:p-7 shadow-sm space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#101A2C] dark:bg-white/10 text-[#DEC285] text-[10px] font-black uppercase tracking-[0.14em]">
                  {selectedCategory ? selectedCategory.name : 'New Story'}
                </span>
                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                  {title.length}/160
                </span>
              </div>

              <textarea
                value={title}
                onChange={(e) => {
                  const val = e.target.value;
                  setTitle(val);
                  if (!slugEdited) {
                    setSlug(val ? slugify(val) : '');
                    setSlugMode('auto');
                    if (slugDebounceRef.current) clearTimeout(slugDebounceRef.current);
                    if (val.trim().length >= 12 && containsNonAscii(val)) {
                      slugDebounceRef.current = setTimeout(() => {
                        void requestAiSlug(val, true);
                      }, 900);
                    }
                  }
                  if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
                }}
                placeholder="Write a compelling headline…"
                rows={2}
                maxLength={160}
                className="w-full text-2xl sm:text-[32px] font-black tracking-tight leading-[1.22] text-[#101A2C] dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 bg-transparent resize-none focus:outline-none"
              />
              {errors.title && (
                <p className="text-xs font-semibold text-[#D71920] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" /> {errors.title}
                </p>
              )}
            </div>

            {/* Inline Permalink Bar */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Hash className="w-3 h-3 text-[#D71920]" /> Permalink URL
                  {slugMode === 'ai' && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold tracking-normal">
                      AI SEO
                    </span>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => void requestAiSlug(title, false)}
                  disabled={isGeneratingSlug || title.trim().length < 4}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10.5px] font-bold bg-[#101A2C] text-[#DEC285] hover:bg-[#1a2942] dark:bg-white/10 dark:text-[#DEC285] dark:hover:bg-white/15 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {isGeneratingSlug ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  AI English Slug
                </button>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] px-3 py-2 focus-within:border-[#D71920] focus-within:bg-white dark:focus-within:bg-[#101A2C] focus-within:ring-2 focus-within:ring-[#D71920]/15 transition-all">
                <span className="text-[11px] font-mono text-slate-400 shrink-0 hidden sm:inline">
                  khabarcut.in/{categorySlug}/
                </span>
                <input
                  value={slug}
                  onChange={(e) => {
                    setSlug(e.target.value);
                    setSlugEdited(true);
                    setSlugMode('manual');
                    slugModeRef.current = 'manual';
                    if (slugDebounceRef.current) clearTimeout(slugDebounceRef.current);
                    if (errors.slug) setErrors((prev) => ({ ...prev, slug: '' }));
                  }}
                  placeholder="clean-english-seo-slug"
                  className="flex-1 min-w-0 text-xs font-mono font-semibold text-[#101A2C] dark:text-slate-200 bg-transparent focus:outline-none"
                />
                {slugEdited && title.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setSlug(slugify(title));
                      setSlugEdited(false);
                      setSlugMode('auto');
                      slugModeRef.current = 'auto';
                      if (containsNonAscii(title)) {
                        void requestAiSlug(title, true);
                      }
                    }}
                    title="Regenerate clean slug from title"
                    className="p-1 rounded-md text-slate-400 hover:text-[#D71920] transition-colors cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {containsNonAscii(slug) && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Hindi URL detected — बेहतर Google SEO के लिए <strong>AI English Slug</strong> पर क्लिक करें (सेव करते समय भी ऑटो-इंग्लिश हो जाएगा)।
                </p>
              )}
              {errors.slug && <p className="text-xs text-[#D71920]">{errors.slug}</p>}
            </div>

            {/* Editorial Deck / Excerpt */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                  Summary / Deck (Excerpt)
                </label>
                <span className="text-[10.5px] font-semibold text-slate-400 tabular-nums">
                  {excerpt.length}/300
                </span>
              </div>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Write a crisp 1–2 line summary shown on homepage cards, WhatsApp shares & Google…"
                rows={2}
                maxLength={300}
                className="w-full text-sm leading-relaxed text-slate-700 dark:text-slate-200 placeholder:text-slate-400 bg-slate-50/80 dark:bg-[#0B1220] rounded-xl border border-slate-200 dark:border-[#24344F] border-l-[3px] border-l-[#D71920] px-3.5 py-2.5 resize-none focus:bg-white dark:focus:bg-[#101A2C] focus:border-[#101A2C]/30 focus:outline-none transition-all"
              />
            </div>
          </section>

          {/* Article Body Editor */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 sm:p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                Article Body
              </label>
              <span className="text-[11px] font-bold text-[#101A2C] dark:text-slate-300 bg-slate-100 dark:bg-white/[0.06] px-2.5 py-0.5 rounded-full tabular-nums">
                {wordCount} words · ~{readingTime} min read
              </span>
            </div>
            <RichTextEditor
              value={body}
              onChange={(val) => {
                setBody(val);
                if (errors.body) setErrors((prev) => ({ ...prev, body: '' }));
              }}
              placeholder="Start writing your news report here… Use headings, quotes & bullet points for readability."
              limit={20000}
            />
            {errors.body && (
              <p className="text-xs font-semibold text-[#D71920] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" /> {errors.body}
              </p>
            )}
          </section>

          {/* Live SEO Rank Math Panel */}
          <SeoRankPanel
            title={title}
            slug={slug}
            categorySlug={categorySlug}
            excerpt={excerpt}
            content={body}
            metaTitle={metaTitle}
            metaDescription={metaDescription}
            focusKeyword={focusKeyword}
            featuredImageUrl={featuredImageUrl}
            photoCredit={photoCredit}
            tags={tagList}
            onMetaTitleChange={setMetaTitle}
            onMetaDescriptionChange={setMetaDescription}
            onFocusKeywordChange={setFocusKeyword}
            onApplyTags={setTagList}
            onApplySlug={(nextSlug) => {
              setSlug(nextSlug);
              setSlugMode('ai');
              slugModeRef.current = 'ai';
            }}
          />
        </div>

        {/* RIGHT: Sticky Editorial Inspector Rail */}
        <aside className="space-y-4 lg:sticky lg:top-[84px]">
          {/* Live Publish Readiness Score */}
          <div className="rounded-2xl bg-[#101A2C] text-white p-4 shadow-md border border-[#1F2D45] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.12em] text-[#DEC285]">
                <Sparkles className="w-3.5 h-3.5" /> Readiness Check
              </span>
              <span className="text-sm font-black tabular-nums text-white">{readyPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  readyPct === 100 ? 'bg-emerald-400' : 'bg-[#C8A45D]'
                }`}
                style={{ width: `${readyPct}%` }}
              />
            </div>
            <ul className="grid grid-cols-1 gap-1.5 pt-0.5">
              {checklist.map((item) => (
                <li
                  key={item.label}
                  className={`flex items-center gap-2 text-[11px] font-semibold ${
                    item.done ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  {item.done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  )}
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Publishing Settings */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm space-y-4">
            <h2 className="text-xs font-black uppercase tracking-[0.12em] text-[#101A2C] dark:text-white">
              Publishing Settings
            </h2>

            {/* Sleek Custom-Styled Category Select (NO giant browser arrow) */}
            <div className="space-y-1.5">
              <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block">
                Category *
              </label>
              <div className="relative">
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] pl-3.5 pr-9 py-2.5 text-sm font-semibold text-[#101A2C] dark:text-slate-100 focus:bg-white dark:focus:bg-[#101A2C] focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/15 outline-none transition-all cursor-pointer"
                >
                  <option value="">Select category…</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Segmented Status Switch */}
            <div className="space-y-1.5">
              <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block">
                Status
              </label>
              <div className="grid grid-flow-col auto-cols-fr gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B1220] border border-slate-200/70 dark:border-[#1F2D45]">
                {statusOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(opt.value)}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      status === opt.value
                        ? opt.value === 'PUBLISHED'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : opt.value === 'IN_REVIEW'
                            ? 'bg-amber-500 text-white shadow-sm'
                            : 'bg-[#101A2C] text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-[#101A2C] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Highlight Toggles */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setIsFeatured((v) => !v)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                  isFeatured
                    ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40'
                    : 'bg-slate-50/70 dark:bg-[#0B1220] border-slate-200/80 dark:border-[#1F2D45] hover:border-slate-300'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-bold text-[#101A2C] dark:text-slate-100">
                  <Star className={`w-4 h-4 ${isFeatured ? 'text-amber-500 fill-amber-500' : 'text-slate-400'}`} />
                  Featured Story
                </span>
                <span
                  className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
                    isFeatured ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                      isFeatured ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsBreaking((v) => !v)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                  isBreaking
                    ? 'bg-rose-50 dark:bg-[#D71920]/15 border-rose-300 dark:border-[#D71920]/40'
                    : 'bg-slate-50/70 dark:bg-[#0B1220] border-slate-200/80 dark:border-[#1F2D45] hover:border-slate-300'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-bold text-[#101A2C] dark:text-slate-100">
                  <Flame className={`w-4 h-4 ${isBreaking ? 'text-[#D71920] fill-[#D71920]' : 'text-slate-400'}`} />
                  Breaking News
                </span>
                <span
                  className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
                    isBreaking ? 'bg-[#D71920]' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                      isBreaking ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Featured Image Card */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm space-y-4">
            <ImageUploader
              value={featuredImageUrl}
              onChange={(url, mediaId) => {
                setFeaturedImageUrl(url);
                setFeaturedImageMediaId(mediaId ?? null);
              }}
              label="Featured Image"
              hint="JPG, PNG, WebP, AVIF — Max 10MB"
            />
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-[#1F2D45]">
              <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block">
                Photo Credit (फोटो क्रेडिट)
              </label>
              <input
                type="text"
                value={photoCredit}
                onChange={(e) => setPhotoCredit(e.target.value)}
                maxLength={160}
                placeholder="जैसे: PTI, ANI, सोशल मीडिया, Khabar Cut"
                className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#101A2C] focus:border-[#D71920] outline-none transition-all"
              />
              <div className="flex flex-wrap gap-1.5">
                {['Khabar Cut', 'फाइल फोटो', 'PTI', 'ANI', 'सोशल मीडिया'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPhotoCredit(preset)}
                    className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-[#D71920]/10 hover:text-[#D71920] transition-colors cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400">
                खाली छोड़ने पर ऑटोमैटिक लेखक का नाम / Khabar Cut दिखेगा।
              </p>
            </div>
          </div>

          {/* Interactive Tag Chips */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5 text-[#D71920]" /> Tags
              </span>
              <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                {tagList.length}/15
              </span>
            </div>

            {tagList.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tagList.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-lg bg-[#101A2C] text-white dark:bg-white/10 text-[11px] font-bold"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      aria-label={`Remove ${tag}`}
                      className="p-0.5 rounded hover:bg-white/20 transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    commitTags(tagInput);
                  }
                }}
                placeholder="जैसे: झारखंड, राजनीति, शिक्षा"
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#101A2C] focus:border-[#D71920] outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => commitTags(tagInput)}
                className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-white/[0.08] hover:bg-[#101A2C] hover:text-white text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center transition-colors cursor-pointer shrink-0"
                aria-label="Add tag"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[10.5px] text-slate-400">
              Press Enter or comma to add tag chips
            </p>
          </div>
        </aside>
      </div>

      {/* Live Preview Modal via Portal above all headers */}
      {previewOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[9000] bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 sm:p-6 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Article Live Preview"
            onClick={() => setPreviewOpen(false)}
          >
            <div
              className="bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45] rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-4 sm:my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-3.5 bg-[#101A2C] text-white">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#D71920]" />
                  <span className="text-[11px] font-black uppercase tracking-[0.16em]">
                    Broadsheet Live Preview
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="Close preview"
                  className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <article className="p-6 sm:p-8 space-y-5 max-h-[82vh] overflow-y-auto">
                <div className="flex flex-wrap items-center gap-2">
                  {selectedCategory && (
                    <span className="px-2.5 py-0.5 rounded bg-[#D71920] text-white text-[10px] font-black uppercase tracking-wider">
                      {selectedCategory.name}
                    </span>
                  )}
                  {isBreaking && (
                    <span className="px-2 py-0.5 rounded bg-red-100 text-[#D71920] text-[10px] font-black uppercase">
                      Breaking
                    </span>
                  )}
                  <span className="text-xs text-slate-400">
                    {wordCount} words · ~{readingTime} min read
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white leading-tight">
                  {title || 'Untitled Article'}
                </h1>
                {excerpt && (
                  <p className="text-base text-slate-600 dark:text-slate-300 border-l-4 border-[#D71920] pl-4 leading-relaxed">
                    {excerpt}
                  </p>
                )}
                {featuredImageUrl && (
                  <div className="aspect-video w-full overflow-hidden rounded-xl border border-slate-200 dark:border-[#1F2D45]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={featuredImageUrl}
                      alt={title || 'Featured'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div
                  className="prose prose-sm sm:prose-base dark:prose-invert max-w-none leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeHtml(body || '<p>कोई सामग्री नहीं</p>'),
                  }}
                />
                {tagList.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-4 border-t border-slate-200 dark:border-[#1F2D45]">
                    {tagList.map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-white/10 text-xs font-bold text-slate-600 dark:text-slate-300"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
