import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { hasPermission } from '@/config/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  buildArticlePublicUrl,
  getIndexNowConfig,
  submitIndexNow,
} from '@/lib/seo/indexnow';

const pingSchema = z
  .object({
    urls: z.array(z.string().trim().min(1).max(1200)).max(50).optional(),
  })
  .optional();

export async function GET() {
  try {
    const staffUser = await requireStaff();
    if (!hasPermission(staffUser.role.slug, 'articles', 'publish')) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const cfg = getIndexNowConfig();
    return NextResponse.json(
      {
        configured: cfg.configured,
        host: cfg.host,
        keyLocation: cfg.keyLocation,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to read IndexNow status');
  }
}

export async function POST(request: Request) {
  try {
    const staffUser = await requireStaff();
    if (!hasPermission(staffUser.role.slug, 'articles', 'publish')) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const cfg = getIndexNowConfig();
    if (!cfg.configured) {
      return NextResponse.json(
        { error: 'INDEXNOW_KEY is not configured in Netlify environment' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = pingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid urls payload' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    let urls = parsed.data?.urls ?? [];
    if (urls.length === 0) {
      const supabase = createAdminClient();
      const { data: recentArticles } = await supabase
        .from('articles')
        .select('slug, category:categories!category_id(slug)')
        .eq('status', 'PUBLISHED')
        .eq('visibility', 'PUBLIC')
        .is('deleted_at', null)
        .order('published_at', { ascending: false })
        .limit(20);

      urls = [
        `${cfg.origin}/`,
        `${cfg.origin}/trending`,
        ...(recentArticles || []).map((row) => {
          const cat = Array.isArray(row.category) ? row.category[0] : row.category;
          return buildArticlePublicUrl(row.slug, (cat as { slug?: string } | null)?.slug);
        }),
      ];
    }

    const result = await submitIndexNow(urls);
    return NextResponse.json(
      {
        configured: true,
        keyLocation: cfg.keyLocation,
        ...result,
        urlsCount: urls.length,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to submit IndexNow URLs');
  }
}
