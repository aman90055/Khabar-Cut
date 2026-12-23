import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { getPublicClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const adminScope = searchParams.get('scope') === 'admin';
  let isStaff = false;
  if (adminScope) {
    try {
      await requireStaff();
      isStaff = true;
    } catch {
      isStaff = false;
    }
  }

  const supabase = isStaff ? createAdminClient() : getPublicClient();

  let query = supabase
    .from('breaking_news')
    .select(
      'id, article_id, title, priority, is_active, expires_at, created_at, article:articles!article_id(id, title, slug, category:categories!category_id(slug))'
    )
    .order('priority', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(30);

  if (!isStaff) {
    query = query.eq('is_active', true);
  }

  const { data: breakingNews, error } = await query;

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const nowMs = Date.now();
  const formatted = (breakingNews ?? [])
    .filter((b: Record<string, unknown>) => {
      if (isStaff) return true;
      const exp = b.expires_at ? new Date(String(b.expires_at)).getTime() : NaN;
      return Number.isNaN(exp) || exp > nowMs;
    })
    .map((b: Record<string, unknown>) => ({
      ...b,
      headline: b.title,
      end_at: b.expires_at,
    }));

  return NextResponse.json(
    { data: formatted },
    {
      headers: isStaff
        ? { 'Cache-Control': 'no-store' }
        : { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    }
  );
}

export async function POST(request: Request) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const body = await request.json();
    const title = String(body.title || body.headline || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'Title / headline is required' }, { status: 400 });
    }

    const rawExp = body.expires_at ?? body.end_at;
    let expiresAt: string | null = null;
    if (rawExp && String(rawExp).trim()) {
      const d = new Date(String(rawExp));
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: 'Invalid expiry date' }, { status: 400 });
      }
      expiresAt = d.toISOString();
    }

    const parsedPriority = Number.isFinite(Number(body.priority))
      ? Math.max(0, Math.min(99, Math.round(Number(body.priority))))
      : 1;

    const { data, error } = await supabase
      .from('breaking_news')
      .insert([
        {
          id: crypto.randomUUID(),
          article_id: typeof body.article_id === 'string' && body.article_id.trim() ? body.article_id.trim() : null,
          title,
          priority: parsedPriority,
          is_active: body.is_active ?? true,
          expires_at: expiresAt,
          updated_at: new Date().toISOString(),
        },
      ])
      .select(
        'id, article_id, title, priority, is_active, expires_at, created_at, article:articles!article_id(id, title, slug, category:categories!category_id(slug))'
      )
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidatePath('/');
    revalidatePath('/admin/breaking-news');
    return NextResponse.json({ data: { ...data, headline: data.title, end_at: data.expires_at } });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to create breaking news');
  }
}

export async function PATCH(request: Request) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const body = await request.json();
    if (!body.id || typeof body.id !== 'string') {
      return NextResponse.json({ error: 'Missing ID' }, { status: 400 });
    }

    const updatePayload: Record<string, string | number | boolean | null> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof body.is_active === 'boolean') updatePayload.is_active = body.is_active;
    if (body.title !== undefined || body.headline !== undefined) {
      const nextTitle = String(body.title ?? body.headline ?? '').trim();
      if (!nextTitle) {
        return NextResponse.json({ error: 'Headline cannot be empty' }, { status: 400 });
      }
      updatePayload.title = nextTitle;
    }
    if (body.priority !== undefined && Number.isFinite(Number(body.priority))) {
      updatePayload.priority = Math.max(0, Math.min(99, Math.round(Number(body.priority))));
    }
    if (body.article_id !== undefined) {
      updatePayload.article_id =
        typeof body.article_id === 'string' && body.article_id.trim()
          ? body.article_id.trim()
          : null;
    }
    if (body.expires_at !== undefined || body.end_at !== undefined) {
      const rawExp = body.expires_at !== undefined ? body.expires_at : body.end_at;
      if (rawExp && String(rawExp).trim()) {
        const d = new Date(String(rawExp));
        if (Number.isNaN(d.getTime())) {
          return NextResponse.json({ error: 'Invalid expiry date' }, { status: 400 });
        }
        updatePayload.expires_at = d.toISOString();
      } else {
        updatePayload.expires_at = null;
      }
    }

    const { data, error } = await supabase
      .from('breaking_news')
      .update(updatePayload)
      .eq('id', body.id)
      .select(
        'id, article_id, title, priority, is_active, expires_at, created_at, article:articles!article_id(id, title, slug, category:categories!category_id(slug))'
      )
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidatePath('/');
    revalidatePath('/admin/breaking-news');
    return NextResponse.json({ data: { ...data, headline: data?.title, end_at: data?.expires_at } });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to update breaking news');
  }
}

export async function DELETE(request: Request) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ error: 'Missing ID' }, { status: 400 });

    const { error } = await supabase.from('breaking_news').delete().eq('id', id);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidatePath('/');
    revalidatePath('/admin/breaking-news');
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to delete breaking news');
  }
}
