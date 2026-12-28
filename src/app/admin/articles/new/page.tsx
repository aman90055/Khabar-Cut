'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  RotateCcw,
  CheckCircle2,
  Circle,
  Clock,
  Maximize2,
  Minimize2,
  CalendarClock,
  MapPin,
  Image as ImageIcon,
  SearchCheck,
  Settings2,
  Trash2,
} from 'lucide-react';
import { ImageUploader } from '@/components/editor/image-uploader';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { SeoRankPanel } from '@/components/editor/seo-rank-panel';
import { AutoTagEditor } from '@/components/editor/auto-tag-editor';
import { ArticleAiToolbar } from '@/components/editor/article-ai-toolbar';
import { ArticlePreviewModal } from '@/components/editor/article-preview-modal';
import { stripHtmlToText } from '@/lib/content-format';
import { buildFallbackSeoSlug, containsNonAscii } from '@/lib/seo/slug';
import { evaluateArticleSeo } from '@/lib/seo/rank-math';

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface StateOpt {
  id: string;
  name: string;
  slug: string;
  code?: string | null;
}

interface DistrictOpt {
  id: string;
  name: string;
  slug: string;
  state_id: string;
}

interface AuthorOpt {
  id: string;
  name: string;
  roleName: string;
}

type ArticleStatus = 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED';
type InspectorTab = 'publish' | 'media' | 'geo' | 'seo';

const DRAFT_STORAGE_KEY = 'kc_new_article_draft_v1';

const RESTRICTED_AUTHOR_ROLES = new Set([
  'reporter',
  'district-reporter',
  'contributor',
]);

function slugify(text: string) {
  return buildFallbackSeoSlug(text);
}

function cleanPastedHeadline(raw: string): string {
  return raw
    .replace(/\s*read\s+more\s*(at\s*:?)?\s*$/i, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

interface SavedDraftPayload {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  categoryId: string;
  stateId: string;
  districtId: string;
  scheduledAt: string;
  isFeatured: boolean;
  isBreaking: boolean;
  featuredImageUrl: string;
  featuredImageMediaId: string | null;
  photoCredit: string;
  tagList: string[];
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  savedAt: string;
}

export default function NewArticlePage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('publish');

  const [categories, setCategories] = useState<Category[]>([]);
  const [states, setStates] = useState<StateOpt[]>([]);
  const [districts, setDistricts] = useState<DistrictOpt[]>([]);
  const [authors, setAuthors] = useState<AuthorOpt[]>([]);

  const [sessionUserName, setSessionUserName] = useState('Khabar Cut Desk');
  const [authorId, setAuthorId] = useState<string | null>(null);
  const [roleSlug, setRoleSlug] = useState<string | null>(null);

  // Core Form State
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugMode, setSlugMode] = useState<'auto' | 'ai' | 'manual'>('auto');
  const [isGeneratingSlug, setIsGeneratingSlug] = useState(false);
  const slugAbortRef = useRef<AbortController | null>(null);
  const slugModeRef = useRef<'auto' | 'ai' | 'manual'>('auto');
  const slugDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [status, setStatus] = useState<ArticleStatus>('DRAFT');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBreaking, setIsBreaking] = useState(false);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [focusKeyword, setFocusKeyword] = useState('');
  const [featuredImageUrl, setFeaturedImageUrl] = useState('');
  const [featuredImageMediaId, setFeaturedImageMediaId] = useState<string | null>(null);
  const [photoCredit, setPhotoCredit] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [tagList, setTagList] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Auto-save recovery state
  const [recoverableDraft, setRecoverableDraft] = useState<SavedDraftPayload | null>(null);
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    slugModeRef.current = slugMode;
  }, [slugMode]);

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((data) => setCategories(data.data ?? []))
      .catch(() => toast.error('Failed to load categories'));

    fetch('/api/admin/geo')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { states?: StateOpt[]; districts?: DistrictOpt[]; authors?: AuthorOpt[] } | null) => {
        if (!data) return;
        setStates(Array.isArray(data.states) ? data.states : []);
        setDistricts(Array.isArray(data.districts) ? data.districts : []);
        setAuthors(Array.isArray(data.authors) ? data.authors : []);
      })
      .catch(() => {});

    fetch('/api/auth/session')
      .then((r) => r.json())
      .then((data) => {
        if (data.data?.id) setAuthorId(data.data.id);
        if (data.data?.fullName) setSessionUserName(data.data.fullName);
        if (data.data?.role?.slug) setRoleSlug(data.data.role.slug);
      })
      .catch(() => {});

    // Check for unsaved local draft once on mount (deferred so lint is happy)
    const t = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as SavedDraftPayload;
        if (parsed && (parsed.title?.trim() || parsed.body?.trim())) {
          setRecoverableDraft(parsed);
        }
      } catch {}
    }, 0);

    return () => {
      clearTimeout(t);
      if (slugDebounceRef.current) clearTimeout(slugDebounceRef.current);
      if (slugAbortRef.current) slugAbortRef.current.abort();
    };
  }, []);

  // Local auto-save every 4 seconds when content is present
  useEffect(() => {
    const hasContent = Boolean(title.trim() || excerpt.trim() || body.trim());
    if (!hasContent) return;

    const timer = setTimeout(() => {
      const now = new Date();
      const payload: SavedDraftPayload = {
        title,
        slug,
        excerpt,
        body,
        categoryId,
        stateId,
        districtId,
        scheduledAt,
        isFeatured,
        isBreaking,
        featuredImageUrl,
        featuredImageMediaId,
        photoCredit,
        tagList,
        metaTitle,
        metaDescription,
        focusKeyword,
        savedAt: now.toISOString(),
      };
      try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
        const timeStr = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
        }).format(now);
        setLastSavedLabel(timeStr);
        setIsDirty(true);
      } catch {}
    }, 4000);

    return () => clearTimeout(timer);
  }, [
    title,
    slug,
    excerpt,
    body,
    categoryId,
    stateId,
    districtId,
    scheduledAt,
    isFeatured,
    isBreaking,
    featuredImageUrl,
    featuredImageMediaId,
    photoCredit,
    tagList,
    metaTitle,
    metaDescription,
    focusKeyword,
  ]);

  // Warn before accidental tab close when dirty
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const restoreDraft = () => {
    if (!recoverableDraft) return;
    setTitle(recoverableDraft.title || '');
    setSlug(recoverableDraft.slug || '');
    setSlugEdited(Boolean(recoverableDraft.slug));
    setExcerpt(recoverableDraft.excerpt || '');
    setBody(recoverableDraft.body || '');
    setCategoryId(recoverableDraft.categoryId || '');
    setStateId(recoverableDraft.stateId || '');
    setDistrictId(recoverableDraft.districtId || '');
    setScheduledAt(recoverableDraft.scheduledAt || '');
    setIsFeatured(Boolean(recoverableDraft.isFeatured));
    setIsBreaking(Boolean(recoverableDraft.isBreaking));
    setFeaturedImageUrl(recoverableDraft.featuredImageUrl || '');
    setFeaturedImageMediaId(recoverableDraft.featuredImageMediaId || null);
    setPhotoCredit(recoverableDraft.photoCredit || '');
    setTagList(Array.isArray(recoverableDraft.tagList) ? recoverableDraft.tagList : []);
    setMetaTitle(recoverableDraft.metaTitle || '');
    setMetaDescription(recoverableDraft.metaDescription || '');
    setFocusKeyword(recoverableDraft.focusKeyword || '');
    setRecoverableDraft(null);
    toast.success('पिछला अधूरा ड्राफ्ट पुनर्स्थापित हो गया!');
  };

  const discardDraft = () => {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}
    setRecoverableDraft(null);
    toast.info('पुराना ड्राफ्ट हटा दिया गया');
  };

  const canPublishDirectly = !roleSlug || !RESTRICTED_AUTHOR_ROLES.has(roleSlug);
  const primaryStatus: ArticleStatus = canPublishDirectly ? 'PUBLISHED' : 'IN_REVIEW';

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === categoryId) || null,
    [categories, categoryId]
  );
  const selectedState = useMemo(
    () => states.find((s) => s.id === stateId) || null,
    [states, stateId]
  );
  const filteredDistricts = useMemo(
    () => (stateId ? districts.filter((d) => d.state_id === stateId) : []),
    [districts, stateId]
  );
  const selectedAuthorName = useMemo(() => {
    const found = authors.find((a) => a.id === authorId);
    return found?.name || sessionUserName;
  }, [authors, authorId, sessionUserName]);

  const plainBody = useMemo(() => stripHtmlToText(body), [body]);
  const wordCount = plainBody ? plainBody.split(/\s+/).filter(Boolean).length : 0;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));
  const categorySlug = selectedCategory?.slug || 'national';

  const seoReport = useMemo(
    () =>
      evaluateArticleSeo({
        title,
        slug,
        excerpt,
        content: body,
        metaTitle,
        metaDescription,
        focusKeyword,
        featuredImageUrl,
        photoCredit,
        tags: tagList,
      }),
    [title, slug, excerpt, body, metaTitle, metaDescription, focusKeyword, featuredImageUrl, photoCredit, tagList]
  );

  const checklist = useMemo(
    () => [
      { label: 'Headline added', done: title.trim().length >= 8 },
      { label: 'Category selected', done: Boolean(categoryId) },
      { label: 'Featured image added', done: Boolean(featuredImageUrl.trim()) },
      { label: 'Summary / Deck written', done: excerpt.trim().length >= 20 },
      { label: 'Body ≥ 50 words', done: wordCount >= 50 },
      { label: 'At least 2 tags', done: tagList.length >= 2 },
    ],
    [title, categoryId, featuredImageUrl, excerpt, wordCount, tagList.length]
  );
  const readyCount = checklist.filter((i) => i.done).length;
  const readyPct = Math.round((readyCount / checklist.length) * 100);

  const requestAiSlug = useCallback(async (headline: string, silent = false) => {
    const clean = headline.trim();
    if (clean.length < 4) {
      if (!silent) toast.error('पहले खबर का शीर्षक लिखें');
      return;
    }
    if (slugAbortRef.current) slugAbortRef.current.abort();
    const controller = new AbortController();
    slugAbortRef.current = controller;
    setIsGeneratingSlug(true);
    try {
      const res = await fetch('/api/admin/ai/slug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: clean }),
        signal: controller.signal,
      });
      const data = (await res.json()) as { slug?: string; source?: string; error?: string };
      if (!res.ok || !data.slug) throw new Error(data.error || 'Could not generate slug');
      if (silent && slugModeRef.current === 'manual') return;
      setSlug(data.slug);
      setSlugEdited(false);
      setSlugMode(data.source === 'ai' ? 'ai' : 'auto');
      slugModeRef.current = data.source === 'ai' ? 'ai' : 'auto';
      if (!silent) toast.success('Clean English SEO URL तैयार!');
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError' && !silent) {
        toast.error(err instanceof Error ? err.message : 'AI slug नहीं बन सका');
      }
    } finally {
      if (slugAbortRef.current === controller) {
        slugAbortRef.current = null;
        setIsGeneratingSlug(false);
      }
    }
  }, []);

  // Auto-generate clean AI English URL slug after user stops typing headline
  useEffect(() => {
    const clean = title.trim();
    if (clean.length < 8 || slugEdited || slugModeRef.current === 'manual') return;
    const timer = setTimeout(() => {
      void requestAiSlug(clean, true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [title, slugEdited, requestAiSlug]);

  const handleCleanNoise = () => {
    const cleanedTitle = cleanPastedHeadline(title);
    const cleanedExcerpt = excerpt
      .replace(/\s*read\s+more\s*(at\s*:?)?\s*$/i, '')
      .replace(/[\r\n]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    const cleanedBody = body
      .replace(/&nbsp;/gi, ' ')
      .replace(/<p>\s*read\s+more\s*(at\s*:?)?[^<]*<\/p>/gi, '')
      .replace(/(?:<p>\s*(?:<br\s*\/?>)?\s*<\/p>\s*){2,}/gi, '');
    setTitle(cleanedTitle);
    setExcerpt(cleanedExcerpt);
    if (cleanedBody !== body) setBody(cleanedBody);
    toast.success('शीर्षक, सारांश व बॉडी से अनावश्यक टेक्स्ट/खाली लाइनें साफ़ कर दी गईं!');
  };

  const validate = useCallback(() => {
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = 'कृपया खबर का शीर्षक (Title) लिखें';
    if (!slug.trim()) errs.slug = 'URL Slug आवश्यक है';
    if (!plainBody.trim()) errs.body = 'कृपया खबर की मुख्य सामग्री लिखें';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }, [title, slug, plainBody]);

  const handleSubmit = useCallback(
    async (submitStatus: ArticleStatus) => {
      if (!validate()) {
        toast.error('कृपया आवश्यक फ़ील्ड भरकर दोबारा प्रयास करें');
        return;
      }

      setIsSubmitting(true);
      try {
        const cleanedTitle = cleanPastedHeadline(title);
        const res = await fetch('/api/articles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: cleanedTitle,
            slug: slugMode === 'auto' ? '' : slug.trim(),
            short_description: excerpt.trim() || null,
            content: body,
            category_id: categoryId || null,
            state_id: stateId || null,
            district_id: districtId || null,
            scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
            author_id: authors.length > 0 ? authorId : undefined,
            status: submitStatus,
            is_featured: isFeatured,
            is_breaking: isBreaking,
            seo_title: metaTitle.trim() || null,
            seo_description: metaDescription.trim() || null,
            focus_keyword: focusKeyword.trim() || null,
            featured_image_url: featuredImageUrl || null,
            featured_image_media_id: featuredImageMediaId || null,
            photo_credit: photoCredit.trim() || null,
            image_alt: imageAlt.trim() || null,
            tags: tagList,
          }),
        });

        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || 'Failed to create article');
        }

        try {
          window.localStorage.removeItem(DRAFT_STORAGE_KEY);
        } catch {}
        setIsDirty(false);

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
    },
    [
      validate,
      title,
      slug,
      slugMode,
      excerpt,
      body,
      categoryId,
      stateId,
      districtId,
      scheduledAt,
      authors.length,
      authorId,
      isFeatured,
      isBreaking,
      metaTitle,
      metaDescription,
      focusKeyword,
      featuredImageUrl,
      featuredImageMediaId,
      photoCredit,
      imageAlt,
      tagList,
      router,
    ]
  );

  // Keyboard shortcuts: Ctrl/Cmd+S -> Save Draft, Ctrl/Cmd+Enter -> Publish/Submit
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (!isSubmitting) void handleSubmit('DRAFT');
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!isSubmitting) void handleSubmit(status === 'DRAFT' ? primaryStatus : status);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSubmit, isSubmitting, primaryStatus, status]);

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

  const tabs: Array<{ key: InspectorTab; label: string; icon: typeof Settings2; dot?: boolean }> = [
    { key: 'publish', label: 'Publish', icon: Settings2, dot: !categoryId },
    { key: 'media', label: 'Media', icon: ImageIcon, dot: !featuredImageUrl },
    { key: 'geo', label: 'Geo & Tags', icon: MapPin, dot: tagList.length < 2 },
    { key: 'seo', label: 'SEO', icon: SearchCheck, dot: seoReport.score < 50 },
  ];

  return (
    <div className="max-w-[1360px] mx-auto pb-16 space-y-5">
      {/* ── Sticky Editorial Command Bar ── */}
      <header className="sticky top-0 z-20 -mx-2 sm:mx-0 px-3 sm:px-4 py-2.5 rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white/95 dark:bg-[#0D1526]/95 backdrop-blur-md shadow-sm flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/admin/articles"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/10 text-xs font-bold text-[#101A2C] dark:text-slate-200 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Articles
          </Link>

          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[10px] font-black uppercase tracking-wider border border-amber-200/80 dark:border-amber-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            {status === 'PUBLISHED' ? 'Live' : status === 'IN_REVIEW' ? 'In Review' : 'Draft'}
          </span>

          <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            {wordCount} words · ~{readingTime}m
          </span>

          {lastSavedLabel && (
            <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Auto-saved {lastSavedLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            title="Toggle Zen / Focus Writing Mode"
            className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#101A2C] hover:border-[#C8A45D] text-xs font-bold text-[#101A2C] dark:text-slate-200 transition-colors cursor-pointer"
          >
            {focusMode ? <Minimize2 className="w-3.5 h-3.5 text-[#C8A45D]" /> : <Maximize2 className="w-3.5 h-3.5 text-[#C8A45D]" />}
            <span>{focusMode ? 'Show Sidebar' : 'Focus'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#101A2C] hover:border-[#D71920] text-xs font-bold text-[#101A2C] dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[#D71920]" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSubmit('DRAFT')}
            disabled={isSubmitting}
            title="Ctrl+S"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#101A2C] hover:bg-slate-50 dark:hover:bg-white text-xs font-bold text-[#101A2C] dark:text-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Save Draft</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSubmit(status === 'DRAFT' ? primaryStatus : status)}
            disabled={isSubmitting}
            title="Ctrl+Enter"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold shadow-sm shadow-red-600/20 transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {canPublishDirectly ? 'Publish' : 'Submit'}
          </button>
        </div>
      </header>

      {/* ── Local Draft Recovery Banner ── */}
      {recoverableDraft && (
        <div className="rounded-2xl border border-[#C8A45D]/60 bg-[#FDFBF6] dark:bg-[#101A2C] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#101A2C] dark:text-[#DEC285]">
              पिछला अधूरा ड्राफ्ट मिला!
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-xl">
              {recoverableDraft.title || 'Untitled Draft'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={restoreDraft}
              className="px-3.5 py-1.5 rounded-lg bg-[#D71920] dark:bg-[#D71920] text-white text-xs font-bold hover:opacity-90 cursor-pointer"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={discardDraft}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#24344F] text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-[#D71920] cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Discard
            </button>
          </div>
        </div>
      )}

      {/* ── Main Workspace Grid ── */}
      <div
        className={`grid grid-cols-1 gap-6 items-start ${
          focusMode ? 'max-w-4xl mx-auto' : 'lg:grid-cols-[minmax(0,1fr)_372px]'
        }`}
      >
        {/* LEFT: Writing Sheet */}
        <div className="space-y-5 min-w-0">
          {/* Headline + Slug + Summary */}
          <section className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 sm:p-7 shadow-sm space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-white dark:bg-white/10 text-[#D71920] text-[10px] font-black uppercase tracking-[0.14em]">
                    {selectedCategory ? selectedCategory.name : 'New Story'}
                  </span>
                  {selectedState && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D71920]/10 text-[#D71920] dark:text-rose-300 text-[10px] font-bold">
                      <MapPin className="w-3 h-3" /> {selectedState.name}
                    </span>
                  )}
                </div>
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
                onPaste={(e) => {
                  const pasted = e.clipboardData.getData('text');
                  if (/read\s+more|\n/i.test(pasted)) {
                    e.preventDefault();
                    const clean = cleanPastedHeadline(pasted);
                    setTitle(clean.slice(0, 160));
                    if (!slugEdited) {
                      setSlug(clean ? slugify(clean) : '');
                      setSlugMode('auto');
                    }
                  }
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

            {/* Permalink Bar */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Hash className="w-3 h-3 text-[#D71920]" /> Permalink URL
                  {slugMode === 'ai' && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold tracking-normal">
                      AI SEO
                    </span>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => void requestAiSlug(title, false)}
                  disabled={isGeneratingSlug || title.trim().length < 4}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-white text-[#D71920] border border-[#D71920]/30 hover:bg-[#D71920] hover:text-white dark:bg-white/10 dark:text-red-300 dark:border-red-500/30 dark:hover:bg-[#D71920] dark:hover:text-white disabled:opacity-45 transition-colors cursor-pointer"
                >
                  {isGeneratingSlug && <Loader2 className="w-3 h-3 animate-spin" />}
                  AI English Slug
                </button>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] px-3 py-2 focus-within:border-[#D71920] transition-all">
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
                      if (containsNonAscii(title)) void requestAiSlug(title, true);
                    }}
                    title="Regenerate slug"
                    className="p-1 text-slate-400 hover:text-[#D71920] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {errors.slug && <p className="text-xs text-[#D71920]">{errors.slug}</p>}
            </div>

            {/* Editorial Summary / Deck */}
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
                className="w-full text-sm leading-relaxed text-slate-700 dark:text-slate-200 placeholder:text-slate-400 bg-slate-50/80 dark:bg-[#0B1220] rounded-xl border border-slate-200 dark:border-[#24344F] border-l-[3px] border-l-[#D71920] px-3.5 py-2.5 resize-none focus:bg-white dark:focus:bg-white focus:outline-none transition-all"
              />
            </div>
          </section>

          {/* Compact 1-Click AI Newsroom Toolbar */}
          <ArticleAiToolbar
            title={title}
            bodyPlain={plainBody}
            categoryName={selectedCategory?.name || ''}
            locationName={selectedState?.name}
            keywords={tagList}
            onApplySummary={setExcerpt}
            onApplyDraft={(htmlDraft) => setBody(htmlDraft)}
            onCleanNoise={handleCleanNoise}
          />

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
        </div>

        {/* RIGHT: Compact 4-Tab Sticky Inspector Rail */}
        {!focusMode && (
          <aside className="space-y-4 lg:sticky lg:top-[76px]">
            {/* Readiness + SEO Score Header Card (Clean White + Red Liquid UI) */}
            <div className="rounded-2xl bg-white/95 dark:bg-[#0D1526] backdrop-blur-xl text-[#171A21] dark:text-white p-4 shadow-sm border border-slate-200/90 dark:border-[#1F2D45] border-t-2 border-t-[#D71920] space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block">
                    Readiness
                  </span>
                  <p className="text-2xl font-black tabular-nums mt-0.5 text-[#171A21] dark:text-white">{readyPct}%</p>
                </div>
                <div className="border-l border-slate-200 dark:border-white/15 pl-3">
                  <span className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block">
                    SEO Rank Math
                  </span>
                  <p
                    className={`text-2xl font-black tabular-nums mt-0.5 ${
                      seoReport.score >= 80
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : seoReport.score >= 50
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-[#D71920]'
                    }`}
                  >
                    {seoReport.score}/100
                  </p>
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    readyPct === 100 ? 'bg-emerald-500' : 'bg-[#D71920]'
                  }`}
                  style={{ width: `${readyPct}%` }}
                />
              </div>
              <ul className="grid grid-cols-2 gap-x-2 gap-y-1.5 pt-0.5">
                {checklist.map((item) => (
                  <li
                    key={item.label}
                    className={`flex items-center gap-1.5 text-[10.5px] font-semibold truncate ${
                      item.done ? 'text-emerald-600 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                    ) : (
                      <Circle className="w-3 h-3 shrink-0 opacity-60" />
                    )}
                    <span className="truncate">{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 4-Tab Bar */}
            <div
              className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-white dark:bg-[#0D1526] border border-slate-200/80 dark:border-[#1F2D45] shadow-xs"
              role="tablist"
              aria-label="Article inspector tabs"
            >
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = inspectorTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setInspectorTab(t.key)}
                    className={`relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[10.5px] font-extrabold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#D71920] text-white dark:bg-[#D71920]'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="truncate">{t.label}</span>
                    {t.dot && !active && (
                      <span className="absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full bg-amber-500" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: PUBLISH */}
            {inspectorTab === 'publish' && (
              <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block">
                    Category *
                  </label>
                  <div className="relative">
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full appearance-none rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] pl-3.5 pr-9 py-2.5 text-sm font-semibold text-[#101A2C] dark:text-slate-100 focus:border-[#D71920] outline-none cursor-pointer"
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
                                : 'bg-[#D71920] text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-[#101A2C] dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {authors.length > 0 && (
                  <div className="space-y-1.5">
                    <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block">
                      Author Byline
                    </label>
                    <div className="relative">
                      <select
                        value={authorId || ''}
                        onChange={(e) => setAuthorId(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] pl-3.5 pr-9 py-2 text-xs font-semibold text-[#101A2C] dark:text-slate-100 focus:border-[#D71920] outline-none cursor-pointer"
                      >
                        {authors.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.roleName})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <CalendarClock className="w-3.5 h-3.5 text-[#C8A45D]" /> Schedule (Optional IST)
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#101A2C] dark:text-slate-100 focus:border-[#D71920] outline-none"
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsFeatured((v) => !v)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                      isFeatured
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40'
                        : 'bg-slate-50/70 dark:bg-[#0B1220] border-slate-200/80 dark:border-[#1F2D45]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-xs font-bold text-[#101A2C] dark:text-slate-100">
                      <Star className={`w-4 h-4 ${isFeatured ? 'text-amber-500 fill-amber-500' : 'text-slate-400'}`} />
                      Featured Story
                    </span>
                    <span className={`relative w-9 h-5 rounded-full transition-colors ${isFeatured ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${isFeatured ? 'left-[18px]' : 'left-0.5'}`} />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsBreaking((v) => !v)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                      isBreaking
                        ? 'bg-rose-50 dark:bg-[#D71920]/15 border-rose-300 dark:border-[#D71920]/40'
                        : 'bg-slate-50/70 dark:bg-[#0B1220] border-slate-200/80 dark:border-[#1F2D45]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-xs font-bold text-[#101A2C] dark:text-slate-100">
                      <Flame className={`w-4 h-4 ${isBreaking ? 'text-[#D71920] fill-[#D71920]' : 'text-slate-400'}`} />
                      Breaking News
                    </span>
                    <span className={`relative w-9 h-5 rounded-full transition-colors ${isBreaking ? 'bg-[#D71920]' : 'bg-slate-300 dark:bg-slate-700'}`}>
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${isBreaking ? 'left-[18px]' : 'left-0.5'}`} />
                    </span>
                  </button>
                </div>

                <p className="text-[10.5px] text-slate-400 pt-1 border-t border-slate-100 dark:border-[#1F2D45]">
                  Shortcuts: <code className="font-mono">Ctrl+S</code> Draft · <code className="font-mono">Ctrl+Enter</code> Publish
                </p>
              </div>
            )}

            {/* TAB 2: MEDIA */}
            {inspectorTab === 'media' && (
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
                    Photo Caption / Alt Text (फोटो विवरण)
                  </label>
                  <input
                    type="text"
                    value={imageAlt}
                    onChange={(e) => setImageAlt(e.target.value)}
                    maxLength={220}
                    placeholder="जैसे: दिल्ली-NCR में घने कोहरे से ढका राजमार्ग"
                    className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 focus:border-[#D71920] outline-none"
                  />
                  <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block pt-1">
                    Photo Credit (फोटो क्रेडिट)
                  </label>
                  <input
                    type="text"
                    value={photoCredit}
                    onChange={(e) => setPhotoCredit(e.target.value)}
                    maxLength={160}
                    placeholder="जैसे: PTI, ANI, सोशल मीडिया, Khabar Cut"
                    className="w-full px-3 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 focus:border-[#D71920] outline-none"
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
            )}

            {/* TAB 3: GEO & TAGS */}
            {inspectorTab === 'geo' && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm space-y-3.5">
                  <span className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D71920]" /> State & District (Optional)
                  </span>

                  <div className="relative">
                    <select
                      value={stateId}
                      onChange={(e) => {
                        setStateId(e.target.value);
                        setDistrictId('');
                      }}
                      className="w-full appearance-none rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] pl-3.5 pr-9 py-2 text-xs font-semibold text-[#101A2C] dark:text-slate-100 focus:border-[#D71920] outline-none cursor-pointer"
                    >
                      <option value="">All India / राज्य चुनें…</option>
                      {states.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {stateId && (
                    <div className="relative">
                      <select
                        value={districtId}
                        onChange={(e) => setDistrictId(e.target.value)}
                        disabled={filteredDistricts.length === 0}
                        className="w-full appearance-none rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] pl-3.5 pr-9 py-2 text-xs font-semibold text-[#101A2C] dark:text-slate-100 focus:border-[#D71920] outline-none cursor-pointer disabled:opacity-50"
                      >
                        <option value="">
                          {filteredDistricts.length > 0 ? 'ज़िला चुनें (Optional)…' : 'कोई ज़िला सूचीबद्ध नहीं'}
                        </option>
                        {filteredDistricts.map((dist) => (
                          <option key={dist.id} value={dist.id}>
                            {dist.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  )}
                </div>

                <AutoTagEditor
                  tags={tagList}
                  onChange={setTagList}
                  title={title}
                  excerpt={excerpt}
                  content={plainBody}
                  category={selectedCategory?.name || ''}
                />
              </div>
            )}

            {/* TAB 4: SEO */}
            {inspectorTab === 'seo' && (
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
                onApplyContent={setBody}
                onApplyExcerpt={setExcerpt}
                onApplyPhotoCredit={setPhotoCredit}
                onApplySlug={(nextSlug) => {
                  setSlug(nextSlug);
                  setSlugMode('ai');
                  slugModeRef.current = 'ai';
                }}
                compact
                defaultOpen
              />
            )}
          </aside>
        )}
      </div>

      {/* Live Preview Modal (Desktop / Mobile + Google & WhatsApp Card) */}
      <ArticlePreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={title}
        excerpt={excerpt}
        bodyHtml={body}
        slug={slug}
        categorySlug={categorySlug}
        categoryName={selectedCategory?.name || 'National'}
        featuredImageUrl={featuredImageUrl}
        photoCredit={photoCredit}
        authorName={selectedAuthorName}
        metaTitle={metaTitle}
        metaDescription={metaDescription}
        readingTime={readingTime}
        stateName={selectedState?.name}
      />
    </div>
  );
}
