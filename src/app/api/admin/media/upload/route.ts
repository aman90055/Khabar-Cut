import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { validateUploadedFile } from '@/lib/security/upload-validation';
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    const staffUser = await requireStaff();
    const adminSupabase = createAdminClient();
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const validation = validateUploadedFile(buffer, file.type, 'media');
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const { mime: verifiedMime, ext: verifiedExt, mediaType } = validation.file;

    // Generate safe random storage path with verified canonical extension
    const uniquePath = `${Date.now()}_${crypto.randomUUID().slice(0, 12)}.${verifiedExt}`;

    // Upload to Supabase Storage bucket 'media'
    let { error: uploadError } = await adminSupabase.storage
      .from('media')
      .upload(uniquePath, buffer, {
        contentType: verifiedMime,
        duplex: 'half',
        upsert: false,
      });

    if (uploadError && uploadError.message.includes('Bucket not found')) {
      await adminSupabase.storage.createBucket('media', { public: true, fileSizeLimit: 52428800 });
      const retry = await adminSupabase.storage
        .from('media')
        .upload(uniquePath, buffer, {
          contentType: verifiedMime,
          duplex: 'half',
          upsert: false,
        });
      uploadError = retry.error;
    }

    if (uploadError) {
      console.error('Supabase storage upload error:', uploadError);
      return NextResponse.json({ error: 'Failed to upload to storage: ' + uploadError.message }, { status: 500 });
    }

    // Get public URL
    const { data: { publicUrl } } = adminSupabase.storage
      .from('media')
      .getPublicUrl(uniquePath);

    const now = new Date().toISOString();
    const newId = crypto.randomUUID();
    const safeOriginalName = file.name.slice(0, 180).replace(/[^\w.\-\s()]/g, '_');

    // Save to Supabase DB media table
    const { data: media, error: dbError } = await adminSupabase
      .from('media')
      .insert({
        id: newId,
        filename: uniquePath,
        original_name: safeOriginalName,
        mime_type: verifiedMime,
        size: buffer.length,
        url: publicUrl,
        storage_path: uniquePath,
        bucket: 'media',
        uploaded_by_id: staffUser.id,
        type: mediaType,
        updated_at: now,
      })
      .select()
      .single();

    if (dbError) {
      console.error('Failed to create media record in DB:', dbError);
      return NextResponse.json({ error: 'Failed to save media metadata: ' + dbError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: media });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Internal server error');
  }
}
