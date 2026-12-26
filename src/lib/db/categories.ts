import { getPublicClient } from '@/lib/supabase/server';
import type { Category } from '@/types/supabase';

// ── Get all active categories ─────────────────────────────────
export async function getAllCategories(): Promise<Category[]> {
  const supabase = getPublicClient();
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('[DB] getAllCategories error:', error.message);
    return [];
  }
  return (data ?? []) as Category[];
}

const CATEGORY_SLUG_ALIASES: Record<string, string> = {
  'tech': 'technology',
  'takneek': 'technology',
  'ai': 'technology',
  'gadgets': 'technology',
  'cyber': 'technology',
  'gaming': 'technology',
  'khel': 'sports',
  'rajniti': 'politics',
  'elections': 'politics',
  'vigyan': 'science',
  'vyapar': 'business',
  'startup': 'business',
  'arthavyavastha': 'economy',
  'market': 'economy',
  'fuel-price': 'economy',
  'raksha': 'defense',
  'defence': 'defense',
  'auto': 'automobile',
  'shiksha': 'education',
  'literature': 'education',
  'antarrashtriy': 'world',
  'international': 'world',
  'entertainment': 'world',
  'parivahan': 'transport',
  'paryavaran': 'environment',
  'weather': 'environment',
  'krishi': 'agriculture',
  'swasthya': 'health',
  'buniyadidhanca': 'infrastructure',
  'realestate': 'infrastructure',
  'states': 'national',
  'rajyasamachar': 'national',
  'trending': 'national',
  'archive': 'national',
  'information': 'national',
  'explained': 'national',
  'full-coverage': 'national',
  'foryou': 'national',
  'sarkariyojana': 'schemes',
  'paryatan': 'travel',
  'nyaypalika': 'legal',
  'crime': 'legal',
  'dharm': 'religion',
  'culture': 'religion',
  'suraksha': 'security',
};

// ── Get category by slug ──────────────────────────────────────
export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const supabase = getPublicClient();
  const normalizedSlug = CATEGORY_SLUG_ALIASES[slug.toLowerCase()] || slug.toLowerCase();
  
  const { data: initialData } = await supabase
    .from('categories')
    .select('*')
    .eq('slug', normalizedSlug)
    .eq('is_active', true)
    .maybeSingle();

  let data = initialData;

  if (!data) {
    // Try original slug
    const fallback = await supabase
      .from('categories')
      .select('*')
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();
    data = fallback.data;
  }

  if (!data) return null;
  return data as Category;
}

// ── Get top-level categories (no parent) ─────────────────────
export async function getTopLevelCategories(): Promise<Category[]> {
  const supabase = getPublicClient();
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('is_active', true)
    .is('parent_id', null)
    .order('sort_order', { ascending: true });

  if (error) return [];
  return (data ?? []) as Category[];
}

// ── Get subcategories for a parent ───────────────────────────
export async function getSubcategories(parentId: string): Promise<Category[]> {
  const supabase = getPublicClient();
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('parent_id', parentId)
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) return [];
  return (data ?? []) as Category[];
}
