import { requireStaff } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { ProfileEditor } from '@/components/profile/ProfileEditor';

export const dynamic = 'force-dynamic';

export default async function AdminProfilePage() {
  const user = await requireStaff();
  const supabase = createAdminClient();

  const [{ data: author }, { data: userMeta }] = await Promise.all([
    supabase
      .from('authors')
      .select('slug, social_links')
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .maybeSingle(),
    supabase
      .from('users')
      .select('created_at')
      .eq('id', user.id)
      .maybeSingle(),
  ]);

  return (
    <ProfileEditor
      isAdminView
      initialUser={{
        ...user,
        authorSlug: author?.slug || null,
        socialLinks:
          author?.social_links && typeof author.social_links === 'object'
            ? (author.social_links as Record<string, unknown>)
            : null,
        createdAt: userMeta?.created_at || null,
      }}
    />
  );
}
