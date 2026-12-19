import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { createAuditLog } from '@/middleware/audit';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await requireSuperAdmin();
    const { userId, roleId } = await request.json();

    if (!userId || !roleId) {
      return NextResponse.json({ error: 'User ID and Role ID are required' }, { status: 400 });
    }

    const adminSupabase = createAdminClient();
    const [{ data: existingUser }, { data: nextRole }] = await Promise.all([
      adminSupabase
        .from('users')
        .select('id, role_id, email, full_name, role:role_id(id, name, slug, level)')
        .eq('id', userId)
        .maybeSingle(),
      adminSupabase
        .from('roles')
        .select('id, name, slug, level')
        .eq('id', roleId)
        .is('deleted_at', null)
        .maybeSingle(),
    ]);

    if (!existingUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if (!nextRole) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 });
    }

    if (userId === currentUser.id && nextRole.slug !== 'super-admin' && nextRole.level !== 0) {
      return NextResponse.json(
        { error: 'आप अपने स्वयं के Super Admin खाते को किसी अन्य पद पर डिमोट नहीं कर सकते।' },
        { status: 400 }
      );
    }

    const { data: updatedUser, error } = await adminSupabase
      .from('users')
      .update({
        role_id: roleId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId)
      .select('*, role:role_id(id, name, slug, level)')
      .single();

    if (error || !updatedUser) {
      return NextResponse.json({ error: error?.message || 'Failed to update role' }, { status: 500 });
    }

    await createAuditLog({
      userId: currentUser.id,
      action: 'CHANGE_USER_ROLE',
      entityType: 'user',
      entityId: userId,
      oldValues: { roleId: existingUser.role_id },
      newValues: { roleId, roleSlug: nextRole.slug },
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to update role');
  }
}
