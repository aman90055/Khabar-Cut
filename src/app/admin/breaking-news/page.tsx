import * as React from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import {
  BreakingNewsClient,
  type BreakingAlertItem,
  type PublishedArticleOpt,
} from '@/components/admin/breaking-news-client';

export const dynamic = 'force-dynamic';

export default async function BreakingNewsAdminPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const [alertsRes, articlesRes] = await Promise.all([
    supabase
      .from('breaking_news')
      .select(
        'id, article_id, title, priority, is_active, expires_at, created_at, article:articles!article_id(id, title, slug)'
      )
      .order('is_active', { ascending: false })
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('articles')
      .select('id, title, slug')
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('published_at', { ascending: false })
      .limit(25),
  ]);

  const initialAlerts: BreakingAlertItem[] = (alertsRes.data ?? []).map((row) => {
    const artRel = Array.isArray(row.article) ? row.article[0] : row.article;
    return {
      id: String(row.id),
      article_id: row.article_id ? String(row.article_id) : null,
      title: String(row.title || ''),
      priority: Number(row.priority ?? 1),
      is_active: Boolean(row.is_active),
      expires_at: row.expires_at ? String(row.expires_at) : null,
      created_at: String(row.created_at),
      article: artRel
        ? {
            id: String((artRel as { id: string }).id),
            title: String((artRel as { title: string }).title),
            slug: String((artRel as { slug: string }).slug),
          }
        : null,
    };
  });

  const publishedArticles: PublishedArticleOpt[] = (articlesRes.data ?? []).map((a) => ({
    id: String(a.id),
    title: String(a.title),
    slug: String(a.slug),
  }));

  return (
    <BreakingNewsClient
      initialAlerts={initialAlerts}
      publishedArticles={publishedArticles}
    />
  );
}
