import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { PRIMARY_STREAM_KEY } from '@/lib/live-stream';
import { getLiveHubState } from '@/lib/db/live-hub';

export const dynamic = 'force-dynamic';

const createPollSchema = z.object({
  question: z.string().trim().min(4).max(220),
  options: z.array(z.string().trim().min(1).max(80)).min(2).max(4),
});

const patchSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('close_poll'), pollId: z.string().uuid() }),
  z.object({
    action: z.literal('pin_chat'),
    messageId: z.string().uuid(),
    pinned: z.boolean(),
  }),
  z.object({ action: z.literal('delete_chat'), messageId: z.string().uuid() }),
]);

export async function GET() {
  try {
    await requireSuperAdmin();
    const state = await getLiveHubState(PRIMARY_STREAM_KEY, null);
    return NextResponse.json({ data: state });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to load live controls');
  }
}

export async function POST(request: Request) {
  try {
    await requireSuperAdmin();
    const body = await request.json().catch(() => ({}));
    const parsed = createPollSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'कृपया प्रश्न (4+ अक्षर) और 2 से 4 विकल्प भरें।' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    // Close any previous active poll on this stream so only one is live at a time
    await supabase
      .from('live_polls')
      .update({ is_active: false, ends_at: new Date().toISOString() })
      .eq('stream_key', PRIMARY_STREAM_KEY)
      .eq('is_active', true);

    const options = parsed.data.options.map((label, idx) => ({
      id: `opt-${idx + 1}-${crypto.randomBytes(2).toString('hex')}`,
      label,
    }));

    const { error } = await supabase.from('live_polls').insert([
      {
        stream_key: PRIMARY_STREAM_KEY,
        question: parsed.data.question,
        options,
        is_active: true,
      },
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const state = await getLiveHubState(PRIMARY_STREAM_KEY, null);
    return NextResponse.json({ data: state }, { status: 201 });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to create poll');
  }
}

export async function PATCH(request: Request) {
  try {
    await requireSuperAdmin();
    const body = await request.json().catch(() => ({}));
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid control action' }, { status: 400 });
    }

    const supabase = createAdminClient();
    if (parsed.data.action === 'close_poll') {
      await supabase
        .from('live_polls')
        .update({ is_active: false, ends_at: new Date().toISOString() })
        .eq('id', parsed.data.pollId);
    } else if (parsed.data.action === 'pin_chat') {
      if (parsed.data.pinned) {
        // Keep a single pinned message for clarity
        await supabase
          .from('live_chat_messages')
          .update({ is_pinned: false })
          .eq('stream_key', PRIMARY_STREAM_KEY)
          .eq('is_pinned', true);
      }
      await supabase
        .from('live_chat_messages')
        .update({ is_pinned: parsed.data.pinned })
        .eq('id', parsed.data.messageId);
    } else if (parsed.data.action === 'delete_chat') {
      await supabase
        .from('live_chat_messages')
        .update({ is_deleted: true, is_pinned: false })
        .eq('id', parsed.data.messageId);
    }

    const state = await getLiveHubState(PRIMARY_STREAM_KEY, null);
    return NextResponse.json({ data: state });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to update live control');
  }
}

export async function DELETE() {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();
    await supabase
      .from('live_reaction_counts')
      .delete()
      .eq('stream_key', PRIMARY_STREAM_KEY);

    const state = await getLiveHubState(PRIMARY_STREAM_KEY, null);
    return NextResponse.json({ data: state });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to reset live reactions');
  }
}
