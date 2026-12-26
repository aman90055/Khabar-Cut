import { createAdminClient } from '@/lib/supabase/admin';
import { ReelForm } from '../_components/ReelForm';

export const dynamic = 'force-dynamic';

export default async function NewReelPage() {
  const supabase = createAdminClient();

  const [{ data: rawCategories }, { data: rawArticles }] = await Promise.all([
    supabase
      .from('categories')
      .select('id, name, slug')
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('name', { ascending: true }),
    supabase
      .from('articles')
      .select('id, title, slug')
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  return (
    <ReelForm
      mode="create"
      categories={(rawCategories || []).map((c: { id: string; name: string; slug: string }) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
      }))}
      articles={(rawArticles || []).map((a: { id: string; title: string; slug: string }) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
      }))}
    />
  );
}
