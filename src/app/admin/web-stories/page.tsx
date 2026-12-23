import * as React from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import {
  WebStoriesClient,
  type WebStoryAdminItem,
} from '@/components/admin/web-stories-client';

export const dynamic = 'force-dynamic';

export default async function WebStoriesAdminPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: stories } = await supabase
    .from('web_stories')
    .select('id, title, slug, cover_image, slides, status, created_at')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const initialStories: WebStoryAdminItem[] = (stories || []).map((s) => ({
    id: String(s.id),
    title: String(s.title || 'Untitled Story'),
    slug: String(s.slug || ''),
    coverImageUrl: String(s.cover_image || ''),
    status: String(s.status || 'DRAFT'),
    slideCount: Array.isArray(s.slides) ? s.slides.length : 0,
    createdAt: String(s.created_at || ''),
  }));

  return <WebStoriesClient initialStories={initialStories} />;
}
