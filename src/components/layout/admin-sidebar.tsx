'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
  FolderTree,
  MessageSquare,
  Image,
  Radio,
  Video,
  Film,
  BookOpen,
  Megaphone,
  Mail,
  Users,
  User,
  Settings,
  Activity,
  MapPin,
  Map,
  Sparkles,
  Briefcase,
  BarChart3,
  Zap,
  Tag,
  Vote,
  Bell,
  Shield,
  Crown,
  Search,
  X,
  IndianRupee,
  CreditCard,
  Building2,
  Layers,
  Globe,
  Tv,
  PenTool,
  ShieldCheck,
  SearchCheck,
  Languages,
  ScrollText,
  Mic,
  Workflow,
  FilePlus2,
  ClipboardCheck,
  Siren,
  Clapperboard,
  BookPlus,
  Podcast,
  UploadCloud,
  FolderPlus,
  ListPlus,
  BadgePlus,
  PanelLeftClose,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { adminNavigation, type NavItem } from '@/config/navigation';
import { hasPermission } from '@/config/permissions';
import { cn } from '@/utils/cn';

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  FileText,
  FolderTree,
  MessageSquare,
  Image,
  Radio,
  Video,
  Film,
  BookOpen,
  Megaphone,
  Mail,
  Users,
  User,
  Settings,
  Activity,
  MapPin,
  Map,
  Sparkles,
  Briefcase,
  BarChart3,
  Zap,
  Tag,
  Vote,
  Bell,
  Shield,
  IndianRupee,
  CreditCard,
  Building2,
  Layers,
  Globe,
  Tv,
  PenTool,
  ShieldCheck,
  SearchCheck,
  Languages,
  ScrollText,
  Mic,
  Workflow,
  FilePlus2,
  ClipboardCheck,
  Siren,
  Clapperboard,
  BookPlus,
  Podcast,
  UploadCloud,
  FolderPlus,
  ListPlus,
  BadgePlus,
};

interface NavGroup {
  id: string;
  label: string;
  hrefs: string[];
  accent?: 'amber';
}

const GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'मुख्य वर्कस्पेस',
    hrefs: [
      '/admin',
      '/admin/crm',
      '/admin/analytics',
      '/admin/seo',
      '/admin/ai',
      '/admin/revenue',
      '/admin/revenue/subscriptions',
      '/admin/advertisers',
      '/admin/enterprise',
      '/admin/global/command-center',
      '/admin/global/tv-streams',
      '/admin/ai/writer',
      '/admin/ai/fact-check',
      '/admin/ai/seo',
      '/admin/ai/translator',
      '/admin/ai/scripts',
      '/admin/ai/anchor',
      '/admin/ai/workflow',
    ],
  },
  {
    id: 'content',
    label: 'संपादन डेस्क',
    hrefs: [
      '/admin/articles',
      '/admin/articles/new',
      '/admin/articles?status=IN_REVIEW',
      '/admin/breaking-news',
      '/admin/breaking-news/new',
      '/admin/reels',
      '/admin/reels/new',
      '/admin/web-stories',
      '/admin/web-stories/new',
      '/admin/live-blogs',
      '/admin/live-blogs/new',
      '/admin/media',
      '/admin/media/upload',
    ],
  },
  {
    id: 'audience',
    label: 'ऑडियंस & ग्रोथ',
    hrefs: [
      '/admin/categories',
      '/admin/categories/new',
      '/admin/tags',
      '/admin/states',
      '/admin/districts',
      '/admin/polls',
      '/admin/polls/new',
      '/admin/comments',
      '/admin/push-notifications',
      '/admin/advertisements',
      '/admin/advertisements/new',
      '/admin/newsletters',
    ],
  },
  {
    id: 'account',
    label: 'अकाउंट',
    hrefs: ['/admin/profile'],
  },
];

interface AdminSidebarProps {
  userRoleSlug?: string;
  userRoleLevel?: number;
  onCollapse?: () => void;
}

export function AdminSidebar({
  userRoleSlug = 'super-admin',
  userRoleLevel = 0,
  onCollapse,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const [query, setQuery] = React.useState('');
  const isSuperAdmin = userRoleSlug === 'super-admin' || userRoleLevel === 0;

  const canSeeItem = (item: NavItem) => {
    if (isSuperAdmin) return true;
    if (item.superAdminOnly) return false;
    if (!item.requiredPermission) return true;
    const [resource, action] = item.requiredPermission.split(/[:.]/);
    if (!resource || !action) return true;
    return hasPermission(userRoleSlug, resource, action);
  };

  const normalizedQuery = query.trim().toLowerCase();
  const visibleItems = adminNavigation
    .filter(canSeeItem)
    .filter((item) =>
      normalizedQuery
        ? item.title.toLowerCase().includes(normalizedQuery) ||
          item.href.toLowerCase().includes(normalizedQuery)
        : true
    );

  const groupedHrefs = new Set(GROUPS.flatMap((g) => g.hrefs));
  const superAdminItems = visibleItems.filter(
    (item) => item.superAdminOnly && !groupedHrefs.has(item.href)
  );
  const ungroupedWorkspaceItems = visibleItems.filter(
    (item) => !item.superAdminOnly && !groupedHrefs.has(item.href)
  );

  const EXACT_MATCH_HREFS = new Set([
    '/admin',
    '/admin/ai',
    '/admin/revenue',
    '/admin/articles',
    '/admin/breaking-news',
    '/admin/reels',
    '/admin/web-stories',
    '/admin/live-blogs',
    '/admin/media',
    '/admin/categories',
    '/admin/polls',
    '/admin/advertisements',
  ]);

  const renderItem = (item: NavItem) => {
    const IconComponent = item.icon ? ICON_MAP[item.icon] : null;
    const isActive = item.href.includes('?')
      ? false
      : EXACT_MATCH_HREFS.has(item.href)
        ? item.href === '/admin'
          ? pathname === '/admin' || pathname === '/admin/dashboard'
          : pathname === item.href
        : pathname.startsWith(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        prefetch={false}
        className={cn(
          'group relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-all duration-150',
          isActive
            ? 'bg-gradient-to-r from-[#D90429]/12 via-[#D90429]/6 to-transparent text-[#D90429] dark:from-[#D90429]/20 dark:via-[#D90429]/8 dark:text-rose-300 shadow-[inset_0_0_0_1px_rgba(217,4,41,0.18)]'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100/90 dark:hover:bg-white/[0.05]'
        )}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-[#D90429]"
          />
        )}
        {IconComponent && (
          <IconComponent
            className={cn(
              'h-4 w-4 shrink-0 transition-colors',
              isActive
                ? 'text-[#D90429] dark:text-rose-400'
                : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-300'
            )}
          />
        )}
        <span className="truncate flex-1">{item.title}</span>
        {item.superAdminOnly && groupedHrefs.has(item.href) && (
          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-500/30 shrink-0">
            SA
          </span>
        )}
      </Link>
    );
  };

  return (
    <nav className="w-[264px] bg-white dark:bg-[#090D16] border-r border-slate-200/80 dark:border-white/[0.08] h-screen sticky top-0 flex flex-col">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 px-4 h-16 border-b border-slate-200/80 dark:border-white/[0.08] shrink-0">
        <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#071330] p-1 flex items-center justify-center shadow-sm ring-1 ring-slate-200/50 dark:ring-white/10 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Khabar Cut Logo"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-black text-slate-900 dark:text-white tracking-tight truncate leading-tight">
              Khabar Cut
            </p>
            <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 leading-tight mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Newsroom OS
            </p>
          </div>
        </Link>
        <div className="flex items-center gap-1.5 shrink-0">
          {isSuperAdmin && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 shrink-0">
              <Crown className="w-2.5 h-2.5" /> Root
            </span>
          )}
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title="सेक्शन पैनल छुपाएं (Ctrl+\)"
              aria-label="Hide sidebar sections"
              className="hidden md:inline-flex w-7 h-7 rounded-lg items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Filter */}
      <div className="px-3 pt-3 pb-1 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="सेक्शन खोजें..."
            className="w-full h-9 pl-8 pr-7 rounded-xl text-xs bg-slate-100/90 dark:bg-white/[0.05] border border-transparent focus:border-[#D90429]/40 focus:bg-white dark:focus:bg-[#0D1320] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Grouped Nav Items */}
      <div className="flex-1 overflow-y-auto py-3 px-2.5 space-y-5 scrollbar-thin">
        {GROUPS.map((group) => {
          const items = visibleItems.filter((i) => group.hrefs.includes(i.href));
          if (items.length === 0) return null;
          return (
            <div key={group.id} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                {group.label}
              </p>
              <div className="space-y-0.5">{items.map(renderItem)}</div>
            </div>
          );
        })}

        {ungroupedWorkspaceItems.length > 0 && (
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
              अन्य
            </p>
            <div className="space-y-0.5">{ungroupedWorkspaceItems.map(renderItem)}</div>
          </div>
        )}

        {isSuperAdmin && superAdminItems.length > 0 && (
          <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] space-y-1">
            <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.12em] text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Crown className="w-3 h-3" /> SuperAdmin Controls
            </p>
            <div className="space-y-0.5">{superAdminItems.map(renderItem)}</div>
          </div>
        )}

        {visibleItems.length === 0 && (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-slate-400">कोई सेक्शन नहीं मिला</p>
          </div>
        )}
      </div>

      {/* Footer status */}
      <div className="px-4 py-3 border-t border-slate-200/80 dark:border-white/[0.08] shrink-0 flex items-center justify-between bg-slate-50/70 dark:bg-white/[0.02]">
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300 leading-tight">
            Admin Suite v3.0
          </p>
          <p className="text-[10px] text-slate-400 truncate uppercase mt-0.5">
            {userRoleSlug.replace(/-/g, ' ')}
          </p>
        </div>
        <span className="h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15" title="System Online" />
      </div>
    </nav>
  );
}
