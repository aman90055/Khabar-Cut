import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requireAuth } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { ProfileEditor } from '@/components/profile/ProfileEditor';
import { ReaderHubPanel } from '@/components/profile/reader-hub-panel';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'मेरी प्रोफ़ाइल',
  robots: { index: false, follow: false },
};

export default async function PublicProfilePage() {
  let user;
  try {
    user = await requireAuth();
  } catch {
    redirect('/login?redirectTo=/profile');
  }

  const isStaff = user.role?.slug !== 'reader' && user.role?.slug !== 'guest';
  const supabase = createAdminClient();
  const [{ data: author }, { data: userMeta }, { data: handleRow }, { data: statesData }] =
    await Promise.all([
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
      supabase
        .from('settings')
        .select('value')
        .eq('group', 'user_handles')
        .eq('key', user.id)
        .maybeSingle(),
      isStaff
        ? supabase.from('states').select('slug, name').order('name', { ascending: true })
        : Promise.resolve({ data: [] as Array<{ slug: string; name: string }> }),
    ]);

  const handleVal = handleRow?.value as { customUserId?: string } | null;
  const customUserId =
    typeof handleVal?.customUserId === 'string' ? handleVal.customUserId : null;
  const states = (Array.isArray(statesData) ? statesData : []) as Array<{
    slug: string;
    name: string;
  }>;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8">
      <ProfileEditor
        initialUser={{
          ...user,
          customUserId,
          authorSlug: author?.slug || null,
          socialLinks:
            author?.social_links && typeof author.social_links === 'object'
              ? (author.social_links as Record<string, unknown>)
              : null,
          createdAt: userMeta?.created_at || null,
        }}
      />
      {isStaff && <ReaderHubPanel states={states} />}
    </div>
  );
}
