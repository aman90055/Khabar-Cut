import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { createAuditLog } from '@/middleware/audit';
import { generateSlug } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const createAuthorSchema = z.object({
  userId: z.string().uuid('Valid user ID required'),
  displayName: z.string().trim().min(2).max(100),
  bio: z.string().trim().max(1000).optional().nullable(),
  avatarUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || v === '' || /^https?:\/\//i.test(v), 'Valid URL required'),
  isVerified: z.boolean().default(false),
  socialLinks: z
    .object({
      twitter: z.string().optional().nullable(),
      facebook: z.string().optional().nullable(),
      linkedin: z.string().optional().nullable(),
      instagram: z.string().optional().nullable(),
    })
    .optional(),
});

const updateAuthorSchema = createAuthorSchema.partial().extend({
  id: z.string().uuid('Author ID required'),
});

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('authors')
      .select(`
        id, user_id, display_name, slug, bio, avatar_url, social_links, is_verified, created_at,
        user:user_id ( id, full_name, email, avatar_url, role:role_id(id, name, slug) ),
        articles:articles(count)
      `)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      data: (data || []).map((a: Record<string, unknown>) => {
        const articlesArr = a.articles as Array<{ count?: number }> | undefined;
        return {
          ...a,
          articleCount: articlesArr?.[0]?.count ?? 0,
        };
      }),
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to fetch authors');
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const body = await request.json();
    const parsed = createAuthorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid author data' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();
    const now = new Date().toISOString();

    const { data: existing } = await supabase
      .from('authors')
      .select('id')
      .eq('user_id', input.userId)
      .maybeSingle();

    let savedAuthor: { id: string; display_name: string } | null = null;
    if (existing) {
      const { data, error } = await supabase
        .from('authors')
        .update({
          display_name: input.displayName,
          bio: input.bio || null,
          avatar_url: input.avatarUrl || null,
          is_verified: input.isVerified,
          social_links: input.socialLinks || {},
          deleted_at: null,
          updated_at: now,
        })
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error || !data) return NextResponse.json({ error: error?.message || 'Save failed' }, { status: 500 });
      savedAuthor = data as { id: string; display_name: string };
    } else {
      const id = crypto.randomUUID();
      const slug = `${generateSlug(input.displayName) || 'author'}-${id.slice(0, 6)}`;
      const { data, error } = await supabase
        .from('authors')
        .insert({
          id,
          user_id: input.userId,
          display_name: input.displayName,
          slug,
          bio: input.bio || null,
          avatar_url: input.avatarUrl || null,
          is_verified: input.isVerified,
          social_links: input.socialLinks || {},
          updated_at: now,
        })
        .select('*')
        .single();
      if (error || !data) return NextResponse.json({ error: error?.message || 'Save failed' }, { status: 500 });
      savedAuthor = data as { id: string; display_name: string };
    }

    if (!savedAuthor) {
      return NextResponse.json({ error: 'Author record unavailable' }, { status: 500 });
    }

    await createAuditLog({
      userId: admin.id,
      action: 'UPSERT_AUTHOR',
      entityType: 'author',
      entityId: savedAuthor.id,
      newValues: { displayName: savedAuthor.display_name, userId: input.userId },
    });

    return NextResponse.json({ success: true, data: savedAuthor });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to save author profile');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const body = await request.json();
    const parsed = updateAuthorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid author update' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();
    const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.displayName !== undefined) updatePayload.display_name = input.displayName;
    if (input.bio !== undefined) updatePayload.bio = input.bio || null;
    if (input.avatarUrl !== undefined) updatePayload.avatar_url = input.avatarUrl || null;
    if (input.isVerified !== undefined) updatePayload.is_verified = input.isVerified;
    if (input.socialLinks !== undefined) updatePayload.social_links = input.socialLinks || {};

    const { data, error } = await supabase
      .from('authors')
      .update(updatePayload)
      .eq('id', input.id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || 'Author not found' }, { status: 404 });
    }

    await createAuditLog({
      userId: admin.id,
      action: 'UPDATE_AUTHOR',
      entityType: 'author',
      entityId: input.id,
      newValues: updatePayload,
    });

    return NextResponse.json({ success: true, data });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to update author');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Author ID is required' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('authors')
      .update({ deleted_at: now, updated_at: now })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await createAuditLog({
      userId: admin.id,
      action: 'REMOVE_AUTHOR',
      entityType: 'author',
      entityId: id,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to remove author');
  }
}
