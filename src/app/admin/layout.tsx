import type { ReactNode } from 'react';
import { AdminHeader } from '@/components/admin/admin-header';
import { AdminSidebar } from '@/components/layout/admin-sidebar';
import { AIAssistant } from '@/components/admin/ai-assistant';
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

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F6FA] dark:bg-[#050912] text-slate-900 dark:text-slate-100">
      {/* Sidebar: hidden on mobile, visible md+ */}
      <aside className="hidden md:flex shrink-0">
        <AdminSidebar
          userRoleSlug={staffUser.role.slug}
          userRoleLevel={staffUser.role.level}
        />
      </aside>

      {/* Right column: glass admin header + ambient scrollable workspace */}
      <div className="flex flex-1 flex-col min-w-0 relative">
        {/* Subtle ambient radial brand sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_60%_50%_at_70%_0%,rgba(217,4,41,0.06),transparent_70%)] dark:bg-[radial-gradient(ellipse_60%_50%_at_70%_0%,rgba(217,4,41,0.12),transparent_70%)]"
        />
        <AdminHeader user={staffUser} />
        <main className="relative z-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1440px]">
            {children}
          </div>
        </main>
      </div>

      {/* AI Assistant */}
      <AIAssistant />
    </div>
  );
}
