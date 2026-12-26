import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/middleware/rbac';
import {
  getReelAdsConfig,
  saveReelAdsConfig,
  type ReelAdItem,
} from '@/lib/db/reel-ads';

const settingsSchema = z.object({
  enabled: z.boolean(),
  frequency: z.number().int().min(2).max(10),
  mode: z.enum(['direct', 'network', 'both']),
  adsenseSlot: z.string().max(64).optional().default(''),
});

const createAdSchema = z.object({
  title: z.string().min(2, 'Title zaroori hai').max(120),
  sponsor: z.string().min(1, 'Sponsor name zaroori hai').max(60),
  description: z.string().max(200).optional().default(''),
  mediaUrl: z.string().url('Sahi Image/Video URL daalein').or(z.literal('')).optional().default(''),
  mediaType: z.enum(['image', 'video']).optional().default('image'),
  ctaLabel: z.string().min(1).max(32).optional().default('और जानें'),
  targetUrl: z.string().url('Sahi Target URL daalein'),
  isActive: z.boolean().optional().default(true),
});

const patchAdSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean(),
});

export async function GET() {
  try {
    await requireStaff();
    const config = await getReelAdsConfig();
    return NextResponse.json({ success: true, data: config });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unauthorized' },
      { status: 401 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireStaff();
    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid settings', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const current = await getReelAdsConfig();
    const updated = await saveReelAdsConfig({
      ...current,
      enabled: parsed.data.enabled,
      frequency: parsed.data.frequency,
      mode: parsed.data.mode,
      adsenseSlot: parsed.data.adsenseSlot.trim(),
    });

    revalidatePath('/reels');
    revalidatePath('/admin/advertisements');
    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save reel ads settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireStaff();
    const body = await request.json();
    const parsed = createAdSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid reel ad data' },
        { status: 400 }
      );
    }

    const current = await getReelAdsConfig();
    const newAd: ReelAdItem = {
      id: randomUUID(),
      title: parsed.data.title.trim(),
      sponsor: parsed.data.sponsor.trim(),
      description: parsed.data.description.trim(),
      mediaUrl: parsed.data.mediaUrl.trim(),
      mediaType: parsed.data.mediaType,
      ctaLabel: parsed.data.ctaLabel.trim(),
      targetUrl: parsed.data.targetUrl.trim(),
      isActive: parsed.data.isActive,
      impressions: 0,
      clicks: 0,
      createdAt: new Date().toISOString(),
    };

    const updated = await saveReelAdsConfig({
      ...current,
      ads: [newAd, ...current.ads],
    });

    revalidatePath('/reels');
    revalidatePath('/admin/advertisements');
    return NextResponse.json({ success: true, data: updated, created: newAd });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create reel ad' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireStaff();
    const body = await request.json();
    const parsed = patchAdSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const current = await getReelAdsConfig();
    const updated = await saveReelAdsConfig({
      ...current,
      ads: current.ads.map((a) =>
        a.id === parsed.data.id ? { ...a, isActive: parsed.data.isActive } : a
      ),
    });

    revalidatePath('/reels');
    revalidatePath('/admin/advertisements');
    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update reel ad' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireStaff();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id')?.trim() || '';
    if (!id) {
      return NextResponse.json({ error: 'Missing ad id' }, { status: 400 });
    }

    const current = await getReelAdsConfig();
    const updated = await saveReelAdsConfig({
      ...current,
      ads: current.ads.filter((a) => a.id !== id),
    });

    revalidatePath('/reels');
    revalidatePath('/admin/advertisements');
    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete reel ad' },
      { status: 500 }
    );
  }
}
