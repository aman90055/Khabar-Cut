import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import {
  extractYouTubeVideoId,
  normalizeLiveStreamConfig,
} from '@/lib/live-stream';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('settings')
      .select('value')
      .eq('group', 'live_stream')
      .eq('key', 'primary')
      .maybeSingle();

    return NextResponse.json({
      data: normalizeLiveStreamConfig(data?.value),
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to load live stream settings');
  }
}

export async function PUT(request: Request) {
  try {
    await requireSuperAdmin();
    const body = (await request.json()) as {
      enabled?: boolean;
      title?: string;
      youtubeUrl?: string;
      description?: string;
    };

    const youtubeUrl = String(body.youtubeUrl || '').trim();
    const title = String(body.title || '').trim().slice(0, 180);
    const description = String(body.description || '').trim().slice(0, 400);
    const enabled = Boolean(body.enabled);

    const videoId = youtubeUrl ? extractYouTubeVideoId(youtubeUrl) : null;
    if (youtubeUrl && !videoId) {
      return NextResponse.json(
        { error: 'कृपया सही YouTube Live या Video लिंक डालें (youtube.com/live/..., watch?v=..., या youtu.be/...)' },
        { status: 400 }
      );
    }
    if (enabled && !videoId) {
      return NextResponse.json(
        { error: 'Live चालू करने से पहले YouTube Live लिंक जोड़ें।' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const value = {
      enabled,
      title: title || 'Khabar Cut लाइव न्यूज़ बुलेटिन',
      youtubeUrl,
      videoId,
      description,
      updatedAt: now,
    };

    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from('settings')
      .select('id')
      .eq('group', 'live_stream')
      .eq('key', 'primary')
      .maybeSingle();

    if (existing?.id) {
      const { error } = await supabase
        .from('settings')
        .update({ value, updated_at: now })
        .eq('id', existing.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    } else {
      const { error } = await supabase.from('settings').insert([
        {
          id: crypto.randomUUID(),
          group: 'live_stream',
          key: 'primary',
          value,
          updated_at: now,
        },
      ]);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    }

    revalidatePath('/live');
    revalidatePath('/admin/global/tv-streams');

    return NextResponse.json({ data: value });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to save live stream settings');
  }
}
