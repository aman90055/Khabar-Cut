'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { revalidateTag } from '@/lib/cache';
import { CACHE_TAGS, CACHE_PATHS } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { generateSlug } from '@/lib/utils';
import {
  createLiveBlogSchema,
  updateLiveBlogSchema,
  createLiveBlogEntrySchema,
} from './schemas';
import type {
  CreateLiveBlogInput,
  UpdateLiveBlogInput,
  CreateLiveBlogEntryInput,
} from './types';

interface LiveBlogResultRow {
  id: string;
  slug: string;
  title?: string;
  [key: string]: unknown;
}

interface LiveBlogEntryResultRow {
  id: string;
  live_blog_id?: string;
  [key: string]: unknown;
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'issues' in err) {
    const issues = (err as { issues?: Array<{ message?: string }> }).issues;
    if (Array.isArray(issues)) {
      return issues[0]?.message || fallback;
    }
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

async function resolveStaffAuthorId(
  supabase: ReturnType<typeof createAdminClient>,
  staffUser: { id: string; fullName: string }
): Promise<string> {
  const { data: ownAuthor } = await supabase
    .from('authors')
    .select('id')
    .eq('user_id', staffUser.id)
    .is('deleted_at', null)
    .maybeSingle();

  if (ownAuthor?.id) return ownAuthor.id;

  const { data: fallbackAuthors } = await supabase
    .from('authors')
    .select('id')
    .is('deleted_at', null)
    .limit(1);

  if (fallbackAuthors && fallbackAuthors.length > 0) {
    return fallbackAuthors[0].id;
  }

  const newAuthorId = crypto.randomUUID();
  const now = new Date().toISOString();
  const baseSlug = generateSlug(staffUser.fullName || 'desk') || 'staff';
  const { data: created, error } = await supabase
    .from('authors')
    .insert({
      id: newAuthorId,
      user_id: staffUser.id,
      display_name: staffUser.fullName || 'Khabar Cut Desk',
      slug: `${baseSlug}-${newAuthorId.slice(0, 6)}`,
      is_verified: true,
      updated_at: now,
    })
    .select('id')
    .single();

  if (error || !created?.id) {
    throw new Error(error?.message || 'Author profile not found');
  }
  return created.id;
}

export async function createLiveBlog(
  input: CreateLiveBlogInput
): Promise<{ success: boolean; data?: LiveBlogResultRow; error?: string }> {
  try {
    const staffUser = await requireStaff();
    const validated = createLiveBlogSchema.parse({
      ...input,
      description: input.description?.trim() || null,
    });
    const supabase = createAdminClient();
    const authorId = await resolveStaffAuthorId(supabase, staffUser);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const rawSlug = validated.slug || generateSlug(validated.title);
    const slug = rawSlug ? `${rawSlug}-${id.slice(0, 6)}` : `live-blog-${id.slice(0, 8)}`;

    const { data: liveBlog, error } = await supabase
      .from('live_blogs')
      .insert({
        id,
        title: validated.title.trim(),
        slug,
        description: validated.description || null,
        status: validated.status || 'ACTIVE',
        author_id: authorId,
        started_at: now,
        updated_at: now,
      })
      .select('*, author:authors!author_id(id, display_name, avatar_url)')
      .single();

    if (error || !liveBlog) {
      return {
        success: false,
        error: `Failed to create live blog: ${error?.message || 'Database insert error'}`,
      };
    }

    revalidateTag(CACHE_TAGS.LIVE_BLOGS);
    revalidatePath(CACHE_PATHS.ADMIN_LIVE_BLOGS);
    revalidatePath('/live-blogs');

    return { success: true, data: liveBlog };
  } catch (err) {
    return {
      success: false,
      error: getErrorMessage(err, 'Failed to create live blog'),
    };
  }
}

export async function updateLiveBlog(
  id: string,
  input: UpdateLiveBlogInput
): Promise<{ success: boolean; data?: LiveBlogResultRow; error?: string }> {
  try {
    await requireStaff();
    const validated = updateLiveBlogSchema.parse({ ...input, id });
    const supabase = createAdminClient();

    const { data: oldBlog, error: fetchErr } = await supabase
      .from('live_blogs')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !oldBlog) {
      return { success: false, error: 'Live blog not found' };
    }

    const baseSlug = validated.title
      ? validated.slug || generateSlug(validated.title) || `live-blog-${id.slice(0, 6)}`
      : oldBlog.slug;

    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (validated.title !== undefined) updateData.title = validated.title;
    if (baseSlug !== undefined) updateData.slug = baseSlug;
    if (validated.description !== undefined) updateData.description = validated.description;
    if (validated.status !== undefined) {
      updateData.status = validated.status;
      if (validated.status === 'ENDED' && oldBlog.status !== 'ENDED') {
        updateData.ended_at = new Date().toISOString();
      }
    }

    const { data: liveBlog, error: updateErr } = await supabase
      .from('live_blogs')
      .update(updateData)
      .eq('id', id)
      .select('*, author:authors!author_id(id, display_name, avatar_url)')
      .single();

    if (updateErr) {
      return { success: false, error: `Failed to update live blog: ${updateErr.message}` };
    }

    revalidateTag(CACHE_TAGS.LIVE_BLOGS);
    revalidatePath(CACHE_PATHS.ADMIN_LIVE_BLOGS);
    revalidatePath('/live-blogs');

    return { success: true, data: liveBlog };
  } catch (err) {
    return {
      success: false,
      error: getErrorMessage(err, 'Failed to update live blog'),
    };
  }
}

export async function endLiveBlog(
  id: string
): Promise<{ success: boolean; data?: LiveBlogResultRow; error?: string }> {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const now = new Date().toISOString();

    const { data: liveBlog, error } = await supabase
      .from('live_blogs')
      .update({
        status: 'ENDED',
        ended_at: now,
        updated_at: now,
      })
      .eq('id', id)
      .select('*, author:authors!author_id(id, display_name, avatar_url)')
      .single();

    if (error) {
      return { success: false, error: `Failed to end live blog: ${error.message}` };
    }

    revalidateTag(CACHE_TAGS.LIVE_BLOGS);
    revalidatePath(CACHE_PATHS.ADMIN_LIVE_BLOGS);
    revalidatePath('/live-blogs');

    return { success: true, data: liveBlog };
  } catch (err) {
    return { success: false, error: getErrorMessage(err, 'Failed to end live blog') };
  }
}

export async function addEntry(
  input: CreateLiveBlogEntryInput
): Promise<{ success: boolean; data?: LiveBlogEntryResultRow; error?: string }> {
  try {
    const staffUser = await requireStaff();
    const validated = createLiveBlogEntrySchema.parse(input);
    const supabase = createAdminClient();
    const authorId = await resolveStaffAuthorId(supabase, staffUser);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const { data: entry, error } = await supabase
      .from('live_blog_entries')
      .insert({
        id,
        live_blog_id: validated.liveBlogId,
        content: validated.content,
        entry_type: validated.entryType || 'update',
        is_pinned: validated.isPinned ?? false,
        author_id: authorId,
        updated_at: now,
      })
      .select('*, author:authors!author_id(id, display_name, avatar_url)')
      .single();

    if (error || !entry) {
      return {
        success: false,
        error: `Failed to add live blog entry: ${error?.message || 'Database insert error'}`,
      };
    }

    revalidateTag(CACHE_TAGS.LIVE_BLOGS);
    revalidatePath(CACHE_PATHS.ADMIN_LIVE_BLOGS);
    revalidatePath(`/live-blogs/${validated.liveBlogId}`);

    return { success: true, data: entry };
  } catch (err) {
    return {
      success: false,
      error: getErrorMessage(err, 'Failed to add live blog entry'),
    };
  }
}

export async function pinEntry(
  id: string,
  isPinned: boolean
): Promise<{ success: boolean; data?: LiveBlogEntryResultRow; error?: string }> {
  try {
    await requireStaff();
    const supabase = createAdminClient();

    const { data: oldEntry, error: fetchErr } = await supabase
      .from('live_blog_entries')
      .select('live_blog_id')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !oldEntry) {
      return { success: false, error: 'Live blog entry not found' };
    }

    const now = new Date().toISOString();
    if (isPinned) {
      await supabase
        .from('live_blog_entries')
        .update({ is_pinned: false, updated_at: now })
        .eq('live_blog_id', oldEntry.live_blog_id);
    }

    const { data: entry, error } = await supabase
      .from('live_blog_entries')
      .update({ is_pinned: isPinned, updated_at: now })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      return { success: false, error: `Failed to pin live blog entry: ${error.message}` };
    }

    revalidateTag(CACHE_TAGS.LIVE_BLOGS);
    revalidatePath(CACHE_PATHS.ADMIN_LIVE_BLOGS);

    return { success: true, data: entry };
  } catch (err) {
    return { success: false, error: getErrorMessage(err, 'Failed to pin live blog entry') };
  }
}

export async function deleteEntry(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const now = new Date().toISOString();

    const { error } = await supabase
      .from('live_blog_entries')
      .update({ deleted_at: now, updated_at: now })
      .eq('id', id);

    if (error) {
      return { success: false, error: `Failed to delete live blog entry: ${error.message}` };
    }

    revalidateTag(CACHE_TAGS.LIVE_BLOGS);
    revalidatePath(CACHE_PATHS.ADMIN_LIVE_BLOGS);

    return { success: true };
  } catch (err) {
    return { success: false, error: getErrorMessage(err, 'Failed to delete live blog entry') };
  }
}
