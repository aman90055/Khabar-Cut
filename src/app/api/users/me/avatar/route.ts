import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAuth, handleApiAuthError } from '@/middleware/rbac';
import { validateUploadedFile } from '@/lib/security/upload-validation';

const BUCKET = 'avatars';

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'कृपया फ़ोटो चुनें' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateUploadedFile(buffer, file.type, 'avatar');
    if (!validation.ok) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    const { mime: verifiedMime, ext: verifiedExt } = validation.file;
    const supabase = createAdminClient();
    const path = `${user.id}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${verifiedExt}`;

    let { error: uploadErr } = await supabase.storage.from(BUCKET).upload(path, buffer, {
      contentType: verifiedMime,
      cacheControl: '31536000',
      upsert: false,
    });

    if (uploadErr && uploadErr.message.toLowerCase().includes('bucket not found')) {
      await supabase.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 10485760 });
      const retry = await supabase.storage.from(BUCKET).upload(path, buffer, {
        contentType: verifiedMime,
        cacheControl: '31536000',
        upsert: false,
      });
      uploadErr = retry.error;
    }

    if (uploadErr) {
      throw new Error(uploadErr.message);
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(BUCKET).getPublicUrl(path);

    const now = new Date().toISOString();
    await supabase
      .from('users')
      .update({ avatar_url: publicUrl, updated_at: now })
      .eq('id', user.id);

    await supabase
      .from('authors')
      .update({ avatar_url: publicUrl, updated_at: now })
      .eq('user_id', user.id)
      .is('deleted_at', null);

    return NextResponse.json({ success: true, avatarUrl: publicUrl });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to upload avatar');
  }
}
