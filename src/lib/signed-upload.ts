import { createClient } from '@/lib/supabase/client';

export type DirectUploadKind = 'video' | 'thumbnail' | 'image' | 'document';

export interface DirectUploadResult {
  url: string;
  path: string;
  mediaId: string | null;
}

function inferMimeType(file: File, kind: DirectUploadKind): string {
  if (file.type && file.type.trim().length > 0) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const map: Record<string, string> = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    m4v: 'video/x-m4v',
    ogv: 'video/ogg',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
    pdf: 'application/pdf',
  };
  if (map[ext]) return map[ext];
  return kind === 'video' ? 'video/mp4' : kind === 'document' ? 'application/pdf' : 'image/jpeg';
}

/**
 * Direct browser-to-Supabase upload using signed upload URLs.
 * Bypasses Vercel serverless 4.5MB request payload limits cleanly.
 */
export async function uploadFileDirect(
  file: File,
  kind: DirectUploadKind = 'image'
): Promise<DirectUploadResult> {
  const contentType = inferMimeType(file, kind);

  const urlRes = await fetch('/api/admin/reels/upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: file.name,
      contentType,
      size: file.size,
      kind,
    }),
  });

  const urlJson = await urlRes.json().catch(() => ({}));
  if (!urlRes.ok || !urlJson.token || !urlJson.path) {
    throw new Error(urlJson.error || 'अपलोड URL बनाने में त्रुटि आई');
  }

  const supabase = createClient();
  const { error: uploadErr } = await supabase.storage
    .from(urlJson.bucket || 'media')
    .uploadToSignedUrl(urlJson.path, urlJson.token, file, {
      contentType,
      cacheControl: '31536000',
    });

  if (uploadErr) {
    throw new Error(uploadErr.message || 'Storage upload failed');
  }

  const completeRes = await fetch('/api/admin/reels/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      path: urlJson.path,
      publicUrl: urlJson.publicUrl,
      filename: file.name,
      contentType,
      size: file.size,
      kind,
    }),
  });

  const completeJson = await completeRes.json().catch(() => ({}));
  if (!completeRes.ok && !completeJson.url) {
    throw new Error(completeJson.error || 'मीडिया डेटा सेव करने में त्रुटि आई');
  }

  return {
    url: urlJson.publicUrl,
    path: urlJson.path,
    mediaId: completeJson.media_id || null,
  };
}
