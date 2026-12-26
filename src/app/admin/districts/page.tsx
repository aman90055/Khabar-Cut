import * as React from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { DistrictsManager } from './DistrictsManager';

export const dynamic = 'force-dynamic';

export default async function DistrictsAdminPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const [districtsRes, statesRes] = await Promise.all([
    supabase
      .from('districts')
      .select('id, name, slug, state_id, is_active, sort_order, state:states!state_id(name)')
      .is('deleted_at', null)
      .order('name', { ascending: true }),
    supabase
      .from('states')
      .select('id, name')
      .is('deleted_at', null)
      .eq('is_active', true)
      .order('name', { ascending: true }),
  ]);

  const serializedDistricts = (districtsRes.data || []).map((d) => {
    const stateObj = Array.isArray(d.state) ? d.state[0] : d.state;
    return {
      id: String(d.id),
      name: String(d.name),
      slug: String(d.slug),
      stateId: String(d.state_id),
      isActive: Boolean(d.is_active ?? true),
      sortOrder: Number(d.sort_order || 0),
      state: {
        name: (stateObj as { name?: string } | null)?.name || 'N/A',
      },
      _count: {
        articles: 0,
      },
    };
  });

  const serializedStates = (statesRes.data || []).map((s) => ({
    id: String(s.id),
    name: String(s.name),
  }));

  return (
    <div className="space-y-6">
      <DistrictsManager initialDistricts={serializedDistricts} states={serializedStates} />
    </div>
  );
}
