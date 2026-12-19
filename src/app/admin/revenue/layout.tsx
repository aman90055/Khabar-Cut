import type { ReactNode } from 'react';
import { SuperAdminOnlyLayout } from '@/components/admin/super-admin-only-layout';

export default function RevenueLayout({ children }: { children: ReactNode }) {
  return <SuperAdminOnlyLayout>{children}</SuperAdminOnlyLayout>;
}
