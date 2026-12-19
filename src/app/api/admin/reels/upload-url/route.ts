import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { MEDIA } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

const requestSchema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.string().min(1).max(120),
  size: z.number().int().positive(),
  kind: z.enum(['video', 'thumbnail', 'image', 'document']).default('video'),
});

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

export async function POST(request: NextRequest) {
  try {
    await requireStaff();
    const body = await request.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid upload request', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { filename, contentType, size, kind } = parsed.data;
    const normalizedMime = contentType.split(';')[0].trim().toLowerCase();

    if (kind === 'video') {
      if (!(MEDIA.ALLOWED_VIDEO_TYPES as readonly string[]).includes(normalizedMime)) {
        return NextResponse.json(
          { error: 'केवल MP4, WebM, MOV, M4V और OGG वीडियो फ़ाइलें समर्थित हैं।' },
          { status: 400 }
        );
      }
      if (size > MEDIA.MAX_VIDEO_SIZE) {
        return NextResponse.json(
          { error: 'वीडियो साइज 50MB से अधिक नहीं हो सकता।' },
          { status: 400 }
        );
      }
    } else if (kind === 'document') {
      if (!(MEDIA.ALLOWED_DOCUMENT_TYPES as readonly string[]).includes(normalizedMime)) {
        return NextResponse.json(
          { error: 'केवल PDF या Word दस्तावेज़ समर्थित हैं।' },
          { status: 400 }
        );
      }
      if (size > 20 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'दस्तावेज़ अधिकतम 20MB तक हो सकता है।' },
          { status: 400 }
        );
      }
    } else {
      if (!ALLOWED_IMAGE_TYPES.includes(normalizedMime)) {
        return NextResponse.json(
          { error: 'इमेज केवल JPG, PNG, WebP, GIF या AVIF होनी चाहिए।' },
          { status: 400 }
        );
      }
      if (size > MEDIA.MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: 'इमेज साइज 10MB से अधिक नहीं हो सकता।' },
          { status: 400 }
        );
      }
    }

    const supabase = createAdminClient();
    const bucket = MEDIA.STORAGE_BUCKET;
    const now = new Date();
    const safeName = filename
      .replace(/[^a-zA-Z0-9.-]/g, '-')
      .replace(/-+/g, '-')
      .toLowerCase();
    const folder =
      kind === 'video'
        ? 'reels/videos'
        : kind === 'thumbnail'
          ? 'reels/thumbnails'
          : kind === 'document'
            ? 'documents'
            : 'images';
    const path = `${folder}/${now.getFullYear()}/${now.getMonth() + 1}/${Date.now()}-${safeName}`;

    let { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);

    if (error && error.message.toLowerCase().includes('bucket not found')) {
      await supabase.storage.createBucket(bucket, {
        public: true,
        fileSizeLimit: MEDIA.MAX_VIDEO_SIZE,
      });
      const retry = await supabase.storage.from(bucket).createSignedUploadUrl(path);
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || 'Failed to generate signed upload URL' },
        { status: 500 }
      );
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(bucket).getPublicUrl(path);

    return NextResponse.json({
      success: true,
      bucket,
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
      publicUrl,
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to create upload URL');
  }
}
