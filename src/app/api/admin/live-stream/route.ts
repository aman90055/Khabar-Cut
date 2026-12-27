import crypto from 'crypto';
import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import {
  PRIMARY_STREAM_KEY,
  detectDirectStreamType,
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
      .eq('key', PRIMARY_STREAM_KEY)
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
      directStreamUrl?: string;
      description?: string;
      categoryLabel?: string;
      hostName?: string;
      pinnedAnnouncement?: string;
      scheduledAt?: string | null;
      chatEnabled?: boolean;
      reactionsEnabled?: boolean;
    };

    const youtubeUrl = String(body.youtubeUrl || '').trim();
    const directStreamUrl = String(body.directStreamUrl || '').trim();
    const title = String(body.title || '').trim().slice(0, 180);
    const description = String(body.description || '').trim().slice(0, 500);
    const categoryLabel = String(body.categoryLabel || 'लाइव न्यूज़').trim().slice(0, 50);
    const hostName = String(body.hostName || 'Khabar Cut न्यूज़ डेस्क').trim().slice(0, 80);
    const pinnedAnnouncement = String(body.pinnedAnnouncement || '').trim().slice(0, 260);
    const chatEnabled = body.chatEnabled === undefined ? true : Boolean(body.chatEnabled);
    const reactionsEnabled =
      body.reactionsEnabled === undefined ? true : Boolean(body.reactionsEnabled);
    const enabled = Boolean(body.enabled);

    const scheduledRaw = typeof body.scheduledAt === 'string' ? body.scheduledAt.trim() : '';
    let scheduledAt: string | null = null;
    if (scheduledRaw) {
      const parsedTs = Date.parse(scheduledRaw);
      if (!Number.isFinite(parsedTs)) {
        return NextResponse.json(
          { error: 'कृपया सही शेड्यूल समय चुनें।' },
          { status: 400 }
        );
      }
      scheduledAt = new Date(parsedTs).toISOString();
    }

    const videoId = youtubeUrl ? extractYouTubeVideoId(youtubeUrl) : null;
    if (youtubeUrl && !videoId) {
      return NextResponse.json(
        {
          error:
            'कृपया सही YouTube Live या Video लिंक डालें (youtube.com/live/..., watch?v=..., या youtu.be/...)',
        },
        { status: 400 }
      );
    }

    const directType = directStreamUrl ? detectDirectStreamType(directStreamUrl) : null;
    if (directStreamUrl && !directType) {
      return NextResponse.json(
        {
          error: 'डायरेक्ट स्ट्रीम URL https:// के साथ .mp4, .webm, .mov या .m3u8 होना चाहिए।',
        },
        { status: 400 }
      );
    }

    if (enabled && !videoId && !directType) {
      return NextResponse.json(
        { error: 'Live चालू करने से पहले YouTube Live या MP4/HLS स्ट्रीम लिंक जोड़ें।' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const value = {
      enabled,
      title: title || 'Khabar Cut लाइव न्यूज़ बुलेटिन',
      youtubeUrl,
      directStreamUrl,
      sourceType: videoId ? 'youtube' : directType || 'none',
      videoId,
      description,
      categoryLabel: categoryLabel || 'लाइव न्यूज़',
      hostName: hostName || 'Khabar Cut न्यूज़ डेस्क',
      pinnedAnnouncement,
      scheduledAt,
      chatEnabled,
      reactionsEnabled,
      updatedAt: now,
    };

    const supabase = createAdminClient();
    const { data: existing } = await supabase
      .from('settings')
      .select('id')
      .eq('group', 'live_stream')
      .eq('key', PRIMARY_STREAM_KEY)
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
          key: PRIMARY_STREAM_KEY,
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
