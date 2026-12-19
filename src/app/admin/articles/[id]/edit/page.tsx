'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft, Loader2, Send, Save, Eye,
  Hash, Image as ImageIcon, ChevronDown, ChevronUp,
  Flame, Star, AlertCircle, Trash2, X, Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { ImageUploader } from '@/components/editor/image-uploader';
import { Portal } from '@/components/ui/portal';
import { RichTextEditor } from '@/components/editor/rich-text-editor';
import { SeoRankPanel } from '@/components/editor/seo-rank-panel';
import { normalizeContentToHtml, stripHtmlToText } from '@/lib/content-format';
import { sanitizeHtml } from '@/utils/sanitize';
import { containsNonAscii } from '@/lib/seo/slug';

interface Category { id: string; name: string; slug: string; }

interface EditArticleProps {
  params: Promise<{ id: string }>;
}

export default function EditArticlePage({ params }: EditArticleProps) {
  const { id } = use(params);
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [originalSlug, setOriginalSlug] = useState('');
  const [originalStatus, setOriginalStatus] = useState('');
  const [isGeneratingSlug, setIsGeneratingSlug] = useState(false);
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<'draft' | 'in_review' | 'approved' | 'published' | 'archived' | 'rejected'>('draft');
  const [scheduledAt, setScheduledAt] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBreaking, setIsBreaking] = useState(false);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [focusKeyword, setFocusKeyword] = useState('');
  const [featuredImageUrl, setFeaturedImageUrl] = useState('');
  const [featuredImageMediaId, setFeaturedImageMediaId] = useState<string | null>(null);
  const [photoCredit, setPhotoCredit] = useState('');
  const [tags, setTags] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    // Load categories
    fetch('/api/categories')
      .then(r => r.json())
      .then(data => setCategories(data.data ?? []))
      .catch(() => toast.error('Failed to load categories'));

    // Load article details
    fetch(`/api/articles/${id}`)
      .then(r => r.json())
      .then(data => {
        const article = data.data || data;
        if (article) {
          setTitle(article.title || '');
          setSlug(article.slug || '');
          setOriginalSlug(article.slug || '');
          setExcerpt(article.short_description || article.excerpt || '');
          setBody(normalizeContentToHtml(article.content));
          setCategoryId(article.category_id || article.categoryId || '');
          const st = String(article.status || 'draft').toLowerCase();
          setOriginalStatus(st);
          setStatus(
            (['draft', 'in_review', 'approved', 'published', 'archived', 'rejected'].includes(st)
              ? st
              : 'draft') as typeof status
          );
          if (article.scheduled_at) {
            const dt = new Date(article.scheduled_at);
            if (!Number.isNaN(dt.getTime())) {
              const pad = (n: number) => String(n).padStart(2, '0');
              setScheduledAt(
                `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`
              );
            }
          }
          setIsFeatured(!!article.is_featured || !!article.isFeatured);
          setIsBreaking(!!article.is_breaking || !!article.isBreaking);
          setMetaTitle(article.seo_title || article.metaTitle || '');
          setMetaDescription(article.seo_description || article.metaDescription || '');
          setFocusKeyword(article.focus_keyword || '');
          setFeaturedImageUrl(article.featured_image?.url || article.featured_image?.public_url || article.featured_image_url || article.featuredImage?.url || '');
          setFeaturedImageMediaId(article.featured_image_id || article.featured_image?.id || null);
          setPhotoCredit(article.featured_image?.caption || '');
          if (article.tags && Array.isArray(article.tags)) {
            setTags(article.tags.map((t: { name?: string; tag?: { name?: string } } | string) => typeof t === 'string' ? t : t.name || t.tag?.name).filter(Boolean).join(', '));
          }
        }
      })
      .catch((err) => {
        toast.error('Failed to load article');
        console.error(err);
      })
      .finally(() => setIsLoading(false));
  }, [id]);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!title.trim()) errs.title = 'Title is required';
    if (!slug.trim()) errs.slug = 'Slug is required';
    if (!body.trim()) errs.body = 'Article body is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (submitStatus?: 'draft' | 'in_review' | 'approved' | 'published' | 'archived' | 'rejected') => {
    const finalStatus = submitStatus || status;
    if (!validate()) {
      toast.error('Please fix the errors before submitting');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/articles/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          slug: slug.trim(),
          short_description: excerpt.trim() || null,
          excerpt: excerpt.trim() || null,
          content: body,
          category_id: categoryId || null,
          status: finalStatus.toUpperCase(),
          scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          is_featured: isFeatured,
          is_breaking: isBreaking,
          seo_title: metaTitle.trim() || null,
          seo_description: metaDescription.trim() || null,
          focus_keyword: focusKeyword.trim() || null,
          featured_image_url: featuredImageUrl || null,
          featured_image_media_id: featuredImageMediaId || null,
          photo_credit: photoCredit.trim() || null,
          tags: tags ? tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to update article');
      }

      toast.success(finalStatus === 'published' ? '🎉 Article updated and published!' : `✅ Article saved as ${finalStatus.toUpperCase()}!`);
      router.push('/admin/articles');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Something went wrong';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    try {
      const res = await fetch(`/api/articles/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete article');
      toast.success('Article deleted successfully');
      router.push('/admin/articles');
    } catch {
      toast.error('Failed to delete article');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-[#D90429]" />
      </div>
    );
  }

  const categorySlug = categories.find((c) => c.id === categoryId)?.slug || 'news';

  const handleGenerateAiSlug = async () => {
    if (title.trim().length < 4) {
      toast.error('पहले खबर का शीर्षक (Title) लिखें');
      return;
    }
    setIsGeneratingSlug(true);
    try {
      const res = await fetch('/api/admin/ai/slug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim() }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.slug) {
        toast.error(json?.error || 'English slug नहीं बन सका');
        return;
      }
      setSlug(json.slug);
      if (errors.slug) setErrors((prev) => ({ ...prev, slug: '' }));
      toast.success(
        json.source === 'ai'
          ? '✨ Clean English SEO slug तैयार है!'
          : 'ASCII transliterated slug तैयार है'
      );
    } catch {
      toast.error('Slug बनाने में समस्या आई');
    } finally {
      setIsGeneratingSlug(false);
    }
  };

  const plainBody = stripHtmlToText(body);
  const wordCount = plainBody ? plainBody.split(/\s+/).length : 0;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  return (
    <div className="max-w-5xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link
          href="/admin/articles"
          className="flex items-center gap-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Articles
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-sm font-semibold px-3 py-2.5 transition-all"
          >
            <Eye className="h-4 w-4" />
            Preview
          </button>
          <button
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 text-sm font-semibold px-3 py-2.5 transition-all"
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-sm font-semibold px-4 py-2.5 transition-all disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save ({status.replace('_', ' ').toUpperCase()})
          </button>
          <button
            onClick={() => handleSubmit('published')}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-sm font-bold px-5 py-2.5 transition-all shadow-md hover:shadow-lg disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Publish
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-5">
          {/* Title */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
            <div>
              <textarea
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Article Title..."
                rows={2}
                className="w-full text-2xl font-extrabold text-zinc-900 dark:text-zinc-50 placeholder-zinc-300 dark:placeholder-zinc-700 bg-transparent resize-none focus:outline-none leading-tight"
              />
              {errors.title && (
                <p className="text-xs text-red-500 flex items-center gap-1 mt-1">
                  <AlertCircle className="h-3 w-3" /> {errors.title}
                </p>
              )}
            </div>

            {/* Slug */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                  <Hash className="h-3 w-3" /> URL Slug
                </label>
                <button
                  type="button"
                  onClick={() => void handleGenerateAiSlug()}
                  disabled={isGeneratingSlug || title.trim().length < 4}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#101A2C] text-[#DEC285] hover:bg-[#1a2942] dark:bg-white/10 dark:text-[#DEC285] dark:hover:bg-white/15 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {isGeneratingSlug ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  AI English Slug
                </button>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 py-2 bg-zinc-50 dark:bg-zinc-900 focus-within:border-[#D90429] focus-within:ring-1 focus-within:ring-[#D90429]/20 transition-all">
                <span className="text-xs font-mono text-zinc-400 shrink-0 hidden sm:block">
                  khabarcut.in/{categorySlug}/
                </span>
                <input
                  value={slug}
                  onChange={e => setSlug(e.target.value)}
                  className="flex-1 min-w-0 text-xs font-mono text-zinc-700 dark:text-zinc-300 bg-transparent focus:outline-none"
                  placeholder="clean-english-seo-slug"
                />
              </div>
              {containsNonAscii(slug) && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Hindi URL detected — बेहतर SEO के लिए <strong>AI English Slug</strong> पर क्लिक करके साफ़ इंग्लिश URL बना सकते हैं।
                </p>
              )}
              {originalStatus === 'published' && slug.trim() && slug.trim() !== originalSlug && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  ध्यान दें: यह खबर पहले से Published है — URL बदलने पर पुराना लिंक बदल जाएगा।
                </p>
              )}
              {errors.slug && (
                <p className="text-xs text-red-500 mt-1">{errors.slug}</p>
              )}
            </div>
          </div>

          {/* Excerpt */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5">
            <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-2">
              Short Summary / Excerpt
            </label>
            <textarea
              value={excerpt}
              onChange={e => setExcerpt(e.target.value)}
              placeholder="Brief overview of the article for cards & SEO..."
              rows={3}
              className="w-full text-sm text-zinc-800 dark:text-zinc-200 placeholder-zinc-400 bg-transparent border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 focus:outline-none focus:border-[#D90429] transition-colors"
            />
          </div>

          {/* Rich Text Editor Body */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-2">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                Article Body
              </label>
              <div className="text-xs text-zinc-400 flex items-center gap-3">
                <span>{wordCount} words</span>
                <span>·</span>
                <span>{readingTime} min read</span>
              </div>
            </div>
            <RichTextEditor
              value={body}
              onChange={setBody}
              placeholder="Write your article content here..."
            />
            {errors.body && (
              <p className="text-xs text-red-500 flex items-center gap-1 mt-1">
                <AlertCircle className="h-3 w-3" /> {errors.body}
              </p>
            )}
          </div>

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
            tags={tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : []}
            onMetaTitleChange={setMetaTitle}
            onMetaDescriptionChange={setMetaDescription}
            onFocusKeywordChange={setFocusKeyword}
            onApplyTags={(nextTags) => setTags(nextTags.join(', '))}
            onApplySlug={setSlug}
          />
        </div>

        {/* Sidebar Settings */}
        <div className="space-y-5">
          {/* Featured Image */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-3">
            <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-1">
              <ImageIcon className="h-3.5 w-3.5 text-[#D90429]" /> Featured Image
            </label>
            <ImageUploader
              value={featuredImageUrl}
              onChange={(url, mediaId) => {
                setFeaturedImageUrl(url);
                setFeaturedImageMediaId(mediaId || null);
              }}
            />
            <div className="space-y-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <label className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                Photo Credit (फोटो क्रेडिट)
              </label>
              <input
                type="text"
                value={photoCredit}
                onChange={(e) => setPhotoCredit(e.target.value)}
                maxLength={160}
                placeholder="जैसे: PTI, ANI, सोशल मीडिया, Khabar Cut"
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 placeholder:text-zinc-400 focus:bg-white dark:focus:bg-zinc-950 focus:border-[#D90429] outline-none transition-all"
              />
              <div className="flex flex-wrap gap-1.5">
                {['Khabar Cut', 'फाइल फोटो', 'PTI', 'ANI', 'सोशल मीडिया'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPhotoCredit(preset)}
                    className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-red-50 hover:text-[#D90429] dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-zinc-400">
                खाली छोड़ने पर ऑटोमैटिक लेखक का नाम / Khabar Cut दिखेगा।
              </p>
            </div>
          </div>

          {/* Publish Settings */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4">
            <button
              onClick={() => setSettingsOpen(!settingsOpen)}
              className="flex items-center justify-between w-full text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider"
            >
              <span>Publish Settings</span>
              {settingsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {settingsOpen && (
              <div className="space-y-4 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                {/* Workflow Status */}
                <div>
                  <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block mb-1.5">
                    Editorial Status
                  </label>
                  <div className="relative">
                    <select
                      value={status}
                      onChange={e => setStatus(e.target.value as typeof status)}
                      className="w-full appearance-none text-xs font-semibold bg-slate-50/80 dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] rounded-xl pl-3.5 pr-9 py-2.5 text-[#101A2C] dark:text-slate-200 focus:outline-none focus:border-[#D71920] cursor-pointer"
                    >
                      <option value="draft">Draft</option>
                      <option value="in_review">In Review</option>
                      <option value="approved">Approved</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Scheduled Publish Timestamp */}
                <div>
                  <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block mb-1.5">
                    Schedule Publish (Optional)
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={e => setScheduledAt(e.target.value)}
                    className="w-full text-xs bg-slate-50/80 dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] rounded-xl px-3.5 py-2 text-[#101A2C] dark:text-slate-200 focus:outline-none focus:border-[#D71920]"
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 block mb-1.5">
                    Category
                  </label>
                  <div className="relative">
                    <select
                      value={categoryId}
                      onChange={e => setCategoryId(e.target.value)}
                      className="w-full appearance-none text-xs font-semibold bg-slate-50/80 dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] rounded-xl pl-3.5 pr-9 py-2.5 text-[#101A2C] dark:text-slate-200 focus:outline-none focus:border-[#D71920] cursor-pointer"
                    >
                      <option value="">Select Category…</option>
                      {categories.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Flags */}
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={e => setIsFeatured(e.target.checked)}
                      className="rounded text-[#D90429] focus:ring-[#D90429]"
                    />
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" /> Featured Article
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isBreaking}
                      onChange={e => setIsBreaking(e.target.checked)}
                      className="rounded text-[#D90429] focus:ring-[#D90429]"
                    />
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-red-500 fill-red-500" /> Breaking News Ticker
                    </span>
                  </label>
                </div>

                {/* Tags */}
                <div>
                  <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                    Tags (Comma separated)
                  </label>
                  <input
                    value={tags}
                    onChange={e => setTags(e.target.value)}
                    placeholder="e.g. politics, india, news"
                    className="w-full text-xs bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 rounded-xl px-3 py-2 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-[#D90429]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {previewOpen && (
        <Portal lockScroll onEscape={() => setPreviewOpen(false)}>
          <div
            className="fixed inset-0 z-[9000] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPreviewOpen(false)}
          >
          <div
            className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
              <span className="text-xs font-black uppercase tracking-wider text-[#D90429]">
                Article Preview ({status.toUpperCase()})
              </span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h1 className="text-2xl font-black text-zinc-900 dark:text-zinc-50 leading-tight">
              {title || 'Untitled Article'}
            </h1>
            {excerpt && (
              <p className="text-sm text-zinc-500 border-l-4 border-[#D90429] pl-3">
                {excerpt}
              </p>
            )}
            {featuredImageUrl && (
              <img
                src={featuredImageUrl}
                alt={title || 'Featured'}
                className="w-full max-h-72 object-cover rounded-xl border border-zinc-200 dark:border-zinc-800"
              />
            )}
            <div
              className="prose prose-sm sm:prose-base dark:prose-invert max-w-none"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(body || '<p>कोई सामग्री नहीं</p>') }}
            />
          </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
