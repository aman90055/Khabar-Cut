import * as React from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import {
  MediaLibraryClient,
  type MediaAssetItem,
} from '@/components/admin/media-library-client';

export const dynamic = 'force-dynamic';

export default async function MediaLibraryPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: mediaItems, count } = await supabase
    .from('media')
    .select('*, uploaded_by:users!uploaded_by_id(full_name)', { count: 'exact' })
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(80);

  const initialItems: MediaAssetItem[] = (mediaItems || []).map((m) => {
    const up = Array.isArray(m.uploaded_by) ? m.uploaded_by[0] : m.uploaded_by;
    return {
      id: String(m.id),
      filename: String(m.filename || ''),
      originalName: String(m.original_name || m.filename || 'Asset'),
      mimeType: String(m.mime_type || 'application/octet-stream'),
      size: Number(m.size || 0),
      url: String(m.url || ''),
      thumbnailUrl: String(m.thumbnail_url || m.url || ''),
      altText: m.alt_text ? String(m.alt_text) : null,
      caption: m.caption ? String(m.caption) : null,
      type: String(m.type || 'IMAGE'),
      createdAt: String(m.created_at),
      uploadedBy: (up as { full_name?: string } | null)?.full_name || 'Newsroom',
    };
  });

  return <MediaLibraryClient initialItems={initialItems} totalCount={count || initialItems.length} />;
}
