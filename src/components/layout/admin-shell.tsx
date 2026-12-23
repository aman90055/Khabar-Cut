'use client';

import * as React from 'react';
import { AdminHeader } from '@/components/admin/admin-header';
import { AdminSidebar } from '@/components/layout/admin-sidebar';
import { AIAssistant } from '@/components/admin/ai-assistant';
import type { AuthenticatedStaffUser } from '@/middleware/rbac';

const SIDEBAR_STORAGE_KEY = 'kc_admin_sidebar_hidden_v1';

interface AdminShellProps {
  user: AuthenticatedStaffUser;
  children: React.ReactNode;
}

export function AdminShell({ user, children }: AdminShellProps) {
  const [sidebarHidden, setSidebarHidden] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1') {
          setSidebarHidden(true);
        }
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const toggleSidebar = React.useCallback(() => {
    setSidebarHidden((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {}
      return next;
    });
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebar]);

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F6FA] dark:bg-[#050912] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar: collapsible to full screen */}
      <aside
        aria-hidden={sidebarHidden}
        className={`hidden md:flex shrink-0 overflow-hidden transition-[width,opacity] duration-200 ease-out ${
          sidebarHidden ? 'w-0 opacity-0 pointer-events-none' : 'w-[264px] opacity-100'
        }`}
      >
        <AdminSidebar
          userRoleSlug={user.role.slug}
          userRoleLevel={user.role.level}
          onCollapse={toggleSidebar}
        />
      </aside>

      {/* Right column: glass admin header + ambient scrollable workspace */}
      <div className="flex flex-1 flex-col min-w-0 relative">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_60%_50%_at_70%_0%,rgba(217,4,41,0.06),transparent_70%)] dark:bg-[radial-gradient(ellipse_60%_50%_at_70%_0%,rgba(217,4,41,0.12),transparent_70%)]"
        />
        <AdminHeader
          user={user}
          sidebarHidden={sidebarHidden}
          onToggleSidebar={toggleSidebar}
        />
        <main className="relative z-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          <div
            className={`mx-auto w-full transition-[max-width] duration-200 ${
              sidebarHidden ? 'max-w-full' : 'max-w-[1440px]'
            }`}
          >
            {children}
          </div>
        </main>
      </div>

      {/* AI Assistant */}
      <AIAssistant />
    </div>
  );
}
