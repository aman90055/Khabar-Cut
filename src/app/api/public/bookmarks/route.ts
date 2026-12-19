import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

async function getCurrentDbUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createAdminClient();
  const { data: dbUser } = await admin
    .from('users')
    .select('id')
    .eq('auth_id', user.id)
    .is('deleted_at', null)
    .maybeSingle();

  return dbUser?.id || null;
}

export async function GET(request: NextRequest) {
  try {
    const dbUserId = await getCurrentDbUserId();
    if (!dbUserId) {
      return NextResponse.json({ saved: false, data: [] });
    }

    const articleId = new URL(request.url).searchParams.get('articleId');
    const admin = createAdminClient();

    if (articleId) {
      const { data } = await admin
        .from('bookmarks')
        .select('id')
        .eq('user_id', dbUserId)
        .eq('article_id', articleId)
        .is('deleted_at', null)
        .maybeSingle();
      return NextResponse.json({ saved: Boolean(data) });
    }

    const { data: rows } = await admin
      .from('bookmarks')
      .select(`
        id, created_at,
        article:articles!article_id (
          id, title, slug, excerpt, published_at,
          category:categories!category_id ( name, slug ),
          featured_image:media!featured_image_id ( url )
        )
      `)
      .eq('user_id', dbUserId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(30);

    return NextResponse.json({ data: rows || [] });
  } catch {
    return NextResponse.json({ saved: false, data: [] });
  }
}

export async function POST(request: NextRequest) {
  try {
    const dbUserId = await getCurrentDbUserId();
    if (!dbUserId) {
      return NextResponse.json({ error: 'Authentication required', requiresAuth: true }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const articleId = typeof body.articleId === 'string' ? body.articleId.trim() : '';
    if (!articleId) {
      return NextResponse.json({ error: 'articleId is required' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from('bookmarks')
      .select('id, deleted_at')
      .eq('user_id', dbUserId)
      .eq('article_id', articleId)
      .maybeSingle();

    const now = new Date().toISOString();
    if (existing && !existing.deleted_at) {
      await admin
        .from('bookmarks')
        .update({ deleted_at: now, updated_at: now })
        .eq('id', existing.id);
      return NextResponse.json({ success: true, saved: false });
    }

    if (existing && existing.deleted_at) {
      await admin
        .from('bookmarks')
        .update({ deleted_at: null, updated_at: now })
        .eq('id', existing.id);
      return NextResponse.json({ success: true, saved: true });
    }

    const { error } = await admin.from('bookmarks').insert({
      id: crypto.randomUUID(),
      user_id: dbUserId,
      article_id: articleId,
      created_at: now,
      updated_at: now,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, saved: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Bookmark update failed' },
      { status: 500 }
    );
  }
}
