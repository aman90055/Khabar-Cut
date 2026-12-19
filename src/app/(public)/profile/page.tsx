import { redirect } from 'next/navigation';
import { requireAuth } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { ProfileEditor } from '@/components/profile/ProfileEditor';

export const dynamic = 'force-dynamic';

export default async function PublicProfilePage() {
  let user;
  try {
    user = await requireAuth();
  } catch {
    redirect('/login?redirectTo=/profile');
  }

  const supabase = createAdminClient();
  const [{ data: author }, { data: userMeta }] = await Promise.all([
    supabase
      .from('authors')
      .select('slug')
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
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
      <ProfileEditor
        initialUser={{
          ...user,
          authorSlug: author?.slug || null,
          createdAt: userMeta?.created_at || null,
        }}
      />
    </div>
  );
}
