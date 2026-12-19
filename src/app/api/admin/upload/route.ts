import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { validateUploadedFile } from '@/lib/security/upload-validation';

const BUCKET = 'article-images';

export async function POST(request: NextRequest) {
  try {
    const staffUser = await requireStaff();
    const supabase = createAdminClient();
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const altText = String(formData.get('alt_text') || '').slice(0, 300);
    const caption = String(formData.get('caption') || '').slice(0, 500);

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Read bytes and verify real file signature (magic bytes) + size cap
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const validation = validateUploadedFile(buffer, file.type, 'image');
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { mime: verifiedMime, ext: verifiedExt } = validation.file;

    // Generate unique safe path with verified canonical extension
    const timestamp = Date.now();
    const safeName = `${timestamp}-${crypto.randomUUID().slice(0, 12)}.${verifiedExt}`;
    const safeOriginalName = file.name.slice(0, 180).replace(/[^\w.\-\s()]/g, '_');
    const filePath = `articles/${new Date().getFullYear()}/${new Date().getMonth() + 1}/${safeName}`;

    let { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(filePath, buffer, {
        contentType: verifiedMime,
        cacheControl: '31536000', // 1 year
        upsert: false,
      });

    if (uploadError && uploadError.message.includes('Bucket not found')) {
      await supabase.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 52428800 });
      const retry = await supabase.storage
        .from(BUCKET)
        .upload(filePath, buffer, {
          contentType: verifiedMime,
          cacheControl: '31536000',
          upsert: false,
        });
      uploadError = retry.error;
    }

    if (uploadError) {
      console.error('[Upload] Storage error:', uploadError.message);
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    // Get public URL
    const { data: { publicUrl } } = supabase.storage
      .from(BUCKET)
      .getPublicUrl(filePath);

    // Save to media table
    const now = new Date().toISOString();
    const { data: mediaRecord, error: dbError } = await supabase
      .from('media')
      .insert({
        id: crypto.randomUUID(),
        filename: safeName,
        original_name: safeOriginalName,
        mime_type: verifiedMime,
        size: buffer.length,
        url: publicUrl,
        alt_text: altText || null,
        caption: caption || null,
        storage_path: filePath,
        bucket: BUCKET,
        uploaded_by_id: staffUser.id,
        type: 'IMAGE',
        updated_at: now,
      })
      .select()
      .maybeSingle();

    if (dbError || !mediaRecord) {
      console.error('[Upload] DB error:', dbError?.message);
      // Still return the URL even if media record fails
      return NextResponse.json({
        success: true,
        url: publicUrl,
        path: filePath,
        media_id: null,
        warning: 'Media record not saved to DB',
      });
    }

    return NextResponse.json({
      success: true,
      url: publicUrl,
      path: filePath,
      media_id: mediaRecord.id,
      media: mediaRecord,
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Upload failed');
  }
}

// GET — list recent uploads from media table
export async function GET(request: NextRequest) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
    const rawType = (searchParams.get('type') || 'IMAGE').toUpperCase();
    const allowedMediaTypes = ['IMAGE', 'VIDEO', 'DOCUMENT', 'AUDIO'];
    const mediaType = allowedMediaTypes.includes(rawType) ? rawType : 'IMAGE';

    const { data, error } = await supabase
      .from('media')
      .select('*')
      .eq('type', mediaType)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      return NextResponse.json({ data: [] });
    }

    return NextResponse.json({ data: data ?? [] });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to load uploads');
  }
}
