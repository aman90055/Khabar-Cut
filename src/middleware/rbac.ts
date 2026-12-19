import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/supabase/server';
import { AppError, UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { hasPermission } from '@/config/permissions';
import { createAdminClient } from '@/lib/supabase/admin';

export interface AuthenticatedStaffUser {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  phone: string | null;
  bio: string | null;
  authProvider: string;
  isVerified: boolean;
  isActive: boolean;
  role: {
    id: string;
    name: string;
    slug: string;
    level: number;
  };
}

export async function requireAuth(): Promise<AuthenticatedStaffUser> {
  const authUser = await getAuthUser();
  if (!authUser) {
    throw new UnauthorizedError();
  }

  const adminSupabase = createAdminClient();
  const { data: user, error } = await adminSupabase
    .from('users')
    .select(`
      id, full_name, email, avatar_url, phone, bio, auth_provider, is_verified, is_active,
      role:role_id ( id, name, slug, level )
    `)
    .eq('auth_id', authUser.id)
    .is('deleted_at', null)
    .maybeSingle();

  if (error || !user || !user.is_active) {
    throw new UnauthorizedError('User account is inactive or not found in system database');
  }

  const userRole = Array.isArray(user.role)
    ? user.role[0]
    : (user.role as unknown as { id: string; name: string; slug: string; level: number } | null);

  if (!userRole) {
    throw new UnauthorizedError('User has no assigned role');
  }

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    avatarUrl: user.avatar_url || null,
    phone: user.phone || null,
    bio: user.bio || null,
    authProvider: user.auth_provider || 'email',
    isVerified: Boolean(user.is_verified),
    isActive: user.is_active,
    role: userRole,
  };
}

/**
 * Ensures the caller is an authenticated staff/admin team member
 * (excludes guest level=50 and reader level=100).
 */
export async function requireStaff(maxLevel = 49): Promise<AuthenticatedStaffUser> {
  const user = await requireAuth();

  if (user.role.slug === 'super-admin' || user.role.level === 0) {
    return user;
  }

  if (user.role.level > maxLevel) {
    throw new ForbiddenError('Staff or Admin privileges required');
  }

  return user;
}

export function isSuperAdminUser(user: Pick<AuthenticatedStaffUser, 'role'>): boolean {
  return user.role.slug === 'super-admin' || user.role.level === 0;
}

/**
 * Ensures only Super Admin (role slug 'super-admin' or level 0) can access
 * team/user/role/author/settings management panels and APIs.
 */
export async function requireSuperAdmin(): Promise<AuthenticatedStaffUser> {
  const user = await requireAuth();

  if (!isSuperAdminUser(user)) {
    throw new ForbiddenError('Only Super Admin is authorized for this panel and action');
  }

  return user;
}

export async function requireRole(minimumLevel: number) {
  const user = await requireAuth();

  if (user.role.slug === 'super-admin' || user.role.level === 0) {
    return user;
  }

  if (user.role.level > minimumLevel) {
    throw new ForbiddenError('You do not have the required access level');
  }

  return user;
}

export async function requirePermission(resource: string, action: string) {
  const user = await requireAuth();

  if (user.role.slug === 'super-admin' || user.role.level === 0) {
    return user;
  }

  const allowed = hasPermission(user.role.slug, resource, action);
  if (!allowed) {
    throw new ForbiddenError(`Missing permission: ${resource}:${action}`);
  }

  return user;
}

export function handleApiAuthError(error: unknown, fallbackMessage = 'Request failed') {
  if (error instanceof AppError) {
    return NextResponse.json({ success: false, error: error.message }, { status: error.statusCode });
  }
  const message = error instanceof Error ? error.message : fallbackMessage;
  return NextResponse.json({ success: false, error: message }, { status: 500 });
}
