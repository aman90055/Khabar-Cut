'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { revalidateTag } from '@/lib/cache';
import { CACHE_TAGS, CACHE_PATHS } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { generateSlug } from '@/lib/utils';
import { createVideoSchema, updateVideoSchema } from './schemas';
import type { CreateVideoInput, UpdateVideoInput } from './types';

function inferMediaType(videoUrl: string, explicit?: string): 'MP4' | 'YOUTUBE' | 'HLS' {
  if (explicit === 'YOUTUBE' || explicit === 'HLS' || explicit === 'MP4') {
    return explicit;
  }
  const lower = videoUrl.toLowerCase();
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YOUTUBE';
  if (lower.includes('.m3u8')) return 'HLS';
  return 'MP4';
}

function revalidateReelCaches() {
  revalidateTag(CACHE_TAGS.VIDEOS);
  revalidateTag(CACHE_TAGS.REELS);
  revalidatePath(CACHE_PATHS.HOME);
  revalidatePath(CACHE_PATHS.REELS);
  revalidatePath('/videos');
  revalidatePath(CACHE_PATHS.ADMIN_VIDEOS);
  revalidatePath(CACHE_PATHS.ADMIN_REELS);
}

export async function createVideo(input: CreateVideoInput) {
  const staffUser = await requireStaff();
  const validated = createVideoSchema.parse(input);
  const supabase = createAdminClient();

  const baseSlug = validated.slug || generateSlug(validated.title) || 'reel';
  const slug = `${baseSlug}-${crypto.randomUUID().slice(0, 6)}`;

  let authorId = validated.authorId || null;
  if (!authorId) {
    const { data: ownAuthor } = await supabase
      .from('authors')
      .select('id')
      .eq('user_id', staffUser.id)
      .is('deleted_at', null)
      .maybeSingle();
    authorId = ownAuthor?.id || null;
  }

  if (!authorId) {
    const { data: authors } = await supabase
      .from('authors')
      .select('id')
      .is('deleted_at', null)
      .limit(1);
    authorId = authors && authors.length > 0 ? authors[0].id : null;
  }

  if (!authorId) {
    throw new Error('No author profile found');
  }

  const now = new Date().toISOString();
  const mediaType = inferMediaType(validated.videoUrl, validated.mediaType);

  const { data: video, error } = await supabase
    .from('videos')
    .insert({
      id: crypto.randomUUID(),
      title: validated.title,
      slug,
      description: validated.description || null,
      video_url: validated.videoUrl,
      thumbnail_url: validated.thumbnailUrl || null,
      duration: validated.duration || null,
      category_id: validated.categoryId || null,
      article_id: validated.articleId || null,
      cta_label: validated.ctaLabel || 'पूरी खबर पढ़ें',
      aspect_ratio: validated.aspectRatio || '9:16',
      media_type: mediaType,
      sort_order: validated.sortOrder ?? 0,
      status: validated.status || 'PUBLISHED',
      is_featured: validated.isFeatured ?? false,
      author_id: authorId,
      created_at: now,
      updated_at: now,
    })
    .select('*, category:categories!category_id(*), author:authors!author_id(*), article:articles!article_id(id, title, slug)')
    .single();

  if (error) {
    throw new Error(`Failed to create reel: ${error.message}`);
  }

  revalidateReelCaches();
  return { success: true, data: video };
}

export async function updateVideo(id: string, input: UpdateVideoInput) {
  await requireStaff();
  const validated = updateVideoSchema.parse({ ...input, id });
  const supabase = createAdminClient();

  const { data: oldVideo, error: fetchErr } = await supabase
    .from('videos')
    .select('id, slug')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr || !oldVideo) {
    throw new Error('Reel not found');
  }

  const slug = validated.slug || oldVideo.slug;
  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (validated.title !== undefined) updateData.title = validated.title;
  if (slug !== undefined) updateData.slug = slug;
  if (validated.description !== undefined) updateData.description = validated.description;
  if (validated.videoUrl !== undefined) {
    updateData.video_url = validated.videoUrl;
    updateData.media_type = inferMediaType(validated.videoUrl, validated.mediaType);
  } else if (validated.mediaType !== undefined) {
    updateData.media_type = validated.mediaType;
  }
  if (validated.thumbnailUrl !== undefined) updateData.thumbnail_url = validated.thumbnailUrl;
  if (validated.duration !== undefined) updateData.duration = validated.duration;
  if (validated.categoryId !== undefined) updateData.category_id = validated.categoryId;
  if (validated.articleId !== undefined) updateData.article_id = validated.articleId;
  if (validated.ctaLabel !== undefined) updateData.cta_label = validated.ctaLabel;
  if (validated.aspectRatio !== undefined) updateData.aspect_ratio = validated.aspectRatio;
  if (validated.sortOrder !== undefined) updateData.sort_order = validated.sortOrder;
  if (validated.status !== undefined) updateData.status = validated.status;
  if (validated.isFeatured !== undefined) updateData.is_featured = validated.isFeatured;

  const { data: video, error } = await supabase
    .from('videos')
    .update(updateData)
    .eq('id', id)
    .select('*, category:categories!category_id(*), author:authors!author_id(*), article:articles!article_id(id, title, slug)')
    .single();

  if (error) {
    throw new Error(`Failed to update reel: ${error.message}`);
  }

  revalidateReelCaches();
  return { success: true, data: video };
}

export async function deleteVideo(id: string) {
  await requireStaff();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('videos')
    .update({
      deleted_at: new Date().toISOString(),
      status: 'ARCHIVED',
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);

  if (error) {
    throw new Error(`Failed to delete reel: ${error.message}`);
  }

  revalidateReelCaches();
  return { success: true };
}

export async function publishVideo(id: string) {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: video, error } = await supabase
    .from('videos')
    .update({ status: 'PUBLISHED', updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*, category:categories!category_id(*), author:authors!author_id(*)')
    .single();

  if (error) {
    throw new Error(`Failed to publish reel: ${error.message}`);
  }

  revalidateReelCaches();
  return { success: true, data: video };
}

export async function toggleReelFeatured(id: string, isFeatured: boolean) {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: video, error } = await supabase
    .from('videos')
    .update({ is_featured: isFeatured, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, is_featured')
    .single();

  if (error) {
    throw new Error(`Failed to toggle featured state: ${error.message}`);
  }

  revalidateReelCaches();
  return { success: true, data: video };
}

// Semantic Reels aliases
export const createReel = createVideo;
export const updateReel = updateVideo;
export const deleteReel = deleteVideo;
export const publishReel = publishVideo;
