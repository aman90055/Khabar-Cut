import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireStaff();
    const adminSupabase = createAdminClient();
    const { id } = await params;

    const { data: blog, error: blogError } = await adminSupabase
      .from('live_blogs')
      .select('*, author:authors!author_id(display_name)')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (blogError || !blog) {
      return NextResponse.json({ error: 'Live blog not found' }, { status: 404 });
    }

    const { data: entries } = await adminSupabase
      .from('live_blog_entries')
      .select('*')
      .eq('live_blog_id', id)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    return NextResponse.json({
      blog,
      entries: entries || [],
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to fetch live blog');
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireStaff();
    const adminSupabase = createAdminClient();
    const { id } = await params;
    const now = new Date().toISOString();
    const { error } = await adminSupabase
      .from('live_blogs')
      .update({ deleted_at: now, updated_at: now })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to delete live blog');
  }
}
