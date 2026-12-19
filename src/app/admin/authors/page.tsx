import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Shield, Users } from 'lucide-react';
import { ForbiddenError } from '@/lib/errors';
import { requireSuperAdmin } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { AuthorCard } from './AuthorCard';

export const dynamic = 'force-dynamic';

export default async function AdminAuthorsPage() {
  try {
    await requireSuperAdmin();
  } catch (err) {
    if (err instanceof ForbiddenError) {
      redirect('/admin');
    }
    redirect('/login?redirectTo=/admin/authors');
  }

  const supabase = createAdminClient();
  const { data: rawAuthors } = await supabase
    .from('authors')
    .select(`
      id, display_name, slug, bio, avatar_url, is_verified, social_links,
      user:user_id (
        full_name, email, avatar_url,
        role:role_id ( name )
      ),
      articles:articles(count),
      webStories:web_stories(count),
      videos:videos(count),
      liveBlogs:live_blogs(count)
    `)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const authors = (rawAuthors || []).map((a: Record<string, unknown>) => {
    const userObj = (Array.isArray(a.user) ? a.user[0] : a.user) as Record<string, unknown> | undefined;
    const roleObj = (Array.isArray(userObj?.role) ? userObj.role[0] : userObj?.role) as Record<string, unknown> | undefined;
    const articleArr = a.articles as Array<{ count?: number }> | undefined;
    const storyArr = a.webStories as Array<{ count?: number }> | undefined;
    const videoArr = a.videos as Array<{ count?: number }> | undefined;
    const blogArr = a.liveBlogs as Array<{ count?: number }> | undefined;
    return {
      id: String(a.id),
      displayName: String(a.display_name || ''),
      slug: String(a.slug || ''),
      bio: (a.bio as string | null) || null,
      avatarUrl: (a.avatar_url as string | null) || null,
      isVerified: Boolean(a.is_verified),
      socialLinks: a.social_links || {},
      user: {
        fullName: String(userObj?.full_name || a.display_name || ''),
        email: String(userObj?.email || ''),
        avatarUrl: (userObj?.avatar_url as string | null) || null,
        role: {
          name: String(roleObj?.name || 'Reporter'),
        },
        _count: {
          articles: articleArr?.[0]?.count ?? 0,
        },
      },
      _count: {
        webStories: storyArr?.[0]?.count ?? 0,
        videos: videoArr?.[0]?.count ?? 0,
        liveBlogs: blogArr?.[0]?.count ?? 0,
      },
    };
  });

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
            <Users className="w-6 h-6 text-[#D90429]" />
            Authors & Reporters (SuperAdmin Only)
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {authors.length} verified / editorial author profiles
          </p>
        </div>

        <Link
          href="/admin/users"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold shadow-sm transition-colors"
        >
          <Shield className="w-4 h-4" />
          Open Full SuperAdmin Team & Add/Remove Panel
        </Link>
      </div>

      {authors.length === 0 ? (
        <div className="text-center py-16 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800">
          <Users className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500 font-medium">No author profiles found yet.</p>
          <Link
            href="/admin/users"
            className="mt-3 inline-block text-xs font-bold text-[#D90429] hover:underline"
          >
            Add Team Members & Authors in SuperAdmin Panel →
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {authors.map((author) => (
            <AuthorCard key={author.id} author={author} />
          ))}
        </div>
      )}
    </div>
  );
}
