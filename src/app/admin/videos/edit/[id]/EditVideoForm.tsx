'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { updateVideo } from '@/features/videos/actions';
import { uploadFileDirect } from '@/lib/signed-upload';
import { MediaPicker } from '@/components/admin/media-picker';
import { parseYouTubeId } from '@/lib/reels-utils';
import { ArrowLeft, FolderOpen, Loader2, Upload } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

const schema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(250),
  slug: z.string().optional(),
  description: z.string().max(1000).optional(),
  videoUrl: z.string().url('Invalid video URL'),
  thumbnailUrl: z.string().url('Invalid thumbnail URL').or(z.literal('')).optional().nullable(),
  duration: z.coerce.number().int().positive().optional().nullable(),
  categoryId: z.string().uuid().or(z.literal('')).optional().nullable(),
  status: z.enum(['DRAFT', 'PROCESSING', 'PUBLISHED', 'ARCHIVED']),
  isFeatured: z.boolean(),
});

type FormInput = z.infer<typeof schema>;

interface EditVideoFormProps {
  video: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    videoUrl: string;
    thumbnailUrl: string | null;
    duration: number | null;
    categoryId: string | null;
    status: 'DRAFT' | 'PROCESSING' | 'PUBLISHED' | 'ARCHIVED';
    isFeatured: boolean;
  };
  categories: Array<{ id: string; name: string }>;
}

export function EditVideoForm({ video, categories }: EditVideoFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [uploadingVideo, setUploadingVideo] = React.useState(false);
  const [uploadingThumb, setUploadingThumb] = React.useState(false);
  const [pickerTarget, setPickerTarget] = React.useState<'video' | 'thumbnail' | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<FormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: video.title,
      slug: video.slug,
      description: video.description || '',
      videoUrl: video.videoUrl,
      thumbnailUrl: video.thumbnailUrl || '',
      duration: video.duration,
      categoryId: video.categoryId || '',
      status: video.status,
      isFeatured: video.isFeatured,
    },
  });

  const watchedVideoUrl = useWatch({ control, name: 'videoUrl' });
  const watchedThumbUrl = useWatch({ control, name: 'thumbnailUrl' });
  const ytId = parseYouTubeId(watchedVideoUrl || '');

  const handleDirectUpload = async (file: File, kind: 'video' | 'thumbnail') => {
    if (kind === 'video') setUploadingVideo(true);
    else setUploadingThumb(true);
    try {
      const res = await uploadFileDirect(file, kind);
      if (kind === 'video') {
        setValue('videoUrl', res.url, { shouldValidate: true });
        toast.success('वीडियो सफलतापूर्वक अपलोड हो गया');
      } else {
        setValue('thumbnailUrl', res.url, { shouldValidate: true });
        toast.success('थंबनेल अपलोड हो गया');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      if (kind === 'video') setUploadingVideo(false);
      else setUploadingThumb(false);
    }
  };

  const onSubmit = async (data: FormInput) => {
    setIsSubmitting(true);
    try {
      const res = await updateVideo(video.id, {
        id: video.id,
        title: data.title,
        slug: data.slug?.trim() || undefined,
        description: data.description?.trim() || null,
        videoUrl: data.videoUrl,
        thumbnailUrl: data.thumbnailUrl || null,
        duration: data.duration || null,
        categoryId: !data.categoryId || data.categoryId === 'null' ? null : data.categoryId,
        status: data.status,
        isFeatured: data.isFeatured,
      });

      if (res.success) {
        toast.success('Video updated successfully');
        router.push('/admin/reels');
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update video story');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/reels"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <span className="text-zinc-300 dark:text-zinc-700">/</span>
        <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">Edit Video Story</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Video Title</label>
              <input
                type="text"
                {...register('title')}
                className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none"
              />
              {errors.title && <p className="text-xs text-red-500">{errors.title.message}</p>}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Slug (Optional)</label>
              <input
                type="text"
                {...register('slug')}
                className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Description</label>
              <textarea
                {...register('description')}
                rows={3}
                className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-3 focus:outline-none resize-none"
              />
            </div>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 bg-zinc-50/40 dark:bg-zinc-900/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">
                  Video File / Stream URL (MP4 / WebM / MOV / YouTube) *
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerTarget('video')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Library
                  </button>
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold">
                    {uploadingVideo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    Upload Video (50MB)
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg"
                      className="hidden"
                      disabled={uploadingVideo}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleDirectUpload(file, 'video');
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
              <input
                type="text"
                {...register('videoUrl')}
                className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-2.5 focus:outline-none"
              />
              {errors.videoUrl && <p className="text-xs text-red-500">{errors.videoUrl.message}</p>}
            </div>

            {watchedVideoUrl && (
              <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-black aspect-video max-w-md">
                {ytId ? (
                  <iframe
                    src={`https://www.youtube.com/embed/${ytId}`}
                    title="Video preview"
                    className="w-full h-full border-0"
                  />
                ) : (
                  <video
                    src={watchedVideoUrl}
                    poster={watchedThumbUrl || undefined}
                    controls
                    muted
                    className="w-full h-full object-contain"
                    onLoadedMetadata={(e) => {
                      const sec = Math.round(e.currentTarget.duration || 0);
                      if (sec > 0 && !video.duration) setValue('duration', sec);
                    }}
                  />
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Thumbnail Image URL</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPickerTarget('thumbnail')}
                      className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300 hover:underline"
                    >
                      Library
                    </button>
                    <label className="cursor-pointer text-[11px] font-bold text-[#D90429] hover:underline">
                      {uploadingThumb ? 'Uploading...' : '+ Upload'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        className="hidden"
                        disabled={uploadingThumb}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleDirectUpload(file, 'thumbnail');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
                <input
                  type="text"
                  {...register('thumbnailUrl')}
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none"
                />
                {errors.thumbnailUrl && <p className="text-xs text-red-500">{errors.thumbnailUrl.message}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Duration (Seconds)</label>
                <input
                  type="number"
                  {...register('duration')}
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Category</label>
                <select
                  {...register('categoryId')}
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none"
                >
                  <option value="">None (Top Level)</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider">Status</label>
                <select
                  {...register('status')}
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input type="checkbox" id="isFeatured" {...register('isFeatured')} className="h-4 w-4 text-red-600 focus:ring-red-500 border-zinc-300 rounded" />
              <label htmlFor="isFeatured" className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Mark as Featured Video (Shown on Homepage Reels Shelf)
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-zinc-150 dark:border-zinc-800">
              <Link href="/admin/reels">
                <Button variant="outline" type="button" disabled={isSubmitting} className="font-semibold">
                  Cancel
                </Button>
              </Link>
              <Button disabled={isSubmitting || uploadingVideo || uploadingThumb} type="submit" className="font-semibold gap-2 bg-[#D90429] hover:bg-red-700 text-white">
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {pickerTarget && (
        <MediaPicker
          accept={pickerTarget === 'video' ? 'VIDEO' : 'IMAGE'}
          onSelect={(media) => {
            if (pickerTarget === 'video') {
              setValue('videoUrl', media.url, { shouldValidate: true });
            } else {
              setValue('thumbnailUrl', media.url, { shouldValidate: true });
            }
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      )}
    </div>
  );
}
