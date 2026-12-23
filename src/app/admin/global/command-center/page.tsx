import * as React from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin } from '@/middleware/rbac';
import {
  CommandCenterClient,
  type CommandAlert,
  type CommandArticle,
  type CommandMember,
} from '@/components/admin/command-center-client';

export const dynamic = 'force-dynamic';

export default async function CommandCenterPage() {
  await requireSuperAdmin();
  const supabase = createAdminClient();

  const [alertsRes, usersRes, articlesRes] = await Promise.all([
    supabase
      .from('breaking_news')
      .select('id, title, priority, is_active, created_at')
      .order('is_active', { ascending: false })
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(12),
    supabase
      .from('users')
      .select('id, full_name, role:role_id(name, level)')
      .eq('is_active', true)
      .is('deleted_at', null)
      .order('full_name', { ascending: true })
      .limit(30),
    supabase
      .from('articles')
      .select('id, title, slug, published_at, category:categories!category_id(slug)')
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('published_at', { ascending: false })
      .limit(10),
  ]);

  const initialAlerts: CommandAlert[] = (alertsRes.data || []).map((a) => ({
    id: String(a.id),
    title: String(a.title || ''),
    priority: Number(a.priority || 1),
    is_active: Boolean(a.is_active),
    created_at: String(a.created_at),
  }));

  const teamMembers: CommandMember[] = (usersRes.data || [])
    .filter((u) => {
      const r = Array.isArray(u.role) ? u.role[0] : u.role;
      return r && typeof (r as { level?: number }).level === 'number' && (r as { level: number }).level <= 49;
    })
    .map((u) => {
      const r = Array.isArray(u.role) ? u.role[0] : u.role;
      return {
        id: String(u.id),
        fullName: String(u.full_name || 'Staff'),
        roleName: String((r as { name?: string } | null)?.name || 'Team'),
      };
    });

  const recentPublished: CommandArticle[] = (articlesRes.data || []).map((a) => {
    const c = Array.isArray(a.category) ? a.category[0] : a.category;
    return {
      id: String(a.id),
      title: String(a.title || ''),
      slug: String(a.slug || ''),
      categorySlug: String((c as { slug?: string } | null)?.slug || 'national'),
      publishedAt: a.published_at ? String(a.published_at) : null,
    };
  });

  return (
    <CommandCenterClient
      initialAlerts={initialAlerts}
      teamMembers={teamMembers}
      recentPublished={recentPublished}
    />
  );
}
