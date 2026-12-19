'use server';

import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { revalidateTag } from '@/lib/cache';
import { requireSuperAdmin, requireAuth } from '@/middleware/rbac';
import { createAuditLog } from '@/middleware/audit';
import { CACHE_TAGS, CACHE_PATHS } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  createUserSchema,
  updateUserSchema,
  updateProfileSchema,
  changeRoleSchema,
} from './schemas';
import type { CreateUserInput, UpdateUserInput } from './types';

export async function createUser(input: CreateUserInput) {
  const admin = await requireSuperAdmin();
  const validated = createUserSchema.parse(input);
  const supabase = createAdminClient();
  const now = new Date().toISOString();

  const tempPassword = `${crypto.randomBytes(12).toString('base64url')}Aa1!`;
  const { data: authData, error: authErr } = await supabase.auth.admin.createUser({
    email: validated.email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: { full_name: validated.fullName },
  });

  if (authErr || !authData.user) {
    throw new Error(authErr?.message || 'Failed to create auth account');
  }

  const { data: user, error } = await supabase
    .from('users')
    .insert({
      id: crypto.randomUUID(),
      email: validated.email,
      full_name: validated.fullName,
      phone: validated.phone || null,
      bio: validated.bio || null,
      auth_id: authData.user.id,
      auth_provider: 'email',
      role_id: validated.roleId,
      updated_at: now,
    })
    .select('*, role:role_id(id, name, slug, level)')
    .single();

  if (error || !user) {
    throw new Error(error?.message || 'Failed to create user');
  }

  await createAuditLog({
    userId: admin.id,
    action: 'CREATE_USER',
    entityType: 'user',
    entityId: user.id,
    newValues: JSON.parse(JSON.stringify(user)),
  });

  revalidateTag(CACHE_TAGS.USERS);
  revalidatePath(CACHE_PATHS.ADMIN_USERS);

  return { success: true, data: user };
}

export async function updateUser(id: string, input: UpdateUserInput) {
  const admin = await requireSuperAdmin();
  const validated = updateUserSchema.parse({ ...input, id });
  const supabase = createAdminClient();

  const { data: oldUser } = await supabase
    .from('users')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();

  if (!oldUser) {
    throw new Error('User not found');
  }

  const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (validated.email !== undefined) updatePayload.email = validated.email;
  if (validated.fullName !== undefined) updatePayload.full_name = validated.fullName;
  if (validated.phone !== undefined) updatePayload.phone = validated.phone || null;
  if (validated.bio !== undefined) updatePayload.bio = validated.bio || null;
  if (validated.roleId !== undefined) updatePayload.role_id = validated.roleId;

  const { data: user, error } = await supabase
    .from('users')
    .update(updatePayload)
    .eq('id', id)
    .select('*, role:role_id(id, name, slug, level)')
    .single();

  if (error || !user) {
    throw new Error(error?.message || 'Failed to update user');
  }

  await createAuditLog({
    userId: admin.id,
    action: 'UPDATE_USER',
    entityType: 'user',
    entityId: id,
    oldValues: JSON.parse(JSON.stringify(oldUser)),
    newValues: JSON.parse(JSON.stringify(user)),
  });

  revalidateTag(CACHE_TAGS.USERS);
  revalidatePath(CACHE_PATHS.ADMIN_USERS);

  return { success: true, data: user };
}

export async function deleteUser(id: string) {
  const admin = await requireSuperAdmin();
  if (id === admin.id) {
    throw new Error('Cannot delete your own Super Admin account');
  }

  const supabase = createAdminClient();
  const { data: oldUser } = await supabase
    .from('users')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();

  if (!oldUser) {
    throw new Error('User not found');
  }

  const now = new Date().toISOString();
  await supabase
    .from('users')
    .update({ deleted_at: now, is_active: false, updated_at: now })
    .eq('id', id);

  await createAuditLog({
    userId: admin.id,
    action: 'DELETE_USER',
    entityType: 'user',
    entityId: id,
    oldValues: JSON.parse(JSON.stringify(oldUser)),
  });

  revalidateTag(CACHE_TAGS.USERS);
  revalidatePath(CACHE_PATHS.ADMIN_USERS);

  return { success: true };
}

export async function changeUserRole(input: { userId: string; roleId: string }) {
  const admin = await requireSuperAdmin();
  const validated = changeRoleSchema.parse(input);
  const supabase = createAdminClient();

  const { data: oldUser } = await supabase
    .from('users')
    .select('*')
    .eq('id', validated.userId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!oldUser) {
    throw new Error('User not found');
  }

  const { data: user, error } = await supabase
    .from('users')
    .update({ role_id: validated.roleId, updated_at: new Date().toISOString() })
    .eq('id', validated.userId)
    .select('*, role:role_id(id, name, slug, level)')
    .single();

  if (error || !user) {
    throw new Error(error?.message || 'Failed to change user role');
  }

  await createAuditLog({
    userId: admin.id,
    action: 'CHANGE_USER_ROLE',
    entityType: 'user',
    entityId: validated.userId,
    oldValues: JSON.parse(JSON.stringify(oldUser)),
    newValues: JSON.parse(JSON.stringify(user)),
  });

  revalidateTag(CACHE_TAGS.USERS);
  revalidatePath(CACHE_PATHS.ADMIN_USERS);

  return { success: true, data: user };
}

export async function toggleUserActive(id: string) {
  const admin = await requireSuperAdmin();
  if (id === admin.id) {
    throw new Error('Cannot deactivate your own Super Admin account');
  }

  const supabase = createAdminClient();
  const { data: oldUser } = await supabase
    .from('users')
    .select('*')
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();

  if (!oldUser) {
    throw new Error('User not found');
  }

  const { data: user, error } = await supabase
    .from('users')
    .update({ is_active: !oldUser.is_active, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*, role:role_id(id, name, slug, level)')
    .single();

  if (error || !user) {
    throw new Error(error?.message || 'Failed to toggle user active state');
  }

  await createAuditLog({
    userId: admin.id,
    action: 'TOGGLE_USER_ACTIVE',
    entityType: 'user',
    entityId: id,
    oldValues: JSON.parse(JSON.stringify(oldUser)),
    newValues: JSON.parse(JSON.stringify(user)),
  });

  revalidateTag(CACHE_TAGS.USERS);
  revalidatePath(CACHE_PATHS.ADMIN_USERS);

  return { success: true, data: user };
}

export async function updateProfile(input: {
  fullName?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
}) {
  const currentUser = await requireAuth();
  const validated = updateProfileSchema.parse(input);
  const supabase = createAdminClient();

  const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (validated.fullName !== undefined) updatePayload.full_name = validated.fullName;
  if (validated.bio !== undefined) updatePayload.bio = validated.bio;
  if (validated.avatarUrl !== undefined) updatePayload.avatar_url = validated.avatarUrl || null;
  if (validated.phone !== undefined) updatePayload.phone = validated.phone || null;

  const { data: user, error } = await supabase
    .from('users')
    .update(updatePayload)
    .eq('id', currentUser.id)
    .select('*, role:role_id(id, name, slug, level)')
    .single();

  if (error || !user) {
    throw new Error(error?.message || 'Failed to update profile');
  }

  await createAuditLog({
    userId: currentUser.id,
    action: 'UPDATE_PROFILE',
    entityType: 'user',
    entityId: currentUser.id,
    oldValues: JSON.parse(JSON.stringify(currentUser)),
    newValues: JSON.parse(JSON.stringify(user)),
  });

  revalidateTag(CACHE_TAGS.USERS);

  return { success: true, data: user };
}
