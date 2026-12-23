import type { ReactNode } from 'react';
import { AdminShell } from '@/components/layout/admin-shell';
import { requireStaff, type AuthenticatedStaffUser } from '@/middleware/rbac';
import { UnauthorizedError, ForbiddenError } from '@/lib/errors';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  let staffUser: AuthenticatedStaffUser;
  try {
    staffUser = await requireStaff();
  } catch (err) {
    if (err instanceof ForbiddenError) {
      redirect('/');
    }
    if (err instanceof UnauthorizedError) {
      redirect('/login?redirectTo=/admin');
    }
    redirect('/login?redirectTo=/admin');
  }

  return <AdminShell user={staffUser}>{children}</AdminShell>;
}
