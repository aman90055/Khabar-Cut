import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, handleApiAuthError } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { createAuditLog } from '@/middleware/audit';

export const dynamic = 'force-dynamic';

const updateMeSchema = z.object({
  fullName: z.string().trim().min(2, 'नाम कम से कम 2 अक्षरों का होना चाहिए').max(100),
  phone: z
    .string()
    .trim()
    .max(25)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  bio: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  avatarUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || v === '' || /^https?:\/\//i.test(v), {
      message: 'Valid http/https image URL required',
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export async function GET() {
  try {
    const user = await requireAuth();
    const adminSupabase = createAdminClient();
    const { data: authorProfile } = await adminSupabase
      .from('authors')
      .select('id, display_name, slug, bio, avatar_url, is_verified')
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .maybeSingle();

    return NextResponse.json({
      data: {
        ...user,
        authorProfile: authorProfile || null,
      },
    });
  } catch (error) {
    return handleApiAuthError(error, 'Failed to fetch current user');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await requireAuth();
    const body = await request.json();
    const parsed = updateMeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid profile data' },
        { status: 400 }
      );
    }

    const { fullName, phone, bio, avatarUrl } = parsed.data;
    const now = new Date().toISOString();
    const adminSupabase = createAdminClient();

    const { data: updatedUser, error } = await adminSupabase
      .from('users')
      .update({
        full_name: fullName,
        phone,
        bio,
        avatar_url: avatarUrl,
        updated_at: now,
      })
      .eq('id', currentUser.id)
      .select(`
        id, full_name, email, avatar_url, phone, bio, auth_provider, is_verified, is_active,
        role:role_id ( id, name, slug, level )
      `)
      .single();

    if (error || !updatedUser) {
      throw new Error(error?.message || 'Failed to update profile');
    }

    // Keep linked author card synced if user is an author
    await adminSupabase
      .from('authors')
      .update({
        display_name: fullName,
        bio,
        avatar_url: avatarUrl,
        updated_at: now,
      })
      .eq('user_id', currentUser.id)
      .is('deleted_at', null);

    await createAuditLog({
      userId: currentUser.id,
      action: 'UPDATE_PROFILE',
      entityType: 'user',
      entityId: currentUser.id,
      oldValues: { fullName: currentUser.fullName, phone: currentUser.phone },
      newValues: { fullName, phone },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      data: {
        id: updatedUser.id,
        fullName: updatedUser.full_name,
        email: updatedUser.email,
        avatarUrl: updatedUser.avatar_url,
        phone: updatedUser.phone,
        bio: updatedUser.bio,
        authProvider: updatedUser.auth_provider,
        isVerified: updatedUser.is_verified,
        isActive: updatedUser.is_active,
        role: Array.isArray(updatedUser.role) ? updatedUser.role[0] : updatedUser.role,
      },
    });
  } catch (error) {
    return handleApiAuthError(error, 'Failed to update profile');
  }
}
