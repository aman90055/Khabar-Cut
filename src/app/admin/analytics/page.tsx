import { requireStaff } from '@/middleware/rbac';
import { AnalyticsClient } from './analytics-client';

export const dynamic = 'force-dynamic';

const PERSONAL_ROLES = new Set(['ceo', 'reporter', 'district-reporter', 'contributor']);

export default async function AnalyticsPage() {
  const staffUser = await requireStaff();
  const isPersonal = PERSONAL_ROLES.has(staffUser.role.slug);

  return (
    <AnalyticsClient
      initialScope={isPersonal ? 'personal' : 'full'}
      roleName={staffUser.role.name || staffUser.role.slug}
    />
  );
}
