import { NextResponse } from 'next/server';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { hasPermission } from '@/config/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { evaluateArticleSeo } from '@/lib/seo/rank-math';
import { containsNonAscii, MAX_SEO_SLUG_LENGTH } from '@/lib/seo/slug';

const PERSONAL_SCOPE_ROLES = new Set([
  'reporter',
  'district-reporter',
  'contributor',
  'ceo',
]);

interface RawArticleRow {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: unknown;
  status: string;
  view_count: number | null;
  published_at: string | null;
  updated_at: string | null;
  category: { name?: string; slug?: string } | Array<{ name?: string; slug?: string }> | null;
  author: { full_name?: string } | Array<{ full_name?: string }> | null;
  featured_image: { url?: string; caption?: string | null } | Array<{ url?: string; caption?: string | null }> | null;
  tags: Array<{ tag?: { name?: string } | Array<{ name?: string }> | null }> | null;
}

interface SeoMetaRow {
  entity_id: string;
  meta_title: string | null;
  meta_description: string | null;
  focus_keyword: string | null;
}

export async function GET() {
  try {
    const staffUser = await requireStaff();
    if (
      !hasPermission(staffUser.role.slug, 'articles', 'read') &&
      !hasPermission(staffUser.role.slug, 'seo_metadata', 'read')
    ) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const supabase = createAdminClient();
    const isPersonalScope = PERSONAL_SCOPE_ROLES.has(staffUser.role.slug);

    // Paginate all non-deleted articles
    const articles: RawArticleRow[] = [];
    let from = 0;
    const pageSize = 500;
    while (true) {
      let query = supabase
        .from('articles')
        .select(
          `id, title, slug, excerpt, content, status, view_count, published_at, updated_at,
           category:categories!category_id(name, slug),
           author:users!author_id(full_name),
           featured_image:media!featured_image_id(url, caption),
           tags:article_tags(tag:tags(name))`
        )
        .is('deleted_at', null)
        .order('published_at', { ascending: false, nullsFirst: false })
        .range(from, from + pageSize - 1);

      if (isPersonalScope) {
        query = query.eq('author_id', staffUser.id);
      }

      const { data, error } = await query;
      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 500, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      if (!data || data.length === 0) break;
      articles.push(...(data as unknown as RawArticleRow[]));
      if (data.length < pageSize) break;
      from += pageSize;
    }

    // Fetch all article seo_metadata rows
    const seoMap = new Map<string, SeoMetaRow>();
    let seoFrom = 0;
    while (true) {
      const { data: seoRows, error: seoErr } = await supabase
        .from('seo_metadata')
        .select('entity_id, meta_title, meta_description, focus_keyword')
        .eq('entity_type', 'article')
        .is('deleted_at', null)
        .range(seoFrom, seoFrom + 999);

      if (seoErr) break;
      if (!seoRows || seoRows.length === 0) break;
      for (const row of seoRows as SeoMetaRow[]) {
        seoMap.set(row.entity_id, row);
      }
      if (seoRows.length < 1000) break;
      seoFrom += 1000;
    }

    let sumScore = 0;
    let goodCount = 0;
    let fairCount = 0;
    let poorCount = 0;
    let missingMetaTitle = 0;
    let missingMetaDesc = 0;
    let missingFocusKeyword = 0;
    let hindiSlugCount = 0;
    let missingImageCount = 0;
    let thinContentCount = 0;

    const items = articles.map((row) => {
      const cat = Array.isArray(row.category) ? row.category[0] : row.category;
      const author = Array.isArray(row.author) ? row.author[0] : row.author;
      const img = Array.isArray(row.featured_image) ? row.featured_image[0] : row.featured_image;
      const tagNames = (row.tags || [])
        .map((t) => {
          const inner = Array.isArray(t?.tag) ? t.tag[0] : t?.tag;
          return inner?.name || '';
        })
        .filter(Boolean);

      const seo = seoMap.get(row.id);
      const audit = evaluateArticleSeo({
        title: row.title || '',
        slug: row.slug || '',
        excerpt: row.excerpt,
        content: row.content,
        metaTitle: seo?.meta_title,
        metaDescription: seo?.meta_description,
        focusKeyword: seo?.focus_keyword,
        featuredImageUrl: img?.url,
        photoCredit: img?.caption,
        tags: tagNames,
      });

      const hasHindiSlug = containsNonAscii(row.slug || '');
      const hasLongSlug = (row.slug || '').length > MAX_SEO_SLUG_LENGTH;
      const hasMetaTitle = Boolean(seo?.meta_title?.trim());
      const hasMetaDesc = Boolean(seo?.meta_description?.trim());
      const hasFocusKeyword = Boolean(seo?.focus_keyword?.trim());
      const hasImage = Boolean(img?.url?.trim());
      const isThin = audit.wordCount < 300;

      sumScore += audit.score;
      if (audit.grade === 'good') goodCount++;
      else if (audit.grade === 'fair') fairCount++;
      else poorCount++;
      if (!hasMetaTitle) missingMetaTitle++;
      if (!hasMetaDesc) missingMetaDesc++;
      if (!hasFocusKeyword) missingFocusKeyword++;
      if (hasHindiSlug) hindiSlugCount++;
      if (!hasImage) missingImageCount++;
      if (isThin) thinContentCount++;

      const failingIssues = audit.checks
        .filter((c) => c.status !== 'pass')
        .map((c) => c.label);

      return {
        id: row.id,
        title: row.title,
        slug: row.slug,
        categorySlug: cat?.slug || 'news',
        categoryName: cat?.name || 'News',
        authorName: author?.full_name || 'Newsroom',
        status: row.status,
        views: Number(row.view_count || 0),
        publishedAt: row.published_at,
        score: audit.score,
        grade: audit.grade,
        passedCount: audit.passedCount,
        totalCount: audit.totalCount,
        wordCount: audit.wordCount,
        tagCount: tagNames.length,
        hasMetaTitle,
        hasMetaDesc,
        hasFocusKeyword,
        focusKeyword: seo?.focus_keyword || null,
        hasHindiSlug,
        hasLongSlug,
        hasImage,
        isThin,
        failingIssues,
      };
    });

    items.sort((a, b) => a.score - b.score || b.views - a.views);

    const avgScore = items.length > 0 ? Math.round(sumScore / items.length) : 0;

    return NextResponse.json(
      {
        scope: isPersonalScope ? 'personal' : 'full',
        summary: {
          total: items.length,
          avgScore,
          goodCount,
          fairCount,
          poorCount,
          missingMetaTitle,
          missingMetaDesc,
          missingFocusKeyword,
          hindiSlugCount,
          missingImageCount,
          thinContentCount,
        },
        canPingIndexNow: hasPermission(staffUser.role.slug, 'articles', 'publish'),
        items,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to run SEO audit');
  }
}
