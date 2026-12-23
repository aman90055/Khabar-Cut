import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { escapePostgrestFilter } from '@/utils/sanitize';

export async function GET(request: Request) {
  try {
    await requireStaff();
    const adminSupabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';
    const type = searchParams.get('type') || '';

    let queryBuilder = adminSupabase
      .from('media')
      .select('*, uploaded_by:users!uploaded_by_id(full_name)')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(80);

    if (type && type !== 'ALL') {
      queryBuilder = queryBuilder.eq('type', type);
    }

    if (query) {
      const safeQuery = escapePostgrestFilter(query);
      if (safeQuery) {
        queryBuilder = queryBuilder.or(
          `filename.ilike.%${safeQuery}%,original_name.ilike.%${safeQuery}%,alt_text.ilike.%${safeQuery}%`
        );
      }
    }

    const { data: mediaItems, error } = await queryBuilder;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: mediaItems || [] });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to fetch media');
  }
}

export async function PATCH(request: Request) {
  try {
    await requireStaff();
    const adminSupabase = createAdminClient();
    const body = (await request.json()) as {
      id?: string;
      alt_text?: string | null;
      caption?: string | null;
    };

    if (!body.id || typeof body.id !== 'string') {
      return NextResponse.json({ error: 'Media ID is required' }, { status: 400 });
    }

    const updatePayload: Record<string, string | null> = {
      updated_at: new Date().toISOString(),
    };
    if (body.alt_text !== undefined) {
      updatePayload.alt_text = body.alt_text ? String(body.alt_text).trim().slice(0, 220) : null;
    }
    if (body.caption !== undefined) {
      updatePayload.caption = body.caption ? String(body.caption).trim().slice(0, 220) : null;
    }

    const { data, error } = await adminSupabase
      .from('media')
      .update(updatePayload)
      .eq('id', body.id)
      .is('deleted_at', null)
      .select('id, alt_text, caption')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    revalidatePath('/admin/media');
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to update media metadata');
  }
}

export async function DELETE(request: Request) {
  try {
    await requireStaff();
    const adminSupabase = createAdminClient();
    let ids: string[] = [];

    const { searchParams } = new URL(request.url);
    const singleId = searchParams.get('id');
    if (singleId) {
      ids = [singleId];
    } else {
      const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
      if (Array.isArray(body.ids)) {
        ids = body.ids.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
      }
    }

    if (ids.length === 0) {
      return NextResponse.json({ error: 'No media IDs provided' }, { status: 400 });
    }

    const { error } = await adminSupabase
      .from('media')
      .update({ deleted_at: new Date().toISOString() })
      .in('id', ids.slice(0, 50));

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidatePath('/admin/media');
    return NextResponse.json({ success: true, deletedCount: ids.slice(0, 50).length });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to delete media');
  }
}
