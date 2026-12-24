import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import { requireAuth, handleApiAuthError } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { createAuditLog } from '@/middleware/audit';

export const dynamic = 'force-dynamic';

function normalizeSocialUrl(raw: string | null | undefined, platform: string): string | null {
  const val = (raw || '').trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val)) return val.slice(0, 300);
  // Reject unsafe schemes like javascript:, data:, vbscript:
  if (/^[a-z]+:/i.test(val)) return null;
  const handle = val.replace(/^@+/, '').trim();
  if (!handle) return null;
  switch (platform) {
    case 'twitter':
      return `https://x.com/${handle}`;
    case 'instagram':
      return `https://instagram.com/${handle}`;
    case 'facebook':
      return `https://facebook.com/${handle}`;
    case 'youtube':
      return `https://youtube.com/@${handle}`;
    case 'linkedin':
      return `https://linkedin.com/in/${handle}`;
    default:
      return null;
  }
}

const socialVisibilitySchema = z
  .object({
    showBio: z.boolean().optional(),
    showSocials: z.boolean().optional(),
    showStats: z.boolean().optional(),
    showDesignation: z.boolean().optional(),
  })
  .optional();

const socialLinksSchema = z
  .object({
    designation: z.string().trim().max(80).optional().nullable(),
    twitter: z.string().trim().max(300).optional().nullable(),
    facebook: z.string().trim().max(300).optional().nullable(),
    instagram: z.string().trim().max(300).optional().nullable(),
    linkedin: z.string().trim().max(300).optional().nullable(),
    youtube: z.string().trim().max(300).optional().nullable(),
    visibility: socialVisibilitySchema,
  })
  .optional();

const updateMeSchema = z.object({
  fullName: z.string().trim().min(2, 'नाम कम से कम 2 अक्षरों का होना चाहिए').max(100),
  phone: z
    .string()
    .trim()
    .max(25)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  customUserId: z
    .string()
    .trim()
    .toLowerCase()
    .max(30, 'Custom User ID अधिकतम 30 अक्षरों की हो सकती है')
    .optional()
    .nullable()
    .transform((v) => (v ? v.replace(/^@+/, '').trim() : null))
    .refine((v) => !v || /^[a-z0-9][a-z0-9._-]{2,29}$/.test(v), {
      message: 'Custom User ID में केवल छोटे अक्षर (a-z), अंक (0-9), _, ., - (3–30 अक्षर) हो सकते हैं',
    }),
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
  socialLinks: socialLinksSchema,
});

function buildAuthorSlug(name: string, userId: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 32);
  return `${base || 'author'}-${userId.slice(0, 6)}`;
}

export async function GET() {
  try {
    const user = await requireAuth();
    const adminSupabase = createAdminClient();
    const [{ data: authorProfile }, { data: handleRow }] = await Promise.all([
      adminSupabase
        .from('authors')
        .select('id, display_name, slug, bio, avatar_url, is_verified, social_links')
        .eq('user_id', user.id)
        .is('deleted_at', null)
        .maybeSingle(),
      adminSupabase
        .from('settings')
        .select('value')
        .eq('group', 'user_handles')
        .eq('key', user.id)
        .maybeSingle(),
    ]);

    const handleVal = handleRow?.value as { customUserId?: string } | null;

    return NextResponse.json({
      data: {
        ...user,
        customUserId: typeof handleVal?.customUserId === 'string' ? handleVal.customUserId : null,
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

    const { fullName, phone, customUserId, bio, avatarUrl, socialLinks } = parsed.data;
    const now = new Date().toISOString();
    const adminSupabase = createAdminClient();

    // Enforce unique Custom User ID across users using settings(group='user_handles')
    let savedCustomUserId: string | null | undefined = undefined;
    if (customUserId !== undefined) {
      if (customUserId) {
        const { data: allHandles } = await adminSupabase
          .from('settings')
          .select('id, key, value')
          .eq('group', 'user_handles')
          .limit(5000);
        const takenByOther = (allHandles || []).some((row) => {
          const val = row.value as { customUserId?: string } | null;
          return (
            row.key !== currentUser.id &&
            typeof val?.customUserId === 'string' &&
            val.customUserId.toLowerCase() === customUserId.toLowerCase()
          );
        });
        if (takenByOther) {
          return NextResponse.json(
            { success: false, error: `User ID "${customUserId}" पहले से किसी और के पास है। कोई दूसरी ID चुनें।` },
            { status: 409 }
          );
        }
        const existingHandle = (allHandles || []).find((row) => row.key === currentUser.id);
        if (existingHandle?.id) {
          await adminSupabase
            .from('settings')
            .update({ value: { customUserId }, updated_at: now })
            .eq('id', existingHandle.id);
        } else {
          await adminSupabase.from('settings').insert({
            id: crypto.randomUUID(),
            group: 'user_handles',
            key: currentUser.id,
            value: { customUserId },
            updated_at: now,
          });
        }
        savedCustomUserId = customUserId;
      } else {
        await adminSupabase
          .from('settings')
          .delete()
          .eq('group', 'user_handles')
          .eq('key', currentUser.id);
        savedCustomUserId = null;
      }
    }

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

    // Keep linked author card synced (and persist social_links + hide/show visibility flags)
    const { data: existingAuthor } = await adminSupabase
      .from('authors')
      .select('id, slug, social_links')
      .eq('user_id', currentUser.id)
      .is('deleted_at', null)
      .maybeSingle();

    const existingSocial =
      existingAuthor?.social_links && typeof existingAuthor.social_links === 'object'
        ? (existingAuthor.social_links as Record<string, unknown>)
        : {};

    const mergedSocial: Record<string, unknown> = { ...existingSocial };
    if (socialLinks) {
      const designation = (socialLinks.designation || '').trim();
      if (designation) mergedSocial.designation = designation;
      else delete mergedSocial.designation;

      for (const platform of ['twitter', 'facebook', 'instagram', 'linkedin', 'youtube'] as const) {
        const normalized = normalizeSocialUrl(socialLinks[platform], platform);
        if (normalized) mergedSocial[platform] = normalized;
        else delete mergedSocial[platform];
      }

      if (socialLinks.visibility) {
        const prevVis =
          existingSocial.visibility && typeof existingSocial.visibility === 'object'
            ? (existingSocial.visibility as Record<string, unknown>)
            : {};
        mergedSocial.visibility = {
          showBio: socialLinks.visibility.showBio ?? (prevVis.showBio !== false),
          showSocials: socialLinks.visibility.showSocials ?? (prevVis.showSocials !== false),
          showStats: socialLinks.visibility.showStats ?? (prevVis.showStats !== false),
          showDesignation:
            socialLinks.visibility.showDesignation ?? (prevVis.showDesignation !== false),
        };
      }
    }

    let authorSlug: string | null = existingAuthor?.slug || null;
    const roleObj = Array.isArray(updatedUser.role) ? updatedUser.role[0] : updatedUser.role;
    const isTeamMember = roleObj && typeof roleObj.level === 'number' && roleObj.level <= 49;

    if (existingAuthor?.id) {
      await adminSupabase
        .from('authors')
        .update({
          display_name: fullName,
          bio,
          avatar_url: avatarUrl,
          social_links: mergedSocial,
          updated_at: now,
        })
        .eq('id', existingAuthor.id);
    } else if (isTeamMember && socialLinks) {
      const newSlug = buildAuthorSlug(fullName, currentUser.id);
      const { data: created } = await adminSupabase
        .from('authors')
        .insert({
          id: crypto.randomUUID(),
          user_id: currentUser.id,
          display_name: fullName,
          slug: newSlug,
          bio,
          avatar_url: avatarUrl,
          social_links: mergedSocial,
          is_verified: Boolean(updatedUser.is_verified),
          created_at: now,
          updated_at: now,
        })
        .select('slug')
        .maybeSingle();
      authorSlug = created?.slug || null;
    }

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
        role: roleObj,
        ...(savedCustomUserId !== undefined ? { customUserId: savedCustomUserId } : {}),
        authorSlug,
        socialLinks: mergedSocial,
      },
    });
  } catch (error) {
    return handleApiAuthError(error, 'Failed to update profile');
  }
}
