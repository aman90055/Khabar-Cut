import * as React from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import {
  LiveBlogsClient,
  type LiveBlogAdminItem,
} from '@/components/admin/live-blogs-client';

export const dynamic = 'force-dynamic';

export default async function LiveBlogsAdminPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: rawBlogs } = await supabase
    .from('live_blogs')
    .select(
      `
      id, title, slug, description, status, started_at, created_at,
      author:authors!author_id (display_name),
      entries:live_blog_entries(count)
    `
    )
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const initialBlogs: LiveBlogAdminItem[] = (rawBlogs || []).map((b) => {
    const authorObj = Array.isArray(b.author) ? b.author[0] : b.author;
    const entriesArr = Array.isArray(b.entries) ? b.entries : [];
    return {
      id: String(b.id),
      title: String(b.title || 'Live Blog'),
      slug: String(b.slug || ''),
      description: b.description ? String(b.description) : null,
      status: String(b.status || 'ACTIVE'),
      createdAt: String(b.created_at || b.started_at || new Date().toISOString()),
      authorName: (authorObj as { display_name?: string | null } | null)?.display_name || 'Desk',
      entriesCount: Number((entriesArr[0] as { count?: number } | undefined)?.count || 0),
    };
  });

  return <LiveBlogsClient initialBlogs={initialBlogs} />;
}
