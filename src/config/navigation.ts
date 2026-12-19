export interface NavItem {
  title: string;
  href: string;
  icon?: string; // Icon name from lucide-react
  children?: NavItem[];
  requiredPermission?: string;
  superAdminOnly?: boolean;
}

export const mainNavigation: NavItem[] = [
  { title: 'Home', href: '/' },
  { title: 'National', href: '/national' },
  { title: 'States', href: '/states' },
  { title: 'Business', href: '/business' },
  { title: 'Tech', href: '/tech' },
  { title: 'Reels', href: '/reels' },
  { title: 'Web Stories', href: '/web-stories' },
];

export const adminNavigation: NavItem[] = [
  {
    title: 'Dashboard',
    href: '/admin',
    icon: 'LayoutDashboard',
  },
  {
    title: 'Lead CRM',
    href: '/admin/crm',
    icon: 'Briefcase',
    requiredPermission: 'advertisements.read',
  },
  {
    title: 'Analytics',
    href: '/admin/analytics',
    icon: 'BarChart3',
    requiredPermission: 'analytics.read',
  },
  {
    title: 'SEO Rank Math',
    href: '/admin/seo',
    icon: 'SearchCheck',
    requiredPermission: 'articles.read',
  },
  {
    title: 'AI Newsroom',
    href: '/admin/ai',
    icon: 'Sparkles',
    requiredPermission: 'articles.create',
  },
  // SuperAdmin-exclusive workspace modules
  {
    title: 'Revenue Desk',
    href: '/admin/revenue',
    icon: 'IndianRupee',
    superAdminOnly: true,
  },
  {
    title: 'Subscriptions',
    href: '/admin/revenue/subscriptions',
    icon: 'CreditCard',
    superAdminOnly: true,
  },
  {
    title: 'Advertisers',
    href: '/admin/advertisers',
    icon: 'Building2',
    superAdminOnly: true,
  },
  {
    title: 'Enterprise Suite',
    href: '/admin/enterprise',
    icon: 'Layers',
    superAdminOnly: true,
  },
  {
    title: 'Global Command',
    href: '/admin/global/command-center',
    icon: 'Globe',
    superAdminOnly: true,
  },
  {
    title: 'Live TV & EPG',
    href: '/admin/global/tv-streams',
    icon: 'Tv',
    superAdminOnly: true,
  },
  {
    title: 'AI Writer',
    href: '/admin/ai/writer',
    icon: 'PenTool',
    superAdminOnly: true,
  },
  {
    title: 'AI Fact-Check',
    href: '/admin/ai/fact-check',
    icon: 'ShieldCheck',
    superAdminOnly: true,
  },
  {
    title: 'AI SEO Studio',
    href: '/admin/ai/seo',
    icon: 'SearchCheck',
    superAdminOnly: true,
  },
  {
    title: 'AI Translator',
    href: '/admin/ai/translator',
    icon: 'Languages',
    superAdminOnly: true,
  },
  {
    title: 'AI Scripts',
    href: '/admin/ai/scripts',
    icon: 'ScrollText',
    superAdminOnly: true,
  },
  {
    title: 'AI Anchor Desk',
    href: '/admin/ai/anchor',
    icon: 'Mic',
    superAdminOnly: true,
  },
  {
    title: 'AI Workflow',
    href: '/admin/ai/workflow',
    icon: 'Workflow',
    superAdminOnly: true,
  },
  {
    title: 'Articles',
    href: '/admin/articles',
    icon: 'FileText',
    requiredPermission: 'articles.read',
  },
  {
    title: 'New Article',
    href: '/admin/articles/new',
    icon: 'FilePlus2',
    superAdminOnly: true,
  },
  {
    title: 'Review Queue',
    href: '/admin/articles?status=IN_REVIEW',
    icon: 'ClipboardCheck',
    superAdminOnly: true,
  },
  {
    title: 'Breaking News',
    href: '/admin/breaking-news',
    icon: 'Zap',
    requiredPermission: 'breaking_news.read',
  },
  {
    title: 'New Breaking',
    href: '/admin/breaking-news/new',
    icon: 'Siren',
    superAdminOnly: true,
  },
  {
    title: 'Reels & Videos',
    href: '/admin/reels',
    icon: 'Film',
    requiredPermission: 'videos.read',
  },
  {
    title: 'Upload Reel',
    href: '/admin/reels/new',
    icon: 'Clapperboard',
    superAdminOnly: true,
  },
  {
    title: 'Web Stories',
    href: '/admin/web-stories',
    icon: 'BookOpen',
    requiredPermission: 'web_stories.read',
  },
  {
    title: 'New Web Story',
    href: '/admin/web-stories/new',
    icon: 'BookPlus',
    superAdminOnly: true,
  },
  {
    title: 'Live Blogs',
    href: '/admin/live-blogs',
    icon: 'Radio',
    requiredPermission: 'live_blogs.read',
  },
  {
    title: 'New Live Blog',
    href: '/admin/live-blogs/new',
    icon: 'Podcast',
    superAdminOnly: true,
  },
  {
    title: 'Media Gallery',
    href: '/admin/media',
    icon: 'Image',
    requiredPermission: 'media.read',
  },
  {
    title: 'Upload Media',
    href: '/admin/media/upload',
    icon: 'UploadCloud',
    superAdminOnly: true,
  },
  {
    title: 'Authors & Reporters',
    href: '/admin/authors',
    icon: 'Users',
    requiredPermission: 'users.read',
    superAdminOnly: true,
  },
  {
    title: 'Categories',
    href: '/admin/categories',
    icon: 'FolderTree',
    requiredPermission: 'categories.read',
  },
  {
    title: 'New Category',
    href: '/admin/categories/new',
    icon: 'FolderPlus',
    superAdminOnly: true,
  },
  {
    title: 'Tags',
    href: '/admin/tags',
    icon: 'Tag',
    requiredPermission: 'categories.read',
  },
  {
    title: 'States',
    href: '/admin/states',
    icon: 'MapPin',
    requiredPermission: 'settings.read',
  },
  {
    title: 'Districts',
    href: '/admin/districts',
    icon: 'Map',
    requiredPermission: 'settings.read',
  },
  {
    title: 'Polls',
    href: '/admin/polls',
    icon: 'Vote',
    requiredPermission: 'articles.publish',
  },
  {
    title: 'New Poll',
    href: '/admin/polls/new',
    icon: 'ListPlus',
    superAdminOnly: true,
  },
  {
    title: 'Comments',
    href: '/admin/comments',
    icon: 'MessageSquare',
    requiredPermission: 'comments.moderate',
  },
  {
    title: 'Push Alerts',
    href: '/admin/push-notifications',
    icon: 'Bell',
    requiredPermission: 'newsletters.read',
  },
  {
    title: 'Advertisements',
    href: '/admin/advertisements',
    icon: 'Megaphone',
    requiredPermission: 'advertisements.read',
  },
  {
    title: 'New Ad Campaign',
    href: '/admin/advertisements/new',
    icon: 'BadgePlus',
    superAdminOnly: true,
  },
  {
    title: 'Newsletters',
    href: '/admin/newsletters',
    icon: 'Mail',
    requiredPermission: 'newsletters.read',
  },
  {
    title: 'SuperAdmin & Team',
    href: '/admin/users',
    icon: 'Shield',
    requiredPermission: 'users.read',
    superAdminOnly: true,
  },
  {
    title: 'Profile',
    href: '/admin/profile',
    icon: 'User',
  },
  {
    title: 'Settings',
    href: '/admin/settings',
    icon: 'Settings',
    requiredPermission: 'settings.read',
    superAdminOnly: true,
  },
  {
    title: 'Audit Logs',
    href: '/admin/audit-logs',
    icon: 'Activity',
    requiredPermission: 'audit_logs.read',
    superAdminOnly: true,
  },
];
