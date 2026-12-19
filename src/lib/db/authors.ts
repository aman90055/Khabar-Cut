import { getPublicClient } from '@/lib/supabase/server';
import type { Author } from '@/types/supabase';

export async function getAllAuthors(): Promise<Author[]> {
  const supabase = getPublicClient();
  const { data, error } = await supabase
    .from('authors')
    .select('*')
    .order('display_name', { ascending: true });

  if (error) return [];
  return (data ?? []) as unknown as Author[];
}

export async function getAuthorById(id: string): Promise<Author | null> {
  const supabase = getPublicClient();
  const { data, error } = await supabase
    .from('authors')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return null;
  return data as unknown as Author;
}
