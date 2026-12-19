import { NextResponse } from 'next/server';
import { getPublicClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import crypto from 'crypto';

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
    .select('id, article_id, title, priority, is_active, expires_at, created_at, article:articles!article_id(id, title, slug, category:categories!category_id(slug))')
    .order('priority', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(20);

  if (!isStaff) {
    query = query.eq('is_active', true);
  }

  const { data: breakingNews, error } = await query;

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Format for frontend backward compatibility
  const formatted = (breakingNews ?? []).map((b: Record<string, unknown>) => ({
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
    const title = body.title || body.headline;
    if (!title) {
      return NextResponse.json({ error: 'Title / headline is required' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('breaking_news')
      .insert([
        {
          id: crypto.randomUUID(),
          article_id: body.article_id || null,
          title,
          priority: body.priority || 1,
          is_active: body.is_active ?? true,
          expires_at: body.expires_at || body.end_at || null,
          updated_at: new Date().toISOString(),
        }
      ])
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data: { ...data, headline: data.title } });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to create breaking news');
  }
}

export async function PATCH(request: Request) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const body = await request.json();
    const updatePayload: Record<string, string | number | boolean> = {
      updated_at: new Date().toISOString(),
    };
    if (typeof body.is_active === 'boolean') updatePayload.is_active = body.is_active;
    if (body.title || body.headline) updatePayload.title = body.title || body.headline;
    if (body.priority) updatePayload.priority = body.priority;

    const { data, error } = await supabase
      .from('breaking_news')
      .update(updatePayload)
      .eq('id', body.id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data: { ...data, headline: data?.title } });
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

    const { error } = await supabase
      .from('breaking_news')
      .delete()
      .eq('id', id);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to delete breaking news');
  }
}
