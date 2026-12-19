import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { createAuditLog } from '@/middleware/audit';
import { generateSlug } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const updateMemberSchema = z.object({
  fullName: z.string().trim().min(2, 'नाम कम से कम 2 अक्षरों का होना चाहिए').max(100).optional(),
  email: z.string().trim().toLowerCase().email('मान्य ईमेल दर्ज करें').optional(),
  phone: z.string().trim().max(25).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  avatarUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || v === '' || /^https?:\/\//i.test(v), 'Valid image URL required'),
  roleId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
  isVerified: z.boolean().optional(),
  password: z.string().min(8, 'नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए').optional().or(z.literal('')),
  restore: z.boolean().optional(),
  createAuthorProfile: z.boolean().optional(),
  authorDisplayName: z.string().trim().max(100).optional().nullable(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await params;
    const body = await request.json();
    const parsed = updateMemberSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();
    const now = new Date().toISOString();

    const { data: targetUser, error: fetchErr } = await supabase
      .from('users')
      .select('*, role:role_id(id, name, slug, level)')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const currentRole = Array.isArray(targetUser.role) ? targetUser.role[0] : targetUser.role;

    if (id === admin.id) {
      if (input.isActive === false) {
        return NextResponse.json(
          { error: 'आप अपने स्वयं के Super Admin खाते को निष्क्रिय (Suspend) नहीं कर सकते।' },
          { status: 400 }
        );
      }
      if (input.roleId && input.roleId !== currentRole?.id) {
        const { data: nextRole } = await supabase
          .from('roles')
          .select('slug, level')
          .eq('id', input.roleId)
          .maybeSingle();
        if (nextRole && nextRole.slug !== 'super-admin' && nextRole.level !== 0) {
          return NextResponse.json(
            { error: 'आप अपने स्वयं के खाते का Super Admin पद नहीं हटा सकते।' },
            { status: 400 }
          );
        }
      }
    }

    const updatePayload: Record<string, unknown> = { updated_at: now };
    if (input.fullName !== undefined) updatePayload.full_name = input.fullName;
    if (input.email !== undefined) updatePayload.email = input.email;
    if (input.phone !== undefined) updatePayload.phone = input.phone || null;
    if (input.bio !== undefined) updatePayload.bio = input.bio || null;
    if (input.avatarUrl !== undefined) updatePayload.avatar_url = input.avatarUrl || null;
    if (input.roleId !== undefined) updatePayload.role_id = input.roleId;
    if (input.isActive !== undefined) updatePayload.is_active = input.isActive;
    if (input.isVerified !== undefined) updatePayload.is_verified = input.isVerified;
    if (input.restore === true) {
      updatePayload.deleted_at = null;
      updatePayload.is_active = true;
    }

    const { data: updatedUser, error: updateErr } = await supabase
      .from('users')
      .update(updatePayload)
      .eq('id', id)
      .select('*, role:role_id(id, name, slug, level)')
      .single();

    if (updateErr || !updatedUser) {
      return NextResponse.json(
        { error: updateErr?.message || 'Failed to update user' },
        { status: 500 }
      );
    }

    // Sync Supabase Auth user when linked
    const authId = targetUser.auth_id as string | null;
    if (authId && !authId.startsWith('manual_') && !authId.startsWith('guest_')) {
      const authUpdates: Record<string, unknown> = {};
      if (input.email && input.email !== targetUser.email) authUpdates.email = input.email;
      if (input.password && input.password.trim().length >= 8) {
        authUpdates.password = input.password.trim();
      }
      if (input.fullName) {
        authUpdates.user_metadata = { full_name: input.fullName };
      }
      if (input.restore === true || input.isActive === true) {
        authUpdates.ban_duration = 'none';
      } else if (input.isActive === false) {
        authUpdates.ban_duration = '876000h';
      }
      if (Object.keys(authUpdates).length > 0) {
        await supabase.auth.admin.updateUserById(authId, authUpdates).catch(() => {});
      }
    }

    // Sync Author profile if present or requested
    const { data: existingAuthor } = await supabase
      .from('authors')
      .select('id')
      .eq('user_id', id)
      .maybeSingle();

    if (existingAuthor) {
      const authorUpdate: Record<string, unknown> = { updated_at: now };
      if (input.authorDisplayName || input.fullName) {
        authorUpdate.display_name = (input.authorDisplayName || input.fullName)!.trim();
      }
      if (input.bio !== undefined) authorUpdate.bio = input.bio || null;
      if (input.avatarUrl !== undefined) authorUpdate.avatar_url = input.avatarUrl || null;
      if (input.isVerified !== undefined) authorUpdate.is_verified = input.isVerified;
      if (input.restore === true) authorUpdate.deleted_at = null;
      await supabase.from('authors').update(authorUpdate).eq('id', existingAuthor.id);
    } else if (input.createAuthorProfile) {
      const displayName = (input.authorDisplayName || updatedUser.full_name || 'Author').trim();
      const authorId = crypto.randomUUID();
      const baseSlug = generateSlug(displayName) || 'author';
      await supabase.from('authors').insert({
        id: authorId,
        user_id: id,
        display_name: displayName,
        slug: `${baseSlug}-${authorId.slice(0, 6)}`,
        bio: updatedUser.bio || null,
        avatar_url: updatedUser.avatar_url || null,
        is_verified: Boolean(updatedUser.is_verified),
        updated_at: now,
      });
    }

    await createAuditLog({
      userId: admin.id,
      action: input.restore ? 'RESTORE_USER' : 'UPDATE_USER',
      entityType: 'user',
      entityId: id,
      oldValues: {
        email: targetUser.email,
        fullName: targetUser.full_name,
        isActive: targetUser.is_active,
        roleId: targetUser.role_id,
      },
      newValues: {
        email: updatedUser.email,
        fullName: updatedUser.full_name,
        isActive: updatedUser.is_active,
        roleId: updatedUser.role_id,
      },
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to update member');
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const permanent = searchParams.get('permanent') === 'true';

    if (id === admin.id) {
      return NextResponse.json(
        { error: 'आप अपने स्वयं के Super Admin खाते को डिलीट नहीं कर सकते।' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const { data: targetUser, error: fetchErr } = await supabase
      .from('users')
      .select('*, role:role_id(id, name, slug, level)')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const targetRole = Array.isArray(targetUser.role) ? targetUser.role[0] : targetUser.role;
    if (targetRole?.slug === 'super-admin' || targetRole?.level === 0) {
      const { count: otherSuperAdmins } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role_id', targetRole.id)
        .eq('is_active', true)
        .is('deleted_at', null)
        .neq('id', id);

      if (!otherSuperAdmins || otherSuperAdmins === 0) {
        return NextResponse.json(
          { error: 'कम से कम एक सक्रिय Super Admin सिस्टम में रहना अनिवार्य है।' },
          { status: 400 }
        );
      }
    }

    const now = new Date().toISOString();
    const authId = targetUser.auth_id as string | null;

    if (permanent) {
      // Remove clean dependencies if user has no linked editorial content
      await Promise.all([
        supabase.from('sessions').delete().eq('user_id', id),
        supabase.from('bookmarks').delete().eq('user_id', id),
        supabase.from('notifications').delete().eq('user_id', id),
        supabase.from('global_user_preferences').delete().eq('user_id', id),
      ]);

      await supabase.from('authors').delete().eq('user_id', id);
      const { error: hardDeleteErr } = await supabase.from('users').delete().eq('id', id);

      if (hardDeleteErr) {
        // Fallback cleanly to soft-delete if articles/comments FK protects historical records
        await supabase
          .from('users')
          .update({ deleted_at: now, is_active: false, updated_at: now })
          .eq('id', id);
        await supabase
          .from('authors')
          .update({ deleted_at: now, updated_at: now })
          .eq('user_id', id);
      }

      if (authId && !authId.startsWith('manual_') && !authId.startsWith('guest_')) {
        await supabase.auth.admin.deleteUser(authId).catch(() => {});
      }
    } else {
      const { error: softErr } = await supabase
        .from('users')
        .update({
          deleted_at: now,
          is_active: false,
          updated_at: now,
        })
        .eq('id', id);

      if (softErr) {
        return NextResponse.json({ error: softErr.message }, { status: 500 });
      }

      await supabase
        .from('authors')
        .update({ deleted_at: now, updated_at: now })
        .eq('user_id', id);

      if (authId && !authId.startsWith('manual_') && !authId.startsWith('guest_')) {
        await supabase.auth.admin.updateUserById(authId, { ban_duration: '876000h' }).catch(() => {});
      }
    }

    await createAuditLog({
      userId: admin.id,
      action: permanent ? 'PERMANENT_DELETE_USER' : 'REMOVE_USER',
      entityType: 'user',
      entityId: id,
      oldValues: { email: targetUser.email, fullName: targetUser.full_name },
    });

    return NextResponse.json({ success: true, permanent });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to remove member');
  }
}
