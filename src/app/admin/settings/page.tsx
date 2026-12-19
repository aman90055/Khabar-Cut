import { redirect } from 'next/navigation';
import { ForbiddenError } from '@/lib/errors';
import { requireSuperAdmin } from '@/middleware/rbac';
import { SettingsClient } from './SettingsClient';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  try {
    await requireSuperAdmin();
  } catch (err) {
    if (err instanceof ForbiddenError) {
      redirect('/admin');
    }
    redirect('/login?redirectTo=/admin/settings');
  }

  return <SettingsClient />;
}
