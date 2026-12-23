import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, handleApiAuthError } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { createAuditLog } from '@/middleware/audit';

export const dynamic = 'force-dynamic';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const pressCardSchema = z.object({
  designation: z.string().trim().max(80).optional(),
  bureau: z.string().trim().max(100).optional(),
  bloodGroup: z.string().trim().max(10).optional(),
  phone: z.string().trim().max(30).optional(),
  emergencyContact: z.string().trim().max(40).optional(),
  coverageArea: z.string().trim().max(120).optional(),
  validUpto: z.string().trim().max(40).optional(),
  theme: z.enum(['classic', 'executive']).optional(),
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

function isSuperAdminUser(user: { role: { slug: string; level: number } }): boolean {
  return user.role.slug === 'super-admin' || user.role.level === 0;
}

function extractPressCard(socialLinks: unknown) {
  if (!socialLinks || typeof socialLinks !== 'object') return {};
  const obj = socialLinks as Record<string, unknown>;
  const pc = obj.pressCard;
  if (!pc || typeof pc !== 'object') return {};
  const p = pc as Record<string, unknown>;
  return {
    designation: typeof p.designation === 'string' ? p.designation : undefined,
    bureau: typeof p.bureau === 'string' ? p.bureau : undefined,
    bloodGroup: typeof p.bloodGroup === 'string' ? p.bloodGroup : undefined,
    phone: typeof p.phone === 'string' ? p.phone : undefined,
    emergencyContact: typeof p.emergencyContact === 'string' ? p.emergencyContact : undefined,
    coverageArea: typeof p.coverageArea === 'string' ? p.coverageArea : undefined,
    validUpto: typeof p.validUpto === 'string' ? p.validUpto : undefined,
    theme: p.theme === 'executive' ? ('executive' as const) : p.theme === 'classic' ? ('classic' as const) : undefined,
  };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const currentUser = await requireAuth();
    const { userId } = await context.params;
    const normalizedId = userId.trim();

    if (!UUID_REGEX.test(normalizedId)) {
      return NextResponse.json({ success: false, error: 'Invalid user ID' }, { status: 400 });
    }

    const isSuper = isSuperAdminUser(currentUser);
    if (!isSuper && currentUser.id !== normalizedId) {
      return NextResponse.json(
        { success: false, error: 'आपको यह प्रेस कार्ड देखने की अनुमति नहीं है।' },
        { status: 403 }
      );
    }

    const adminSupabase = createAdminClient();
    const [{ data: targetUser }, { data: authorRow }] = await Promise.all([
      adminSupabase
        .from('users')
        .select('id, phone')
        .eq('id', normalizedId)
        .maybeSingle(),
      adminSupabase
        .from('authors')
        .select('id, social_links')
        .eq('user_id', normalizedId)
        .is('deleted_at', null)
        .maybeSingle(),
    ]);

    if (!targetUser) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json(
      {
        success: true,
        canEditOfficial: isSuper,
        phone: targetUser.phone || null,
        pressCard: extractPressCard(authorRow?.social_links),
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return handleApiAuthError(error, 'Failed to load press card details');
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const currentUser = await requireAuth();
    const { userId } = await context.params;
    const normalizedId = userId.trim();

    if (!UUID_REGEX.test(normalizedId)) {
      return NextResponse.json({ success: false, error: 'Invalid user ID' }, { status: 400 });
    }

    const isSuper = isSuperAdminUser(currentUser);
    if (!isSuper && currentUser.id !== normalizedId) {
      return NextResponse.json(
        { success: false, error: 'आपको इस प्रेस कार्ड को अपडेट करने की अनुमति नहीं है।' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = pressCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid press card fields' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const adminSupabase = createAdminClient();
    const [{ data: targetUser, error: userErr }, { data: existingAuthor }] = await Promise.all([
      adminSupabase
        .from('users')
        .select('id, full_name, bio, avatar_url, phone, is_verified, role:role_id(level)')
        .eq('id', normalizedId)
        .maybeSingle(),
      adminSupabase
        .from('authors')
        .select('id, social_links')
        .eq('user_id', normalizedId)
        .is('deleted_at', null)
        .maybeSingle(),
    ]);

    if (userErr || !targetUser) {
      return NextResponse.json({ success: false, error: 'User not found' }, { status: 404 });
    }

    const existingSocial =
      existingAuthor?.social_links && typeof existingAuthor.social_links === 'object'
        ? (existingAuthor.social_links as Record<string, unknown>)
        : {};
    const prevPressCard = extractPressCard(existingSocial);

    const nextPressCard: Record<string, string> = {};
    const apply = (key: keyof typeof nextPressCard | string, value: string | undefined) => {
      if (value && value.trim()) nextPressCard[key] = value.trim();
    };

    // Official credential fields can only be changed by Super Admin
    if (isSuper) {
      apply('designation', input.designation !== undefined ? input.designation : prevPressCard.designation);
      apply('bureau', input.bureau !== undefined ? input.bureau : prevPressCard.bureau);
      apply('coverageArea', input.coverageArea !== undefined ? input.coverageArea : prevPressCard.coverageArea);
      apply('validUpto', input.validUpto !== undefined ? input.validUpto : prevPressCard.validUpto);
    } else {
      apply('designation', prevPressCard.designation);
      apply('bureau', prevPressCard.bureau);
      apply('coverageArea', prevPressCard.coverageArea);
      apply('validUpto', prevPressCard.validUpto);
    }

    // Personal emergency/contact/theme fields can be edited by self or Super Admin
    apply('bloodGroup', input.bloodGroup !== undefined ? input.bloodGroup.toUpperCase() : prevPressCard.bloodGroup);
    apply('phone', input.phone !== undefined ? input.phone : prevPressCard.phone);
    apply('emergencyContact', input.emergencyContact !== undefined ? input.emergencyContact : prevPressCard.emergencyContact);
    apply('theme', input.theme !== undefined ? input.theme : prevPressCard.theme);

    const mergedSocial: Record<string, unknown> = {
      ...existingSocial,
      pressCard: nextPressCard,
    };

    const now = new Date().toISOString();

    if (existingAuthor?.id) {
      const { error: authorErr } = await adminSupabase
        .from('authors')
        .update({
          social_links: mergedSocial,
          updated_at: now,
        })
        .eq('id', existingAuthor.id);
      if (authorErr) {
        throw new Error(authorErr.message);
      }
    } else {
      const { error: createErr } = await adminSupabase.from('authors').insert({
        id: crypto.randomUUID(),
        user_id: targetUser.id,
        display_name: targetUser.full_name,
        slug: buildAuthorSlug(targetUser.full_name, targetUser.id),
        bio: targetUser.bio || null,
        avatar_url: targetUser.avatar_url || null,
        social_links: mergedSocial,
        is_verified: Boolean(targetUser.is_verified),
        created_at: now,
        updated_at: now,
      });
      if (createErr) {
        throw new Error(createErr.message);
      }
    }

    // Sync users.phone when phone field was explicitly saved
    if (input.phone !== undefined) {
      await adminSupabase
        .from('users')
        .update({
          phone: input.phone.trim() || null,
          updated_at: now,
        })
        .eq('id', targetUser.id);
    }

    await createAuditLog({
      action: 'PRESS_CARD_UPDATED',
      entityType: 'press_card',
      entityId: targetUser.id,
      userId: currentUser.id,
      newValues: {
        updatedBySelf: currentUser.id === targetUser.id,
        officialFieldsEdited: isSuper,
      },
      request,
    }).catch(() => {});

    revalidatePath(`/verify-press/${targetUser.id}`);

    return NextResponse.json({
      success: true,
      canEditOfficial: isSuper,
      pressCard: nextPressCard,
    });
  } catch (error) {
    return handleApiAuthError(error, 'Failed to save press card details');
  }
}
