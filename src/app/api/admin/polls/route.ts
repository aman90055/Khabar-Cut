import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export async function PATCH(request: Request) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const body = (await request.json()) as { key?: string; isActive?: boolean };
    if (!body.key || typeof body.isActive !== 'boolean') {
      return NextResponse.json({ error: 'key and isActive are required' }, { status: 400 });
    }

    const { data: existing } = await supabase
      .from('settings')
      .select('value')
      .eq('group', 'polls')
      .eq('key', body.key)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: 'Poll not found' }, { status: 404 });
    }

    const parsed =
      typeof existing.value === 'string'
        ? (JSON.parse(existing.value) as Record<string, unknown>)
        : { ...(existing.value as Record<string, unknown>) };
    parsed.isActive = body.isActive;

    const { error } = await supabase
      .from('settings')
      .update({ value: parsed, updated_at: new Date().toISOString() })
      .eq('group', 'polls')
      .eq('key', body.key);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidatePath('/admin/polls');
    return NextResponse.json({ success: true, isActive: body.isActive });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to update poll');
  }
}

export async function DELETE(request: Request) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const key = searchParams.get('key');
    if (!key) {
      return NextResponse.json({ error: 'Poll key is required' }, { status: 400 });
    }
    const { error } = await supabase
      .from('settings')
      .delete()
      .eq('group', 'polls')
      .eq('key', key);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    revalidatePath('/admin/polls');
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to delete poll');
  }
}
