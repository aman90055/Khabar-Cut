import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { MEDIA } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

const completeSchema = z.object({
  path: z.string().min(1).max(300),
  publicUrl: z.string().url(),
  filename: z.string().min(1).max(200),
  contentType: z.string().min(1).max(100),
  size: z.number().int().positive(),
  kind: z.enum(['video', 'thumbnail', 'image', 'document']).default('video'),
});

export async function POST(request: NextRequest) {
  try {
    const staffUser = await requireStaff();
    const body = await request.json();
    const parsed = completeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid upload metadata', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { path, publicUrl, filename, contentType, size, kind } = parsed.data;
    const supabase = createAdminClient();
    const now = new Date().toISOString();

    const { data: mediaRecord, error } = await supabase
      .from('media')
      .insert({
        id: crypto.randomUUID(),
        filename: filename.slice(0, 180),
        original_name: filename,
        mime_type: contentType,
        size,
        url: publicUrl,
        storage_path: path,
        bucket: MEDIA.STORAGE_BUCKET,
        uploaded_by_id: staffUser.id,
        type: kind === 'video' ? 'VIDEO' : kind === 'document' ? 'DOCUMENT' : 'IMAGE',
        updated_at: now,
      })
      .select('id, url, type')
      .maybeSingle();

    if (error) {
      console.error('[reels/complete] DB record error:', error.message);
      return NextResponse.json({
        success: true,
        url: publicUrl,
        media_id: null,
        warning: 'Uploaded to storage, DB catalog skipped',
      });
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      media_id: mediaRecord?.id || null,
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to finalize reel upload');
  }
}
