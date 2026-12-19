import { redirect } from 'next/navigation';
import { ForbiddenError } from '@/lib/errors';
import { requireSuperAdmin } from '@/middleware/rbac';
import { SuperAdminPanel } from './SuperAdminPanel';

export const dynamic = 'force-dynamic';

export default async function UsersAdminPage() {
  let adminUser;
  try {
    adminUser = await requireSuperAdmin();
  } catch (err) {
    if (err instanceof ForbiddenError) {
      redirect('/admin');
    }
    redirect('/login?redirectTo=/admin/users');
  }

  return <SuperAdminPanel currentUserId={adminUser.id} />;
}
