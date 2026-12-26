// =============================================================================
// /api/admin/crm/leads/[id]/notes — Lead notes (call, email, WhatsApp logs) (Supabase)
// =============================================================================
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { z } from 'zod';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const noteSchema = z.object({
  authorId: z.string().min(1).default('admin'),
  type: z.enum(['GENERAL', 'CALL', 'EMAIL', 'WHATSAPP', 'MEETING']).default('GENERAL'),
  content: z.string().min(1),
});

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireStaff();
    const adminSupabase = createAdminClient();
    const { id } = await params;
    const { data: notes, error } = await adminSupabase
      .from('lead_notes')
      .select('*')
      .eq('lead_id', id)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const formatted = (notes || []).map((n: Record<string, unknown>) => ({
      id: n.id,
      leadId: n.lead_id,
      authorId: n.author_id,
      type: n.type,
      content: n.content,
      createdAt: n.created_at,
    }));

    return NextResponse.json({ success: true, data: formatted });
  } catch (error: unknown) {
    return handleApiAuthError(error, 'Failed to fetch notes');
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const staffUser = await requireStaff();
    const adminSupabase = createAdminClient();
    const { id } = await params;
    const body = await request.json();
    const data = noteSchema.parse(body);

    const now = new Date().toISOString();
    const newId = crypto.randomUUID();

    const isUuid = (v?: string) => v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    const validAuthorId = isUuid(data.authorId) ? data.authorId : staffUser.id;

    const { data: note, error: noteError } = await adminSupabase
      .from('lead_notes')
      .insert({
        id: newId,
        lead_id: id,
        author_id: validAuthorId,
        type: data.type,
        content: data.content,
        created_at: now,
        updated_at: now,
      })
      .select()
      .single();

    if (noteError) {
      console.error('Supabase create note error:', noteError);
      return NextResponse.json({ success: false, error: noteError.message }, { status: 500 });
    }

    // Update last_contacted_at on the lead
    await adminSupabase
      .from('leads')
      .update({
        last_contacted_at: now,
        updated_at: now,
      })
      .eq('id', id);

    return NextResponse.json({
      success: true,
      data: {
        id: note.id,
        leadId: note.lead_id,
        authorId: note.author_id,
        type: note.type,
        content: note.content,
        createdAt: note.created_at,
      }
    }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ success: false, error: error.errors }, { status: 400 });
    }
    return handleApiAuthError(error, 'Failed to create note');
  }
}
