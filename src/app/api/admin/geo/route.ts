import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const staffUser = await requireStaff();
    const supabase = createAdminClient();
    const canPickAuthor = !['reporter', 'district-reporter', 'contributor', 'ceo'].includes(
      staffUser.role.slug
    );

    const [statesRes, districtsRes, authorsRes] = await Promise.all([
      supabase.from('states').select('id, name, slug, code').order('name', { ascending: true }),
      supabase
        .from('districts')
        .select('id, name, slug, state_id')
        .order('name', { ascending: true }),
      canPickAuthor
        ? supabase
            .from('users')
            .select('id, full_name, role:role_id(name, slug, level)')
            .eq('is_active', true)
            .order('full_name', { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

    const authors = canPickAuthor
      ? ((authorsRes.data || []) as Array<{
          id: string;
          full_name?: string | null;
          role?: { name?: string | null; slug?: string | null; level?: number | null } | Array<{ name?: string | null; slug?: string | null; level?: number | null }> | null;
        }>)
          .filter((u) => {
            const role = Array.isArray(u.role) ? u.role[0] : u.role;
            return role && typeof role.level === 'number' && role.level <= 49;
          })
          .map((u) => {
            const role = Array.isArray(u.role) ? u.role[0] : u.role;
            return {
              id: u.id,
              name: u.full_name || 'Newsroom Staff',
              roleName: role?.name || 'Team',
            };
          })
      : [];

    return NextResponse.json(
      {
        states: statesRes.data || [],
        districts: districtsRes.data || [],
        authors,
      },
      {
        headers: { 'Cache-Control': 'private, max-age=60' },
      }
    );
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to load geo metadata');
  }
}
