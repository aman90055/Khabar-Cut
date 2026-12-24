import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { revalidateTag } from '@/lib/cache';
import { CACHE_TAGS, CACHE_PATHS } from '@/lib/constants';
import type { createAdminClient } from '@/lib/supabase/admin';
import { stripHtmlToText } from '@/lib/content-format';

type AdminSupabaseClient = ReturnType<typeof createAdminClient>;

export function computeWordCount(content: unknown): number {
  const plain = stripHtmlToText(content);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export async function resolveFeaturedImageId(
  supabase: AdminSupabaseClient,
  mediaId: string | null | undefined,
  imageUrl: string | null | undefined,
  uploadedById: string,
  fallbackAlt?: string
): Promise<string | null> {
  if (mediaId && mediaId.trim()) {
    return mediaId.trim();
  }
  const cleanUrl = imageUrl?.trim();
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
    return null;
  }

  const { data: existing } = await supabase
    .from('media')
    .select('id')
    .eq('url', cleanUrl)
    .is('deleted_at', null)
    .maybeSingle();

  if (existing?.id) {
    return existing.id;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const baseName = cleanUrl.split('/').pop()?.split('?')[0]?.slice(0, 120) || `cover-${Date.now()}.jpg`;

  const { data: inserted } = await supabase
    .from('media')
    .insert({
      id,
      filename: baseName,
      original_name: baseName,
      mime_type: 'image/jpeg',
      size: 0,
      url: cleanUrl,
      alt_text: fallbackAlt || null,
      storage_path: cleanUrl.slice(0, 240),
      bucket: 'external',
      uploaded_by_id: uploadedById,
      type: 'IMAGE',
      created_at: now,
      updated_at: now,
    })
    .select('id')
    .maybeSingle();

  return inserted?.id || null;
}

function slugifyTag(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export async function syncArticleTags(
  supabase: AdminSupabaseClient,
  articleId: string,
  rawTags: unknown
): Promise<void> {
  if (!Array.isArray(rawTags)) return;

  await supabase.from('article_tags').delete().eq('article_id', articleId);

  const cleaned = Array.from(
    new Set(
      rawTags
        .map((t) => (typeof t === 'string' ? t.trim() : ''))
        .filter((t) => t.length > 0)
    )
  );
  if (cleaned.length === 0) return;

  const isUuid = (s: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

  const resolvedTagIds: string[] = [];
  const now = new Date().toISOString();

  for (const item of cleaned) {
    if (isUuid(item)) {
      resolvedTagIds.push(item);
      continue;
    }

    const slug = slugifyTag(item) || `tag-${Date.now().toString(36)}`;
    const { data: existingTag } = await supabase
      .from('tags')
      .select('id')
      .eq('slug', slug)
      .is('deleted_at', null)
      .maybeSingle();

    if (existingTag?.id) {
      resolvedTagIds.push(existingTag.id);
      continue;
    }

    const newTagId = crypto.randomUUID();
    const { data: insertedTag } = await supabase
      .from('tags')
      .insert({
        id: newTagId,
        name: item.slice(0, 60),
        slug,
        created_at: now,
        updated_at: now,
      })
      .select('id')
      .maybeSingle();

    if (insertedTag?.id) {
      resolvedTagIds.push(insertedTag.id);
    }
  }

  if (resolvedTagIds.length > 0) {
    const rows = Array.from(new Set(resolvedTagIds)).map((tagId) => ({
      id: crypto.randomUUID(),
      article_id: articleId,
      tag_id: tagId,
      created_at: now,
      updated_at: now,
    }));
    await supabase.from('article_tags').insert(rows);
  }
}

export async function syncArticleSeo(
  supabase: AdminSupabaseClient,
  articleId: string,
  metaTitle?: string | null,
  metaDescription?: string | null,
  focusKeyword?: string | null
): Promise<void> {
  const title = metaTitle === undefined ? undefined : (metaTitle?.trim() || null);
  const description = metaDescription === undefined ? undefined : (metaDescription?.trim() || null);
  const keyword = focusKeyword === undefined ? undefined : (focusKeyword?.trim().slice(0, 100) || null);
  if (!title && !description && !keyword && title !== null && description !== null && keyword !== null) {
    return;
  }

  const now = new Date().toISOString();
  const { data: existing } = await supabase
    .from('seo_metadata')
    .select('id')
    .eq('entity_type', 'article')
    .eq('entity_id', articleId)
    .is('deleted_at', null)
    .maybeSingle();

  if (existing?.id) {
    const updatePayload: Record<string, unknown> = { updated_at: now };
    if (title !== undefined) updatePayload.meta_title = title;
    if (description !== undefined) updatePayload.meta_description = description;
    if (keyword !== undefined) updatePayload.focus_keyword = keyword;
    await supabase.from('seo_metadata').update(updatePayload).eq('id', existing.id);
  } else if (title || description || keyword) {
    await supabase.from('seo_metadata').insert({
      id: crypto.randomUUID(),
      entity_type: 'article',
      entity_id: articleId,
      meta_title: title ?? null,
      meta_description: description ?? null,
      focus_keyword: keyword ?? null,
      created_at: now,
      updated_at: now,
    });
  }
}

export async function syncArticlePhotoCredit(
  supabase: AdminSupabaseClient,
  mediaId: string | null | undefined,
  rawCredit: unknown,
  rawAltText?: unknown
): Promise<void> {
  if (!mediaId || typeof mediaId !== 'string' || !mediaId.trim()) return;
  if (rawCredit === undefined && rawAltText === undefined) return;

  const updates: { caption?: string | null; alt_text?: string | null; updated_at: string } = {
    updated_at: new Date().toISOString(),
  };

  if (rawCredit !== undefined) {
    const trimmed =
      typeof rawCredit === 'string' ? rawCredit.trim().slice(0, 160) : '';
    updates.caption = trimmed.length > 0 ? trimmed : null;
  }

  if (rawAltText !== undefined) {
    const trimmedAlt =
      typeof rawAltText === 'string' ? rawAltText.trim().slice(0, 220) : '';
    updates.alt_text = trimmedAlt.length > 0 ? trimmedAlt : null;
  }

  await supabase
    .from('media')
    .update(updates)
    .eq('id', mediaId.trim());
}

export function revalidateArticleCaches(slug?: string | null, categorySlug?: string | null) {
  revalidateTag(CACHE_TAGS.ARTICLES);
  revalidatePath(CACHE_PATHS.HOME);
  revalidatePath(CACHE_PATHS.ADMIN_ARTICLES);
  revalidatePath('/trending');
  revalidatePath('/epaper');
  revalidatePath('/sitemap.xml');
  revalidatePath('/news-sitemap.xml');
  revalidatePath('/rss.xml');
  if (categorySlug) {
    revalidatePath(`/${categorySlug}`);
    if (slug) {
      revalidatePath(`/${categorySlug}/${slug}`);
    }
  }
}
