import { ROLE_PERMISSIONS } from '@/config/permissions';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

const adminSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export class AuthService {
  public static async handleAuthCallback(supabaseUser: SupabaseUser) {
    const email = supabaseUser.email!;
    const metaName =
      supabaseUser.user_metadata?.full_name ||
      supabaseUser.user_metadata?.name ||
      email?.split('@')[0] ||
      'Reader';
    const avatarUrl =
      supabaseUser.user_metadata?.avatar_url ||
      supabaseUser.user_metadata?.picture ||
      null;
    const provider =
      supabaseUser.app_metadata?.provider ||
      (Array.isArray(supabaseUser.app_metadata?.providers)
        ? supabaseUser.app_metadata.providers[0]
        : null) ||
      'email';

    let { data: readerRole } = await adminSupabase
      .from('roles')
      .select('id')
      .eq('slug', 'reader')
      .maybeSingle();

    if (!readerRole) {
      const { data: newRole } = await adminSupabase
        .from('roles')
        .insert({
          id: randomUUID(),
          name: 'Reader',
          slug: 'reader',
          description: 'Default reader role',
          level: 100,
          is_system: true,
          updated_at: new Date().toISOString(),
        })
        .select('id')
        .maybeSingle();
      readerRole = newRole;
    }

    if (!readerRole) {
      throw new Error('Failed to obtain reader role');
    }

    let { data: existingUser } = await adminSupabase
      .from('users')
      .select('*')
      .eq('auth_id', supabaseUser.id)
      .maybeSingle();

    if (!existingUser) {
      const { data: existingUserByEmail } = await adminSupabase
        .from('users')
        .select('*')
        .ilike('email', email)
        .maybeSingle();

      existingUser = existingUserByEmail;
    }

    let user;
    const now = new Date().toISOString();

    if (existingUser) {
      if (existingUser.deleted_at || existingUser.is_active === false) {
        throw new Error('यह खाता निष्क्रिय कर दिया गया है (Account is inactive)');
      }

      const resolvedName =
        existingUser.full_name && existingUser.full_name !== 'Reader'
          ? existingUser.full_name
          : metaName;

      const { data: updatedUser, error: updateError } = await adminSupabase
        .from('users')
        .update({
          auth_id: supabaseUser.id,
          email,
          full_name: resolvedName,
          avatar_url: avatarUrl || existingUser.avatar_url || null,
          is_verified: Boolean(existingUser.is_verified || supabaseUser.email_confirmed_at),
          last_login_at: now,
          updated_at: now,
        })
        .eq('id', existingUser.id)
        .select(`*, role:role_id(*)`)
        .single();

      if (updateError) {
        console.error('Update User Error:', updateError);
        throw new Error(updateError.message);
      }
      user = updatedUser;
    } else {
      const { data: newUser, error: insertError } = await adminSupabase
        .from('users')
        .insert({
          id: randomUUID(),
          auth_id: supabaseUser.id,
          email,
          full_name: metaName,
          avatar_url: avatarUrl,
          auth_provider: provider,
          role_id: readerRole.id,
          is_active: true,
          is_verified: Boolean(supabaseUser.email_confirmed_at),
          last_login_at: now,
          updated_at: now,
        })
        .select(`*, role:role_id(*)`)
        .single();

      if (insertError) {
        console.error('Insert User Error:', insertError);
        throw new Error(insertError.message);
      }
      user = newUser;
    }

    if (!user) {
      throw new Error('Failed to create or update user record in database');
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      avatarUrl: user.avatar_url,
      authProvider: user.auth_provider,
      authId: user.auth_id,
      roleId: user.role_id,
      isActive: user.is_active,
      isVerified: user.is_verified,
      lastLoginAt: user.last_login_at,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
      deletedAt: user.deleted_at,
      role: Array.isArray(user.role) ? user.role[0] : user.role,
    };
  }

  public static async getUserWithPermissions(userId: string) {
    const { data: user } = await adminSupabase
      .from('users')
      .select(`*, role:role_id(*)`)
      .eq('id', userId)
      .is('deleted_at', null)
      .maybeSingle();

    if (!user) {
      return null;
    }

    const formattedRole = Array.isArray(user.role) ? user.role[0] : user.role;
    const roleSlug = formattedRole?.slug || 'reader';
    const permissions = ROLE_PERMISSIONS[roleSlug as keyof typeof ROLE_PERMISSIONS] || [];

    return {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      avatarUrl: user.avatar_url,
      role: formattedRole,
      permissions,
    };
  }
}
