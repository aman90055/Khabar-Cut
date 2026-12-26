import * as React from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { StatesManager } from './StatesManager';

export const dynamic = 'force-dynamic';

export default async function StatesAdminPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: rawStates } = await supabase
    .from('states')
    .select(`
      id, name, code, slug, sort_order, is_active,
      districts:districts(count)
    `)
    .is('deleted_at', null)
    .order('sort_order', { ascending: true });

  const states = (rawStates || []).map((s) => {
    const districtsList = Array.isArray(s.districts) ? s.districts : [];
    const firstDist = districtsList[0] as { count?: number } | undefined;
    return {
      id: String(s.id),
      name: String(s.name),
      code: String(s.code ?? ''),
      slug: String(s.slug),
      sortOrder: Number(s.sort_order || 0),
      isActive: Boolean(s.is_active ?? true),
      _count: {
        districts: Number(firstDist?.count || 0),
        articles: 0,
      },
    };
  });

  return (
    <div className="space-y-6">
      <StatesManager initialStates={states} />
    </div>
  );
}
