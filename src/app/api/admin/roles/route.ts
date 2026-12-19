import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { createAuditLog } from '@/middleware/audit';
import { generateSlug } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Role name must be at least 2 characters').max(60),
  slug: z.string().trim().optional(),
  description: z.string().trim().max(300).optional().nullable(),
  level: z.coerce.number().int().min(1, 'Level must be between 1 and 99').max(99),
});

const updateRoleSchema = z.object({
  id: z.string().uuid('Invalid role ID'),
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  level: z.coerce.number().int().min(1).max(100).optional(),
});

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();
    const [rolesRes, usersRes] = await Promise.all([
      supabase
        .from('roles')
        .select('id, name, slug, description, level, is_system, created_at')
        .is('deleted_at', null)
        .order('level', { ascending: true }),
      supabase
        .from('users')
        .select('role_id')
        .is('deleted_at', null),
    ]);

    if (rolesRes.error) {
      return NextResponse.json({ error: rolesRes.error.message }, { status: 500 });
    }

    const counts = new Map<string, number>();
    for (const u of usersRes.data || []) {
      counts.set(u.role_id, (counts.get(u.role_id) || 0) + 1);
    }

    const data = (rolesRes.data || []).map((r: Record<string, unknown>) => ({
      ...r,
      memberCount: counts.get(String(r.id)) || 0,
    }));

    return NextResponse.json({ data });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to fetch roles');
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const body = await request.json();
    const parsed = createRoleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid role data' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const slug = (input.slug ? generateSlug(input.slug) : generateSlug(input.name)) || `role-${id.slice(0, 6)}`;

    const { data: existing } = await supabase
      .from('roles')
      .select('id')
      .eq('slug', slug)
      .is('deleted_at', null)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: 'Role slug already exists' }, { status: 409 });
    }

    const { data: role, error } = await supabase
      .from('roles')
      .insert({
        id,
        name: input.name,
        slug,
        description: input.description || null,
        level: input.level,
        is_system: false,
        updated_at: now,
      })
      .select('*')
      .single();

    if (error || !role) {
      return NextResponse.json({ error: error?.message || 'Failed to create role' }, { status: 500 });
    }

    await createAuditLog({
      userId: admin.id,
      action: 'CREATE_ROLE',
      entityType: 'role',
      entityId: role.id,
      newValues: { name: role.name, slug: role.slug, level: role.level },
    });

    return NextResponse.json({ success: true, data: role });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to create role');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const body = await request.json();
    const parsed = updateRoleSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid role update' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from('roles')
      .select('*')
      .eq('id', input.id)
      .is('deleted_at', null)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 });
    }

    if (existing.slug === 'super-admin' && input.level !== undefined && input.level !== 0) {
      return NextResponse.json({ error: 'Super Admin level (0) cannot be altered' }, { status: 400 });
    }

    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description || null;
    if (input.level !== undefined && existing.slug !== 'super-admin') updateData.level = input.level;

    const { data: role, error } = await supabase
      .from('roles')
      .update(updateData)
      .eq('id', input.id)
      .select('*')
      .single();

    if (error || !role) {
      return NextResponse.json({ error: error?.message || 'Failed to update role' }, { status: 500 });
    }

    await createAuditLog({
      userId: admin.id,
      action: 'UPDATE_ROLE',
      entityType: 'role',
      entityId: role.id,
      oldValues: { name: existing.name, level: existing.level },
      newValues: { name: role.name, level: role.level },
    });

    return NextResponse.json({ success: true, data: role });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to update role');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Role ID is required' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from('roles')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: 'Role not found' }, { status: 404 });
    }

    if (existing.is_system) {
      return NextResponse.json({ error: 'सिस्टम रोल को डिलीट नहीं किया जा सकता।' }, { status: 400 });
    }

    const { count: assignedCount } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .eq('role_id', id)
      .is('deleted_at', null);

    if (assignedCount && assignedCount > 0) {
      return NextResponse.json(
        { error: `यह पद अभी ${assignedCount} यूज़र को असाइन है — पहले उनका पद बदलें।` },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    await supabase
      .from('roles')
      .update({ deleted_at: now, updated_at: now })
      .eq('id', id);

    await createAuditLog({
      userId: admin.id,
      action: 'DELETE_ROLE',
      entityType: 'role',
      entityId: id,
      oldValues: { name: existing.name, slug: existing.slug },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to delete role');
  }
}
