import { redirect } from 'next/navigation';
import { getPublicClient } from '@/lib/supabase/server';
import { escapePostgrestFilter } from '@/utils/sanitize';

interface DistrictRedirectProps {
  params: Promise<{ district: string }>;
}

export default async function DistrictRedirectPage({ params }: DistrictRedirectProps) {
  const { district: rawDist } = await params;
  let dist = rawDist;
  try {
    dist = decodeURIComponent(rawDist);
  } catch {}

  const safeDist = escapePostgrestFilter(dist);
  const safeRawDist = escapePostgrestFilter(rawDist);
  if (!safeDist && !safeRawDist) {
    redirect('/states');
  }

  const supabase = getPublicClient();

  type DistrictRow = {
    id: string;
    name: string;
    slug: string;
    state: { slug?: string } | Array<{ slug?: string }> | null;
  };
  let district: DistrictRow | null = null;

  // 1. Try to find district by slug or name
  const res1 = await supabase
    .from('districts')
    .select('id, name, slug, state:states!state_id(slug)')
    .or(`slug.eq.${safeDist || safeRawDist},slug.eq.${safeRawDist || safeDist},name.eq.${safeDist || safeRawDist}`)
    .maybeSingle();
  district = (res1.data as DistrictRow | null) ?? null;

  // 2. Try ilike search if not found
  if (!district && safeDist) {
    const res = await supabase
      .from('districts')
      .select('id, name, slug, state:states!state_id(slug)')
      .ilike('name', `%${safeDist}%`)
      .limit(1)
      .maybeSingle();
    district = (res.data as DistrictRow | null) ?? null;
  }

  const stateObj = Array.isArray(district?.state) ? district?.state[0] : district?.state;
  if (district && district.slug && stateObj?.slug) {
    redirect(`/states/${stateObj.slug}/${encodeURIComponent(district.slug)}`);
  }

  // Fallback to states listing page
  redirect('/states');
}
