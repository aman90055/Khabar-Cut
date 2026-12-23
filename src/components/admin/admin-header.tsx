'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ExternalLink,
  Sun,
  Moon,
  LogOut,
  ShieldCheck,
  User,
  Settings,
  ChevronDown,
  Menu,
  X,
  Globe,
  Plus,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { signOut } from '@/features/auth/actions';
import { AdminSidebar } from '@/components/layout/admin-sidebar';
import { adminNavigation } from '@/config/navigation';
import { Portal } from '@/components/ui/portal';
import type { AuthenticatedStaffUser } from '@/middleware/rbac';

interface AdminHeaderProps {
  user: AuthenticatedStaffUser;
  sidebarHidden?: boolean;
  onToggleSidebar?: () => void;
}

export function AdminHeader({
  user,
  sidebarHidden = false,
  onToggleSidebar,
}: AdminHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDrawerOpen(false);
      setMenuOpen(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [pathname]);

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleLogout = async () => {
    await signOut();
    router.push('/login');
    router.refresh();
  };

  const isSuperAdmin = user.role?.slug === 'super-admin' || user.role?.level === 0;

  const initials = (user.fullName || user.email || 'AD')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Derive active breadcrumb title cleanly from adminNavigation
  const activeNav = [...adminNavigation]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) =>
      item.href === '/admin'
        ? pathname === '/admin' || pathname === '/admin/dashboard'
        : pathname.startsWith(item.href)
    );
  const currentSection = activeNav?.title || 'Workspace';

  return (
    <>
      <header className="h-16 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/85 dark:bg-[#090D16]/85 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-40">
        {/* Left: Mobile Sidebar Toggle + Breadcrumb Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
            aria-label="Open admin menu"
          >
            <Menu className="w-4 h-4" />
          </button>

          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              title={
                sidebarHidden
                  ? 'सेक्शन पैनल दिखाएं (Ctrl+\\)'
                  : 'फुल स्क्रीन — सेक्शन पैनल छुपाएं (Ctrl+\\)'
              }
              aria-label={sidebarHidden ? 'Show sidebar sections' : 'Hide sidebar sections'}
              className={`hidden md:inline-flex items-center gap-1.5 h-9 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                sidebarHidden
                  ? 'px-3 bg-[#101A2C] text-[#DEC285] border-[#101A2C] hover:bg-[#1a2942] text-xs font-bold'
                  : 'w-9 justify-center border-slate-200/80 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              {sidebarHidden ? (
                <>
                  <PanelLeftOpen className="w-4 h-4" />
                  <span>Menu</span>
                </>
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <Link
              href="/admin"
              className="hidden sm:inline text-xs font-bold text-slate-400 hover:text-[#D90429] transition-colors shrink-0"
            >
              Admin
            </Link>
            <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
            <span className="text-sm sm:text-[15px] font-black text-slate-900 dark:text-white tracking-tight truncate">
              {currentSection}
            </span>
          </div>
        </div>

        {/* Right: Quick Actions + Theme + Staff Profile Menu */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <Link
            href="/admin/articles/new"
            className="hidden lg:inline-flex items-center gap-1.5 text-xs font-bold text-white bg-gradient-to-r from-[#D90429] to-rose-600 hover:brightness-110 px-3.5 py-2 rounded-xl shadow-sm shadow-red-900/20 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>नया आर्टिकल</span>
          </Link>

          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#D90429] bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/[0.1] border border-slate-200/60 dark:border-white/[0.08] px-3 py-2 rounded-xl transition-all"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>वेबसाइट देखें</span>
          </Link>

          {mounted && (
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200/70 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.04] text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
              title="थीम बदलें (Light / Dark)"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Staff Profile Dropdown */}
          <div
            className="relative pl-2 sm:pl-2.5 border-l border-slate-200 dark:border-white/[0.08]"
            ref={menuRef}
          >
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-2 rounded-xl p-1 pr-2 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition cursor-pointer"
              aria-label="Admin profile menu"
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-200 dark:ring-white/10 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#D90429] to-rose-500 text-white flex items-center justify-center font-black text-xs shadow-sm shrink-0">
                  {initials}
                </div>
              )}
              <div className="hidden md:flex flex-col text-left">
                <span className="text-xs font-bold text-slate-900 dark:text-white leading-tight max-w-[130px] truncate">
                  {user.fullName}
                </span>
                <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                  <ShieldCheck className="w-3 h-3" />
                  {user.role?.name || 'Staff'}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-[#0D1320] border border-slate-200 dark:border-white/10 shadow-2xl shadow-slate-900/15 dark:shadow-black/50 py-2 z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02]">
                  <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                    {user.fullName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {user.email}
                  </p>
                  <span className="inline-block mt-1.5 text-[9px] font-black uppercase tracking-wider bg-red-50 dark:bg-[#D90429]/20 text-[#D90429] dark:text-rose-300 px-2 py-0.5 rounded-full">
                    {user.role?.name || 'Staff'}
                  </span>
                </div>

                <div className="py-1.5">
                  <Link
                    href="/admin/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] hover:text-[#D90429]"
                  >
                    <User className="w-4 h-4" />
                    मेरी एडमिन प्रोफ़ाइल
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] hover:text-[#D90429]"
                  >
                    <Globe className="w-4 h-4" />
                    पब्लिक प्रोफ़ाइल देखें
                  </Link>
                  {isSuperAdmin && (
                    <>
                      <Link
                        href="/admin/users"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        SuperAdmin Team Panel
                      </Link>
                      <Link
                        href="/admin/settings"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] hover:text-[#D90429]"
                      >
                        <Settings className="w-4 h-4" />
                        सिस्टम सेटिंग्स
                      </Link>
                    </>
                  )}
                </div>

                <div className="pt-1.5 border-t border-slate-100 dark:border-white/[0.08]">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/25 text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    लॉग आउट (Logout)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Admin Navigation Drawer */}
      {drawerOpen && (
        <Portal lockScroll onEscape={() => setDrawerOpen(false)}>
          <div
            className="fixed inset-0 z-[9000] bg-black/60 backdrop-blur-sm md:hidden flex"
            onClick={() => setDrawerOpen(false)}
          >
            <div
              className="relative h-full bg-white dark:bg-[#090D16] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="absolute top-3.5 right-3 z-10 w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
              <AdminSidebar
                userRoleSlug={user.role?.slug}
                userRoleLevel={user.role?.level}
              />
            </div>
          </div>
        </Portal>
      )}
    </>
  );
}
