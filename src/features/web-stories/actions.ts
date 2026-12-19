'use server';

import { revalidatePath } from 'next/cache';
import { revalidateTag } from '@/lib/cache';
import { CACHE_TAGS, CACHE_PATHS } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { generateSlug } from '@/lib/utils';
import { createWebStorySchema, updateWebStorySchema } from './schemas';
import type { CreateWebStoryInput, UpdateWebStoryInput } from './types';

export async function createWebStory(input: CreateWebStoryInput) {
  const staffUser = await requireStaff();
  const validated = createWebStorySchema.parse(input);
  const supabase = createAdminClient();

  const { data: ownAuthor } = await supabase.from('authors').select('id').eq('user_id', staffUser.id).is('deleted_at', null).maybeSingle();
  let authorId = ownAuthor?.id || null;
  if (!authorId) {
    const { data: authors } = await supabase.from('authors').select('id').is('deleted_at', null).limit(1);
    authorId = authors && authors.length > 0 ? authors[0].id : null;
  }

  if (!authorId) {
    throw new Error('Author profile not found');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const rawSlug = validated.slug || generateSlug(validated.title);
  const slug = rawSlug ? `${rawSlug}-${id.slice(0, 6)}` : `story-${id.slice(0, 8)}`;

  const { data: story, error } = await supabase
    .from('web_stories')
    .insert({
      id,
      title: validated.title,
      slug,
      cover_image: validated.coverImage || null,
      slides: validated.slides,
      status: validated.status || 'DRAFT',
      author_id: authorId,
      published_at: validated.status === 'PUBLISHED' ? now : null,
      updated_at: now,
    })
    .select('*, author:authors!author_id(id, display_name, avatar_url)')
    .single();

  if (error) {
    throw new Error(`Failed to create web story: ${error.message}`);
  }

  revalidateTag(CACHE_TAGS.WEB_STORIES);
  revalidatePath(CACHE_PATHS.ADMIN_WEB_STORIES);

  return { success: true, data: story };
}

export async function updateWebStory(id: string, input: UpdateWebStoryInput) {
  await requireStaff();
  const validated = updateWebStorySchema.parse({ ...input, id });
  const supabase = createAdminClient();

  const { data: oldStory, error: fetchErr } = await supabase
    .from('web_stories')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr || !oldStory) {
    throw new Error('Web story not found');
  }

  const slug = validated.title ? (validated.slug || generateSlug(validated.title)) : oldStory.slug;

  const updateData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (validated.title !== undefined) updateData.title = validated.title;
  if (slug !== undefined) updateData.slug = slug;
  if (validated.coverImage !== undefined) updateData.cover_image = validated.coverImage;
  if (validated.slides !== undefined) updateData.slides = validated.slides;
  if (validated.status !== undefined) {
    updateData.status = validated.status;
    if (validated.status === 'PUBLISHED' && oldStory.status !== 'PUBLISHED') {
      updateData.published_at = new Date().toISOString();
    }
  }

  const { data: story, error: updateErr } = await supabase
    .from('web_stories')
    .update(updateData)
    .eq('id', id)
    .select('*, author:authors!author_id(id, display_name, avatar_url)')
    .single();

  if (updateErr) {
    throw new Error(`Failed to update web story: ${updateErr.message}`);
  }

  revalidateTag(CACHE_TAGS.WEB_STORIES);
  revalidatePath(CACHE_PATHS.ADMIN_WEB_STORIES);

  return { success: true, data: story };
}

export async function deleteWebStory(id: string) {
  await requireStaff();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('web_stories')
    .update({ deleted_at: new Date().toISOString(), status: 'ARCHIVED' })
    .eq('id', id);

  if (error) {
    throw new Error(`Failed to delete web story: ${error.message}`);
  }

  revalidateTag(CACHE_TAGS.WEB_STORIES);
  revalidatePath(CACHE_PATHS.ADMIN_WEB_STORIES);

  return { success: true };
}

export async function publishWebStory(id: string) {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: story, error } = await supabase
    .from('web_stories')
    .update({
      status: 'PUBLISHED',
      published_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*, author:authors!author_id(id, display_name, avatar_url)')
    .single();

  if (error) {
    throw new Error(`Failed to publish web story: ${error.message}`);
  }

  revalidateTag(CACHE_TAGS.WEB_STORIES);
  revalidatePath(CACHE_PATHS.ADMIN_WEB_STORIES);

  return { success: true, data: story };
}
