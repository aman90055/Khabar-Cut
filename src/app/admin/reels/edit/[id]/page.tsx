import { notFound } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { ReelForm } from '../../_components/ReelForm';
import type { ReelRecord } from '@/features/videos/types';

export const dynamic = 'force-dynamic';

interface EditReelPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditReelPage({ params }: EditReelPageProps) {
  const { id } = await params;
  const supabase = createAdminClient();

  const [{ data: reel }, { data: rawCategories }, { data: rawArticles }] =
    await Promise.all([
      supabase
        .from('videos')
        .select('*')
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle(),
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

  if (!reel) {
    notFound();
  }

  return (
    <ReelForm
      mode="edit"
      initialReel={reel as ReelRecord}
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
