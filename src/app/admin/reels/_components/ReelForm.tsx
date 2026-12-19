'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Film,
  FolderOpen,
  Heart,
  Image as ImageIcon,
  Loader2,
  Play,
  Sparkles,
  Upload,
  Youtube,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MediaPicker } from '@/components/admin/media-picker';
import { uploadFileDirect } from '@/lib/signed-upload';
import { createReel, updateReel } from '@/features/videos/actions';
import type { ReelRecord, VideoStatus } from '@/features/videos/types';
import { formatDuration, parseYouTubeId } from '@/lib/reels-utils';

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface ArticleOption {
  id: string;
  title: string;
  slug: string;
}

interface ReelFormProps {
  mode: 'create' | 'edit';
  categories: CategoryOption[];
  articles: ArticleOption[];
  initialReel?: ReelRecord | null;
}

export function ReelForm({ mode, categories, articles, initialReel }: ReelFormProps) {
  const router = useRouter();

  const [title, setTitle] = React.useState(initialReel?.title || '');
  const [slug, setSlug] = React.useState(initialReel?.slug || '');
  const [description, setDescription] = React.useState(initialReel?.description || '');
  const [videoUrl, setVideoUrl] = React.useState(initialReel?.video_url || '');
  const [thumbnailUrl, setThumbnailUrl] = React.useState(initialReel?.thumbnail_url || '');
  const [duration, setDuration] = React.useState<string>(
    initialReel?.duration ? String(initialReel.duration) : '40'
  );
  const [categoryId, setCategoryId] = React.useState(initialReel?.category_id || '');
  const [articleId, setArticleId] = React.useState(initialReel?.article_id || '');
  const [ctaLabel, setCtaLabel] = React.useState(
    initialReel?.cta_label || 'पूरी खबर पढ़ें'
  );
  const [aspectRatio, setAspectRatio] = React.useState<'9:16' | '4:5' | '16:9'>(
    (initialReel?.aspect_ratio as '9:16' | '4:5' | '16:9') || '9:16'
  );
  const [sortOrder, setSortOrder] = React.useState<string>(
    String(initialReel?.sort_order ?? 10)
  );
  const [status, setStatus] = React.useState<VideoStatus>(
    initialReel?.status || 'PUBLISHED'
  );
  const [isFeatured, setIsFeatured] = React.useState<boolean>(
    initialReel?.is_featured ?? true
  );

  const [uploadingVideo, setUploadingVideo] = React.useState(false);
  const [uploadingThumb, setUploadingThumb] = React.useState(false);
  const [uploadStatus, setUploadStatus] = React.useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = React.useState<'video' | 'thumbnail' | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const previewVideoRef = React.useRef<HTMLVideoElement | null>(null);

  const uploadViaSignedUrl = async (file: File, kind: 'video' | 'thumbnail') => {
    const isVideo = kind === 'video';
    if (isVideo) setUploadingVideo(true);
    else setUploadingThumb(true);
    setErrorMsg(null);
    setUploadStatus(
      isVideo
        ? `सीधे स्टोरेज में अपलोड हो रहा है (${(file.size / (1024 * 1024)).toFixed(1)} MB)...`
        : 'थंबनेल स्टोरेज में अपलोड हो रहा है...'
    );

    try {
      const uploaded = await uploadFileDirect(file, kind);
      if (isVideo) {
        setVideoUrl(uploaded.url);
        setUploadStatus('वीडियो सफलतापूर्वक अपलोड हो गया!');
        toast.success('वीडियो अपलोड हो गया!');
      } else {
        setThumbnailUrl(uploaded.url);
        setUploadStatus('थंबनेल अपलोड हो गया!');
        toast.success('थंबनेल अपलोड हो गया!');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setErrorMsg(msg);
      setUploadStatus(null);
      toast.error(msg);
    } finally {
      if (isVideo) setUploadingVideo(false);
      else setUploadingThumb(false);
    }
  };

  const handleCaptureFrame = async () => {
    const vid = previewVideoRef.current;
    if (!vid || !vid.videoWidth || !vid.videoHeight) {
      toast.error('पहले वीडियो प्रीव्यू लोड होने दें');
      return;
    }
    setUploadingThumb(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = vid.videoWidth;
      canvas.height = vid.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.88)
      );
      if (!blob) throw new Error('फ्रेम कैप्चर करने में समस्या आई');
      const thumbFile = new File([blob], `reel-cover-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const uploaded = await uploadFileDirect(thumbFile, 'thumbnail');
      setThumbnailUrl(uploaded.url);
      toast.success('वीडियो से कवर थंबनेल बन गया!');
    } catch {
      toast.error('बाहरी वीडियो CORS के कारण ऑटो-थंबनेल ब्लॉक है — कृपया अलग इमेज अपलोड करें');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        description: description.trim() || null,
        videoUrl: videoUrl.trim(),
        thumbnailUrl: thumbnailUrl.trim() || null,
        duration: duration ? Number(duration) : null,
        categoryId: categoryId || null,
        articleId: articleId || null,
        ctaLabel: ctaLabel.trim() || 'पूरी खबर पढ़ें',
        aspectRatio,
        sortOrder: Number(sortOrder) || 0,
        status,
        isFeatured,
      };

      if (mode === 'edit' && initialReel?.id) {
        await updateReel(initialReel.id, payload);
      } else {
        await createReel(payload);
      }

      toast.success(mode === 'edit' ? 'रील सफलतापूर्वक अपडेट हुई!' : 'नई रील पब्लिश हो गई!');
      router.push('/admin/reels');
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save reel';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const ytPreviewId = parseYouTubeId(videoUrl);
  const selectedCategoryName =
    categories.find((c) => c.id === categoryId)?.name || 'ब्रेकिंग रील';
  const selectedArticleTitle =
    articles.find((a) => a.id === articleId)?.title || '';

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/reels"
            className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-black text-zinc-900 dark:text-white flex items-center gap-2">
              <Film className="w-5 h-5 text-[#D90429]" />
              {mode === 'edit' ? 'रील संपादित करें (Edit Reel)' : 'नई न्यूज़ रील जोड़ें (New Reel)'}
            </h1>
            <p className="text-xs text-zinc-500">
              डायरेक्ट MP4/WebM अपलोड (50MB तक) या YouTube Shorts लिंक + लाइव 9:16 प्रीव्यू
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <Card className="xl:col-span-8 border-zinc-200 dark:border-zinc-800 shadow-sm">
          <CardHeader className="border-b border-zinc-100 dark:border-zinc-800/80 pb-4">
            <CardTitle className="text-base font-bold">रील विवरण और मीडिया</CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs font-bold text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              {uploadStatus && !errorMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  {(uploadingVideo || uploadingThumb) && (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  )}
                  <span>{uploadStatus}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                  रील शीर्षक (Headline) *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="उदा. परिसीमन 2026: लोकसभा में 363-166 से पास बिल का पूरा गणित"
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#D90429]/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                  संक्षिप्त विवरण (Caption / Summary)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="40-60 सेकंड की खबर का मुख्य सार जो रील ओवरले पर दिखेगा..."
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#D90429]/30"
                />
              </div>

              {/* Video Source + Direct Signed Upload */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 bg-zinc-50/50 dark:bg-zinc-900/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5">
                    <Youtube className="w-4 h-4 text-[#D90429]" />
                    वीडियो फ़ाइल या URL (MP4 / WebM / YouTube Shorts) *
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPickerTarget('video')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 text-xs font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Library
                    </button>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold transition-colors">
                      {uploadingVideo ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      MP4 / WebM / MOV अपलोड (50MB)
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg"
                        className="hidden"
                        disabled={uploadingVideo}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadViaSignedUrl(file, 'video');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                <input
                  type="url"
                  required
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://...mp4 या https://youtube.com/shorts/..."
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#D90429]/30"
                />
              </div>

              {/* Thumbnail Source + Direct Upload */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 bg-zinc-50/50 dark:bg-zinc-900/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-sky-500" />
                    पॉस्टर थंबनेल (9:16 Cover Image)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {videoUrl && !ytPreviewId && (
                      <button
                        type="button"
                        onClick={() => void handleCaptureFrame()}
                        disabled={uploadingThumb}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300 text-xs font-bold hover:bg-sky-100 transition-colors"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        वीडियो फ्रेम से बनाएं
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPickerTarget('thumbnail')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 text-xs font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Library
                    </button>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-colors">
                      {uploadingThumb ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      थंबनेल अपलोड करें
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        disabled={uploadingThumb}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadViaSignedUrl(file, 'thumbnail');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>

                <input
                  type="url"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#D90429]/30"
                />
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    श्रेणी (Category)
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2.5 focus:outline-none"
                  >
                    <option value="">सामान्य (General)</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    अवधि (Duration Sec)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2.5 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    स्थिति (Status)
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as VideoStatus)}
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2.5 focus:outline-none"
                  >
                    <option value="PUBLISHED">Published (लाइव)</option>
                    <option value="DRAFT">Draft (ड्राफ्ट)</option>
                    <option value="PROCESSING">Processing</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>
              </div>

              {/* Linked Full News Article + CTA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    जुड़ी पूरी खबर (Linked Article CTA)
                  </label>
                  <select
                    value={articleId}
                    onChange={(e) => setArticleId(e.target.value)}
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2.5 focus:outline-none"
                  >
                    <option value="">कोई लिंक नहीं</option>
                    {articles.map((art) => (
                      <option key={art.id} value={art.id}>
                        {art.title.slice(0, 75)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    बटन टेक्स्ट (CTA Label)
                  </label>
                  <input
                    type="text"
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="पूरी खबर पढ़ें"
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2.5 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    आस्पेक्ट रेशियो
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value as '9:16' | '4:5' | '16:9')}
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2.5 focus:outline-none"
                  >
                    <option value="9:16">9:16 Vertical (Reels)</option>
                    <option value="4:5">4:5 Portrait</option>
                    <option value="16:9">16:9 Widescreen</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    ऑर्डर प्राथमिकता (Sort Order)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2.5 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    कस्टम स्लग (Optional)
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="auto-generated"
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 py-2.5 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#D90429]"
                />
                <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  होमपेज पर फ़ीचर करें (Show on Homepage Khabar Cut Reels Shelf)
                </span>
              </label>

              <div className="flex justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
                <Link href="/admin/reels">
                  <Button type="button" variant="outline" disabled={submitting}>
                    रद्द करें
                  </Button>
                </Link>
                <Button
                  type="submit"
                  disabled={submitting || uploadingVideo || uploadingThumb}
                  className="bg-[#D90429] hover:bg-red-700 text-white font-bold gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {mode === 'edit' ? 'बदलाव सेव करें' : 'रील पब्लिश करें'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right Live 9:16 Smartphone Preview */}
        <div className="xl:col-span-4 flex flex-col items-center gap-3 sticky top-20">
          <div className="text-xs font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#D90429]" />
            लाइव 9:16 मोबाइल प्रीव्यू
          </div>

          <div className="w-[290px] aspect-[9/16] rounded-[32px] border-[6px] border-zinc-900 bg-black overflow-hidden relative shadow-2xl">
            {ytPreviewId ? (
              <iframe
                src={`https://www.youtube.com/embed/${ytPreviewId}?mute=1&playsinline=1&rel=0`}
                title="Reel preview"
                className="w-full h-full border-0"
              />
            ) : videoUrl ? (
              <video
                ref={previewVideoRef}
                crossOrigin="anonymous"
                src={videoUrl}
                poster={thumbnailUrl || undefined}
                controls
                muted
                loop
                playsInline
                onLoadedMetadata={(e) => {
                  const sec = Math.round(e.currentTarget.duration || 0);
                  if (sec > 0 && mode === 'create') {
                    setDuration(String(sec));
                  }
                }}
                className="w-full h-full object-cover"
              />
            ) : thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt="Preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 p-6 text-center gap-2">
                <Play className="w-10 h-10 opacity-40" />
                <p className="text-xs font-medium">
                  वीडियो अपलोड करें या लिंक पेस्ट करें, यहाँ रीयल-टाइम 9:16 प्रीव्यू दिखेगा
                </p>
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />

            <div className="pointer-events-none absolute top-3 inset-x-3 flex items-center justify-between">
              <span className="px-2 py-0.5 rounded-full bg-[#D90429] text-white text-[9px] font-black">
                {selectedCategoryName}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-black/60 text-white text-[9px] font-bold">
                {formatDuration(Number(duration || 40))}
              </span>
            </div>

            <div className="pointer-events-none absolute right-2.5 bottom-20 flex flex-col items-center gap-2.5 text-white">
              <span className="w-8 h-8 rounded-full bg-black/50 flex items-center justify-center">
                <Heart className="w-4 h-4" />
              </span>
            </div>

            <div className="pointer-events-none absolute bottom-3 left-3 right-12 space-y-1.5 text-white">
              <div className="flex items-center gap-1 text-[10px] font-bold">
                <span>खबर कट न्यूज़</span>
                <CheckCircle2 className="w-3 h-3 text-sky-400" />
              </div>
              <p className="text-xs font-extrabold line-clamp-2 leading-snug">
                {title || 'यहाँ आपकी रील का मुख्य शीर्षक दिखाई देगा...'}
              </p>
              {selectedArticleTitle && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/20 backdrop-blur-sm text-[10px] font-extrabold">
                  {ctaLabel || 'पूरी खबर पढ़ें'} <ArrowUpRight className="w-3 h-3" />
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {pickerTarget && (
        <MediaPicker
          accept={pickerTarget === 'video' ? 'VIDEO' : 'IMAGE'}
          onSelect={(media) => {
            if (pickerTarget === 'video') {
              setVideoUrl(media.url);
              toast.success('लाइब्रेरी से वीडियो चुना गया');
            } else {
              setThumbnailUrl(media.url);
              toast.success('लाइब्रेरी से थंबनेल चुना गया');
            }
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </div>
  );
}
