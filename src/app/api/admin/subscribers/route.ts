import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { createAuditLog } from '@/middleware/audit';

export const dynamic = 'force-dynamic';

const subscriberSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email required'),
  name: z.string().trim().max(100).optional().nullable(),
  status: z.enum(['active', 'unsubscribed', 'pending']).default('active'),
});

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('subscribers')
      .select('id, email, name, status, source, created_at')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(300);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data: data || [] });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to fetch subscribers');
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const body = await request.json();
    const parsed = subscriberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid input' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const now = new Date().toISOString();
    const { data: existing } = await supabase
      .from('subscribers')
      .select('id')
      .eq('email', parsed.data.email)
      .maybeSingle();

    let saved: { id: string; email: string; status: string } | null = null;
    if (existing) {
      const { data, error } = await supabase
        .from('subscribers')
        .update({
          name: parsed.data.name || null,
          status: parsed.data.status,
          deleted_at: null,
          updated_at: now,
        })
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error || !data) return NextResponse.json({ error: error?.message || 'Save failed' }, { status: 500 });
      saved = data as { id: string; email: string; status: string };
    } else {
      const { data, error } = await supabase
        .from('subscribers')
        .insert({
          id: crypto.randomUUID(),
          email: parsed.data.email,
          name: parsed.data.name || null,
          status: parsed.data.status,
          source: 'superadmin',
          updated_at: now,
        })
        .select('*')
        .single();
      if (error || !data) return NextResponse.json({ error: error?.message || 'Save failed' }, { status: 500 });
      saved = data as { id: string; email: string; status: string };
    }

    if (!saved) {
      return NextResponse.json({ error: 'Subscriber save failed' }, { status: 500 });
    }

    await createAuditLog({
      userId: admin.id,
      action: 'UPSERT_SUBSCRIBER',
      entityType: 'subscriber',
      entityId: saved.id,
      newValues: { email: saved.email, status: saved.status },
    });

    return NextResponse.json({ success: true, data: saved });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to save subscriber');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const body = await request.json();
    const id = body?.id as string | undefined;
    if (!id) {
      return NextResponse.json({ error: 'Subscriber ID is required' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const updateData: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined) updateData.name = body.name || null;
    if (body.status !== undefined) updateData.status = body.status;

    const { data, error } = await supabase
      .from('subscribers')
      .update(updateData)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || 'Subscriber not found' }, { status: 404 });
    }

    await createAuditLog({
      userId: admin.id,
      action: 'UPDATE_SUBSCRIBER',
      entityType: 'subscriber',
      entityId: id,
      newValues: updateData,
    });

    return NextResponse.json({ success: true, data });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to update subscriber');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Subscriber ID is required' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('subscribers')
      .update({ deleted_at: now, status: 'unsubscribed', updated_at: now })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await createAuditLog({
      userId: admin.id,
      action: 'DELETE_SUBSCRIBER',
      entityType: 'subscriber',
      entityId: id,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to delete subscriber');
  }
}
