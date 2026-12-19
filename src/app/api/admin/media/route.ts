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
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(40);

    if (type && type !== 'ALL') {
      queryBuilder = queryBuilder.eq('type', type);
    }

    if (query) {
      const safeQuery = escapePostgrestFilter(query);
      if (safeQuery) {
        queryBuilder = queryBuilder.or(`filename.ilike.%${safeQuery}%,original_name.ilike.%${safeQuery}%`);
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
