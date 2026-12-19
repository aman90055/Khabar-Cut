import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { escapePostgrestFilter } from '@/utils/sanitize';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') ?? '1', 10));
    const pageSize = 50;
    const search = searchParams.get('search') ?? undefined;
    const roleFilter = searchParams.get('role') ?? undefined;

    let query = supabase
      .from('users')
      .select(`
        id, full_name, email, avatar_url, is_active, created_at,
        role:role_id ( id, name, slug )
      `, { count: 'exact' })
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);

    if (search) {
      const safeSearch = escapePostgrestFilter(search);
      if (safeSearch) {
        query = query.or(`full_name.ilike.%${safeSearch}%,email.ilike.%${safeSearch}%`);
      }
    }

    const { data: users, count, error } = await query;

    if (error) {
      console.error('Users fetch error:', error.message);
      return NextResponse.json({ data: [], meta: { total: 0 } });
    }

    let filtered = users ?? [];
    if (roleFilter) {
      filtered = filtered.filter((u: Record<string, unknown>) => {
        const role = u.role as { slug?: string } | null;
        return role?.slug === roleFilter;
      });
    }

    return NextResponse.json({
      data: filtered,
      meta: { total: count ?? 0, page, pageSize },
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to fetch users');
  }
}
