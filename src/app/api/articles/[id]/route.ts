import { after, NextResponse } from 'next/server';
import { getPublicClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { hasPermission } from '@/config/permissions';
import { sanitizeHtml } from '@/utils/sanitize';
import {
  computeWordCount,
  resolveFeaturedImageId,
  revalidateArticleCaches,
  syncArticlePhotoCredit,
  syncArticleSeo,
  syncArticleTags,
} from '@/lib/db/article-mutations';
import { containsNonAscii, sanitizeAsciiSlug } from '@/lib/seo/slug';
import { buildArticlePublicUrl, pingIndexNowForArticle } from '@/lib/seo/indexnow';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staffUser = await requireStaff();
    if (!hasPermission(staffUser.role.slug, 'articles', 'update')) {
      return NextResponse.json(
        { error: 'आपके पद को आर्टिकल संपादित करने की अनुमति नहीं है।' },
        { status: 403 }
      );
    }
    const supabase = createAdminClient();
    const { id } = await context.params;
    const body = await request.json();

    const { data: existingArticle } = await supabase
      .from('articles')
      .select('id, author_id, slug, status, featured_image_id, category:categories!category_id(slug)')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (!existingArticle) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    const roleSlug = staffUser.role.slug;
    const isOwnOnlyRole = ['reporter', 'district-reporter', 'contributor', 'ceo'].includes(roleSlug);
    const isPersonalAuthorRole = ['reporter', 'district-reporter', 'contributor'].includes(roleSlug);
    if (isOwnOnlyRole && existingArticle.author_id !== staffUser.id) {
      return NextResponse.json(
        { error: 'आप केवल अपने लिखे हुए आर्टिकल्स ही संपादित कर सकते हैं।' },
        { status: 403 }
      );
    }

    const updateData: Record<string, unknown> = {};

    if (body.status) {
      const ALLOWED_STATUSES = new Set([
        'DRAFT',
        'IN_REVIEW',
        'APPROVED',
        'PUBLISHED',
        'ARCHIVED',
        'REJECTED',
      ]);
      const rawStatus = String(body.status).toUpperCase();
      const normalized = rawStatus === 'REVIEW' ? 'IN_REVIEW' : rawStatus;
      if (!ALLOWED_STATUSES.has(normalized)) {
        return NextResponse.json(
          { error: `Invalid article status: ${body.status}` },
          { status: 400 }
        );
      }
      if (isPersonalAuthorRole && ['PUBLISHED', 'APPROVED', 'ARCHIVED', 'REJECTED'].includes(normalized)) {
        return NextResponse.json(
          { error: 'केवल एडिटर ही आर्टिकल को Publish या Approve कर सकते हैं — कृपया In Review में भेजें।' },
          { status: 403 }
        );
      }
      updateData.status = normalized;
      if (normalized === 'PUBLISHED') {
        updateData.published_at = body.published_at || new Date().toISOString();
      }
    }
    if (body.scheduled_at !== undefined) {
      if (body.scheduled_at) {
        const dt = new Date(body.scheduled_at);
        if (Number.isNaN(dt.getTime())) {
          return NextResponse.json({ error: 'Invalid scheduled_at date' }, { status: 400 });
        }
        updateData.scheduled_at = dt.toISOString();
      } else {
        updateData.scheduled_at = null;
      }
    }
    if (body.title !== undefined) {
      updateData.title = String(body.title)
        .replace(/\s*read\s+more\s*(at\s*:?)?\s*$/i, '')
        .replace(/[\r\n]+/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }
    if (body.slug !== undefined) {
      const incomingSlug = String(body.slug).trim();
      // Preserve existing indexed URL unless editor actually changed it.
      if (incomingSlug && incomingSlug !== existingArticle.slug) {
        updateData.slug = containsNonAscii(incomingSlug)
          ? incomingSlug
          : sanitizeAsciiSlug(incomingSlug, 90) || existingArticle.slug;
      }
    }
    if (body.excerpt !== undefined || body.short_description !== undefined) {
      updateData.excerpt = body.excerpt ?? body.short_description ?? null;
    }
    if (body.content !== undefined) {
      updateData.content = typeof body.content === 'string' ? sanitizeHtml(body.content) : body.content;
      const wc = computeWordCount(body.content);
      updateData.word_count = wc;
      updateData.reading_time = Math.max(1, Math.ceil(wc / 200));
    }
    if (body.category_id !== undefined) updateData.category_id = body.category_id || null;
    if (body.state_id !== undefined) {
      updateData.state_id =
        typeof body.state_id === 'string' && body.state_id.trim() ? body.state_id.trim() : null;
    }
    if (body.district_id !== undefined) {
      updateData.district_id =
        typeof body.district_id === 'string' && body.district_id.trim()
          ? body.district_id.trim()
          : null;
    }
    if (!isOwnOnlyRole && body.author_id && typeof body.author_id === 'string' && body.author_id.trim()) {
      updateData.author_id = body.author_id.trim();
    }
    if (
      body.featured_image_id !== undefined ||
      body.featured_image_media_id !== undefined ||
      body.featured_image_url !== undefined
    ) {
      updateData.featured_image_id = await resolveFeaturedImageId(
        supabase,
        body.featured_image_media_id ?? body.featured_image_id,
        body.featured_image_url,
        staffUser.id,
        typeof body.title === 'string' ? body.title : undefined
      );
    }
    if (body.is_featured !== undefined) updateData.is_featured = Boolean(body.is_featured);
    if (body.is_breaking !== undefined) updateData.is_breaking = Boolean(body.is_breaking);
    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('articles')
      .update(updateData)
      .eq('id', id)
      .select('*, category:categories!category_id(slug)')
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    const targetFeaturedId =
      typeof updateData.featured_image_id === 'string'
        ? updateData.featured_image_id
        : updateData.featured_image_id === null
          ? null
          : existingArticle.featured_image_id;
    const rawPhotoCredit =
      body.photo_credit !== undefined ? body.photo_credit : body.photoCredit;
    const rawImageAlt =
      body.image_alt !== undefined
        ? body.image_alt
        : body.alt_text !== undefined
          ? body.alt_text
          : body.imageAlt;

    const rawFocusKeyword =
      body.focus_keyword !== undefined ? body.focus_keyword : body.focusKeyword;

    await Promise.all([
      body.tags !== undefined ? syncArticleTags(supabase, id, body.tags) : Promise.resolve(),
      body.seo_title !== undefined ||
      body.seo_description !== undefined ||
      rawFocusKeyword !== undefined
        ? syncArticleSeo(supabase, id, body.seo_title, body.seo_description, rawFocusKeyword)
        : Promise.resolve(),
      rawPhotoCredit !== undefined || rawImageAlt !== undefined
        ? syncArticlePhotoCredit(supabase, targetFeaturedId, rawPhotoCredit, rawImageAlt)
        : Promise.resolve(),
    ]);

    const cat = Array.isArray(data.category) ? data.category[0] : data.category;
    const newCatSlug = (cat as { slug?: string } | null)?.slug;
    const oldCat = Array.isArray(existingArticle.category)
      ? existingArticle.category[0]
      : existingArticle.category;
    const oldCatSlug = (oldCat as { slug?: string } | null)?.slug;

    revalidateArticleCaches(data.slug, newCatSlug);
    if (existingArticle.slug !== data.slug || oldCatSlug !== newCatSlug) {
      revalidateArticleCaches(existingArticle.slug, oldCatSlug);
    }

    const wasPublished = existingArticle.status === 'PUBLISHED';
    const isPublished = data.status === 'PUBLISHED';
    if (isPublished || wasPublished) {
      const extraUrls: string[] = [];
      if (wasPublished && (existingArticle.slug !== data.slug || oldCatSlug !== newCatSlug)) {
        extraUrls.push(buildArticlePublicUrl(existingArticle.slug, oldCatSlug));
      }
      if (isPublished) {
        after(() =>
          pingIndexNowForArticle(data.slug, newCatSlug, {
            includeFeeds: !wasPublished,
            extraUrls,
          })
        );
      } else {
        after(() =>
          pingIndexNowForArticle(existingArticle.slug, oldCatSlug, {
            includeFeeds: true,
          })
        );
      }
    }

    return NextResponse.json({ data, success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to update article');
  }
}

export const PUT = PATCH;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    let isStaff = false;
    let staffUser: Awaited<ReturnType<typeof requireStaff>> | null = null;
    try {
      staffUser = await requireStaff();
      isStaff = true;
    } catch {
      isStaff = false;
    }

    const supabase = isStaff ? createAdminClient() : getPublicClient();
    const { id } = await context.params;

    const selectFields = isStaff
      ? `
        id, title, slug, excerpt, content, status, published_at, scheduled_at, created_at,
        category_id, state_id, district_id, author_id, featured_image_id, view_count, is_featured, is_breaking,
        category:categories!category_id ( id, name, slug ),
        author:users!author_id ( id, full_name, email ),
        featured_image:media!featured_image_id ( id, url, alt_text, caption ),
        tags:article_tags ( tag:tags ( id, name, slug ) )
      `
      : `
        id, title, slug, excerpt, content, status, published_at, created_at,
        category_id, view_count, is_featured, is_breaking,
        category:categories!category_id ( id, name, slug ),
        author:users!author_id ( id, full_name ),
        featured_image:media!featured_image_id ( id, url, alt_text, caption ),
        tags:article_tags ( tag:tags ( id, name, slug ) )
      `;

    let query = supabase
      .from('articles')
      .select(selectFields)
      .eq('id', id)
      .is('deleted_at', null);

    if (!isStaff) {
      query = query.eq('status', 'PUBLISHED').eq('visibility', 'PUBLIC');
    } else if (
      staffUser &&
      ['reporter', 'district-reporter', 'contributor', 'ceo'].includes(staffUser.role.slug)
    ) {
      query = query.eq('author_id', staffUser.id);
    }

    const { data, error } = await query.maybeSingle();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || 'Article not found' }, { status: 404 });
    }

    const adminClient = createAdminClient();
    const { data: seoMeta } = await adminClient
      .from('seo_metadata')
      .select('meta_title, meta_description, focus_keyword')
      .eq('entity_type', 'article')
      .eq('entity_id', id)
      .is('deleted_at', null)
      .maybeSingle();

    const normalized = {
      ...(data as unknown as Record<string, unknown>),
      seo_title: seoMeta?.meta_title || null,
      seo_description: seoMeta?.meta_description || null,
      focus_keyword: seoMeta?.focus_keyword || null,
    };

    return NextResponse.json({ data: normalized });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const staffUser = await requireStaff();
    if (!hasPermission(staffUser.role.slug, 'articles', 'delete')) {
      return NextResponse.json(
        { error: 'आर्टिकल डिलीट करने की अनुमति केवल एडिटर या सुपर एडमिन को है।' },
        { status: 403 }
      );
    }
    const supabase = createAdminClient();
    const { id } = await context.params;

    const { data: existing } = await supabase
      .from('articles')
      .select('slug, status, category:categories!category_id(slug)')
      .eq('id', id)
      .maybeSingle();

    const { error } = await supabase
      .from('articles')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const cat = Array.isArray(existing?.category) ? existing?.category[0] : existing?.category;
    const catSlug = (cat as { slug?: string } | null)?.slug;
    revalidateArticleCaches(existing?.slug, catSlug);
    if (existing?.status === 'PUBLISHED' && existing?.slug) {
      after(() => pingIndexNowForArticle(existing.slug, catSlug, { includeFeeds: true }));
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to delete article');
  }
}
