import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { requireStaff, isSuperAdminUser } from '@/middleware/rbac';

export async function SuperAdminOnlyLayout({ children }: { children: ReactNode }) {
  let allowed = false;
  try {
    const staffUser = await requireStaff();
    allowed = isSuperAdminUser(staffUser);
  } catch {
    allowed = false;
  }

  if (!allowed) {
    redirect('/admin');
  }

  return <>{children}</>;
}
