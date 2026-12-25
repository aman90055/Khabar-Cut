'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  FileText,
  Users,
  CheckCircle2,
  Clock,
  Plus,
  Edit,
  Eye,
  TrendingUp,
  Newspaper,
  ArrowRight,
  BarChart3,
  Flame,
  AlertCircle,
  Film,
  Briefcase,
  MessageSquare,
  Image as ImageIcon,
  Search,
  Radio,
  BookOpen,
  FolderTree,
  Tag,
  User as UserIcon,
  CalendarClock,
  ShieldCheck,
  Zap,
} from 'lucide-react';

type DashboardScope =
  | 'executive'
  | 'ceo'
  | 'editorial'
  | 'reporter'
  | 'seo'
  | 'social'
  | 'moderator';

interface ViewerInfo {
  id: string;
  fullName: string;
  roleSlug: string;
  roleName: string;
  roleLevel: number;
  scope: DashboardScope;
}

interface Stats {
  totalArticles?: number;
  publishedArticles?: number;
  draftArticles?: number;
  reviewArticles?: number;
  scheduledArticles?: number;
  breakingActive?: number;
  reelsCount?: number;
  webStoriesCount?: number;
  liveBlogsCount?: number;
  leadsCount?: number;
  usersCount?: number;
  pendingComments?: number;
  totalComments?: number;
  missingExcerptCount?: number;
  seoRowsCount?: number;
  totalViews?: number;
  todayArticles?: number;
  todayVisits?: number;
  todayUniqueVisitors?: number;
  activeNow?: number;
  reelViews?: number;
  reelLikes?: number;
  reelShares?: number;
  reelCommentsCount?: number;
  followersCount?: number;
  subscribersCount?: number;
  pushSubscribersCount?: number;
  gamePlaysCount?: number;
}

interface Article {
  id: string;
  title: string;
  slug: string;
  status: string;
  published_at: string | null;
  created_at: string;
  views: number;
  category: { name: string; slug: string } | null;
  author: { id?: string; display_name: string } | null;
}

interface TopArticle {
  id: string;
  title: string;
  slug: string;
  views: number;
  category: { name: string; slug: string } | null;
}

interface Author {
  id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  role: { name: string; slug: string } | null;
}

interface StatCardDef {
  title: string;
  value: number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  iconCls: string;
  accent: string;
  href: string;
}

interface QuickActionDef {
  label: string;
  desc: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  cls: string;
}

function StatusBadge({ status }: { status: string }) {
  const key = (status || '').toUpperCase();
  const map: Record<string, { label: string; cls: string }> = {
    PUBLISHED: { label: 'Published', cls: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20' },
    DRAFT: { label: 'Draft', cls: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 ring-slate-500/20' },
    IN_REVIEW: { label: 'In Review', cls: 'bg-amber-500/12 text-amber-800 dark:text-amber-300 ring-amber-500/20' },
    APPROVED: { label: 'Approved', cls: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 ring-indigo-500/20' },
    ARCHIVED: { label: 'Archived', cls: 'bg-zinc-500/12 text-zinc-700 dark:text-zinc-300 ring-zinc-500/20' },
    REJECTED: { label: 'Rejected', cls: 'bg-red-500/12 text-red-700 dark:text-red-300 ring-red-500/20' },
  };
  const s = map[key] || { label: status, cls: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 ring-slate-500/20' };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset shrink-0 ${s.cls}`}>
      {s.label}
    </span>
  );
}

function getInitials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
}

const SCOPE_META: Record<
  DashboardScope,
  {
    badge: string;
    heading: string;
    subtitle: string;
  }
> = {
  executive: {
    badge: 'Executive Command · Live',
    heading: 'Khabar Cut Newsroom & CRM',
    subtitle: 'आर्टिकल्स, रील्स, लीड CRM, लाइव पाठक संख्या और पूरी टीम का एकीकृत कंट्रोल पैनल।',
  },
  ceo: {
    badge: 'CEO Desk · Business & Content',
    heading: 'Khabar Cut Executive Desk',
    subtitle: 'लीड CRM, एनालिटिक्स व विज्ञापन के साथ अपने आर्टिकल्स, रील्स, वेब स्टोरीज़ और मीडिया अपलोड करें — टीम व सिस्टम सेटिंग्स केवल Super Admin के लिए।',
  },
  editorial: {
    badge: 'Editorial Desk · Live',
    heading: 'संपादन नियंत्रण डेस्क',
    subtitle: 'सभी खबरों की समीक्षा, स्वीकृति, ब्रेकिंग टिकर, रील्स और लाइव प्रकाशन प्रबंधन।',
  },
  reporter: {
    badge: 'Reporter Workspace · Personal',
    heading: 'मेरा रिपोर्टर डैशबोर्ड',
    subtitle: 'यहाँ केवल आपकी अपनी लिखी गई खबरें, ड्राफ्ट्स, रिव्यू स्टेटस और व्यूज़ दिखाई देते हैं।',
  },
  seo: {
    badge: 'SEO Manager Desk · Live',
    heading: 'SEO व सर्च डिस्कवरी पैनल',
    subtitle: 'मेटा टाइटल, सारांश कवरेज, श्रेणियों, टैग्स और Google Discover तैयारी का केंद्र।',
  },
  social: {
    badge: 'Social & Media Desk · Live',
    heading: 'सोशल मीडिया व रील्स स्टूडियो',
    subtitle: '9:16 न्यूज़ रील्स, वेब स्टोरीज़, लाइव ब्लॉग्स और सर्वाधिक शेयर योग्य खबरों का डेस्क।',
  },
  moderator: {
    badge: 'Moderation Desk · Live',
    heading: 'कम्युनिटी मॉडरेशन पैनल',
    subtitle: 'पाठकों की लंबित टिप्पणियों की समीक्षा और सुरक्षित संवाद सुनिश्चित करें।',
  },
};

export default function AdminDashboardPage() {
  const [viewer, setViewer] = React.useState<ViewerInfo | null>(null);
  const [stats, setStats] = React.useState<Stats>({});
  const [recentArticles, setRecentArticles] = React.useState<Article[]>([]);
  const [topArticles, setTopArticles] = React.useState<TopArticle[]>([]);
  const [topAuthors, setTopAuthors] = React.useState<Author[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch('/api/admin/stats', { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error('Stats load failed');
        return r.json();
      })
      .then((data) => {
        if (data.viewer) setViewer(data.viewer);
        setStats(data.stats ?? {});
        setRecentArticles(data.recentArticles ?? []);
        setTopArticles(data.topArticles ?? []);
        setTopAuthors(data.topAuthors ?? []);
      })
      .catch(() => setError('Failed to load dashboard data'))
      .finally(() => setLoading(false));
  }, []);

  const scope: DashboardScope = viewer?.scope || 'reporter';
  const meta = SCOPE_META[scope];
  const maxTopViews = Math.max(...topArticles.map((a) => a.views || 0), 1);

  const statCards: StatCardDef[] = React.useMemo(() => {
    if (scope === 'moderator') {
      return [
        {
          title: 'Pending Comments',
          value: stats.pendingComments ?? 0,
          sub: 'मॉडरेशन कतार में लंबित',
          icon: MessageSquare,
          iconCls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
          accent: 'from-amber-500 to-orange-400',
          href: '/admin/comments',
        },
        {
          title: 'Total Comments',
          value: stats.totalComments ?? 0,
          sub: 'कुल पाठक टिप्पणियाँ',
          icon: ShieldCheck,
          iconCls: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
          accent: 'from-indigo-500 to-blue-400',
          href: '/admin/comments',
        },
        {
          title: 'Published Articles',
          value: stats.publishedArticles ?? 0,
          sub: 'सक्रिय खबरें देखें',
          icon: CheckCircle2,
          iconCls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
          accent: 'from-emerald-500 to-teal-400',
          href: '/admin/articles',
        },
      ];
    }

    if (scope === 'social') {
      return [
        {
          title: 'Reels & Videos',
          value: stats.reelsCount ?? 0,
          sub: '9:16 वर्टिकल वीडियो',
          icon: Film,
          iconCls: 'bg-rose-50 text-[#D71920] dark:bg-[#D71920]/15 dark:text-rose-400',
          accent: 'from-[#D71920] to-pink-500',
          href: '/admin/reels',
        },
        {
          title: 'Web Stories',
          value: stats.webStoriesCount ?? 0,
          sub: 'विज़ुअल स्टोरी कार्ड्स',
          icon: BookOpen,
          iconCls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
          accent: 'from-amber-500 to-orange-400',
          href: '/admin/web-stories',
        },
        {
          title: 'Live Blogs',
          value: stats.liveBlogsCount ?? 0,
          sub: 'लाइव कवरेज अपडेट्स',
          icon: Radio,
          iconCls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
          accent: 'from-emerald-500 to-teal-400',
          href: '/admin/live-blogs',
        },
      ];
    }

    if (scope === 'seo') {
      return [
        {
          title: 'Published Articles',
          value: stats.publishedArticles ?? 0,
          sub: 'इंडेक्सिंग योग्य लेख',
          icon: CheckCircle2,
          iconCls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
          accent: 'from-emerald-500 to-teal-400',
          href: '/admin/articles?status=PUBLISHED',
        },
        {
          title: 'Missing Summary',
          value: stats.missingExcerptCount ?? 0,
          sub: 'मेटा विवरण जोड़ने योग्य',
          icon: Search,
          iconCls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
          accent: 'from-amber-500 to-orange-400',
          href: '/admin/articles',
        },
        {
          title: 'SEO Records',
          value: stats.seoRowsCount ?? 0,
          sub: 'कस्टम SEO मेटाडेटा',
          icon: Zap,
          iconCls: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
          accent: 'from-indigo-500 to-blue-400',
          href: '/admin/ai/seo',
        },
      ];
    }

    if (scope === 'ceo') {
      return [
        {
          title: 'CRM Leads',
          value: stats.leadsCount ?? 0,
          sub: 'विज्ञापन व बिज़नेस लीड्स',
          icon: Briefcase,
          iconCls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
          accent: 'from-amber-500 to-orange-400',
          href: '/admin/crm',
        },
        {
          title: 'मेरे कुल व्यूज़',
          value: stats.totalViews ?? 0,
          sub: 'आपकी खबरों पर कुल रीड्स',
          icon: Eye,
          iconCls: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
          accent: 'from-indigo-500 to-blue-400',
          href: '/admin/analytics',
        },
        {
          title: 'मेरी प्रकाशित खबरें',
          value: stats.publishedArticles ?? 0,
          sub: `${stats.todayArticles ?? 0} आज · ${stats.totalArticles ?? 0} कुल`,
          icon: CheckCircle2,
          iconCls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
          accent: 'from-emerald-500 to-teal-400',
          href: '/admin/articles?status=PUBLISHED',
        },
        {
          title: 'Reels & Videos',
          value: stats.reelsCount ?? 0,
          sub: 'रील्स स्टूडियो खोलें व अपलोड करें',
          icon: Film,
          iconCls: 'bg-rose-50 text-[#D71920] dark:bg-[#D71920]/15 dark:text-rose-400',
          accent: 'from-[#D71920] to-pink-500',
          href: '/admin/reels',
        },
      ];
    }

    if (scope === 'reporter') {
      return [
        {
          title: 'मेरी प्रकाशित खबरें',
          value: stats.publishedArticles ?? 0,
          sub: `${stats.todayArticles ?? 0} आज · ${stats.totalArticles ?? 0} कुल`,
          icon: CheckCircle2,
          iconCls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
          accent: 'from-emerald-500 to-teal-400',
          href: '/admin/articles?status=PUBLISHED',
        },
        {
          title: 'मेरे कुल व्यूज़',
          value: stats.totalViews ?? 0,
          sub: 'आपकी खबरों पर कुल रीड्स',
          icon: Eye,
          iconCls: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
          accent: 'from-indigo-500 to-blue-400',
          href: '/admin/articles',
        },
        {
          title: 'रिव्यू में लंबित',
          value: stats.reviewArticles ?? 0,
          sub: `${stats.draftArticles ?? 0} ड्राफ्ट्स`,
          icon: Clock,
          iconCls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
          accent: 'from-amber-500 to-orange-400',
          href: '/admin/articles?status=IN_REVIEW',
        },
        {
          title: 'शेड्यूल्ड खबरें',
          value: stats.scheduledArticles ?? 0,
          sub: 'निर्धारित समय पर पब्लिश',
          icon: CalendarClock,
          iconCls: 'bg-rose-50 text-[#D71920] dark:bg-[#D71920]/15 dark:text-rose-400',
          accent: 'from-[#D71920] to-pink-500',
          href: '/admin/articles',
        },
      ];
    }

    const base: StatCardDef[] = [
      {
        title: 'Today Visits',
        value: stats.todayVisits ?? 0,
        sub: `${stats.todayUniqueVisitors ?? 0} यूनिक · ${stats.activeNow ?? 0} लाइव (30m)`,
        icon: TrendingUp,
        iconCls: 'bg-red-50 text-[#D71920]',
        accent: 'from-[#D71920] to-rose-500',
        href: '/admin/analytics',
      },
      {
        title: 'Article Views',
        value: stats.totalViews ?? 0,
        sub: `${stats.publishedArticles ?? 0} पब्लिश्ड · बॉट-फ्री रियल`,
        icon: Eye,
        iconCls: 'bg-emerald-50 text-emerald-600',
        accent: 'from-emerald-500 to-teal-400',
        href: '/admin/analytics',
      },
      {
        title: 'Reels Engagement',
        value: stats.reelViews ?? 0,
        sub: `${stats.reelLikes ?? 0} लाइक · ${stats.reelCommentsCount ?? 0} कमेंट`,
        icon: Film,
        iconCls: 'bg-rose-50 text-[#D71920]',
        accent: 'from-[#D71920] to-pink-500',
        href: '/admin/reels',
      },
      {
        title: 'Live Readers Now',
        value: stats.activeNow ?? 0,
        sub: `${stats.followersCount ?? 0} फॉलोअर्स · ${stats.pushSubscribersCount ?? 0} पुश`,
        icon: Radio,
        iconCls: 'bg-emerald-50 text-emerald-700',
        accent: 'from-emerald-500 to-green-400',
        href: '/admin/analytics',
      },
      {
        title: 'Subscribers & Games',
        value: stats.subscribersCount ?? 0,
        sub: `${stats.gamePlaysCount ?? 0} गेम प्ले · ${stats.webStoriesCount ?? 0} स्टोरी`,
        icon: Users,
        iconCls: 'bg-slate-100 text-[#171A21]',
        accent: 'from-slate-500 to-slate-400',
        href: '/admin/newsletters',
      },
      {
        title: 'Published News',
        value: stats.publishedArticles ?? 0,
        sub: `${stats.todayArticles ?? 0} आज · ${stats.totalArticles ?? 0} कुल`,
        icon: CheckCircle2,
        iconCls: 'bg-emerald-50 text-emerald-600',
        accent: 'from-emerald-500 to-teal-400',
        href: '/admin/articles?status=PUBLISHED',
      },
      {
        title: 'Breaking Ticker',
        value: stats.breakingActive ?? 0,
        sub: 'लाइव अलर्ट्स सक्रिय',
        icon: AlertCircle,
        iconCls: 'bg-red-50 text-red-600',
        accent: 'from-red-600 to-rose-400',
        href: '/admin/breaking-news',
      },
      {
        title: 'Pending Review',
        value: stats.reviewArticles ?? 0,
        sub: `${stats.draftArticles ?? 0} ड्राफ्ट · ${stats.pendingComments ?? 0} कमेंट`,
        icon: Clock,
        iconCls: 'bg-sky-50 text-sky-600',
        accent: 'from-sky-500 to-cyan-400',
        href: '/admin/articles?status=IN_REVIEW',
      },
    ];

    if (scope === 'executive') {
      base.splice(3, 0, {
        title: 'CRM Leads',
        value: stats.leadsCount ?? 0,
        sub: `${stats.usersCount ?? 0} कुल यूज़र्स`,
        icon: Briefcase,
        iconCls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
        accent: 'from-amber-500 to-orange-400',
        href: '/admin/crm',
      });
    }

    return base;
  }, [scope, stats]);

  const quickActions: QuickActionDef[] = React.useMemo(() => {
    switch (scope) {
      case 'moderator':
        return [
          { label: 'Comments', desc: 'मॉडरेशन कतार', href: '/admin/comments', icon: MessageSquare, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15' },
          { label: 'Articles', desc: 'प्रकाशित खबरें', href: '/admin/articles', icon: FileText, cls: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/15' },
          { label: 'My Profile', desc: 'प्रोफाइल देखें', href: '/admin/profile', icon: UserIcon, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15' },
        ];
      case 'social':
        return [
          { label: 'Reels Studio', desc: '9:16 वीडियो प्रबंधित', href: '/admin/reels', icon: Film, cls: 'text-[#D71920] bg-rose-50 dark:bg-[#D71920]/15' },
          { label: 'Web Stories', desc: 'विज़ुअल स्टोरीज़', href: '/admin/web-stories', icon: BookOpen, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15' },
          { label: 'Live Blogs', desc: 'लाइव कवरेज', href: '/admin/live-blogs', icon: Radio, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15' },
          { label: 'My Profile', desc: 'प्रोफाइल देखें', href: '/admin/profile', icon: UserIcon, cls: 'text-blue-600 bg-blue-50 dark:bg-blue-500/15' },
        ];
      case 'seo':
        return [
          { label: 'AI SEO Tool', desc: 'मेटा व कीवर्ड', href: '/admin/ai/seo', icon: Zap, cls: 'text-violet-600 bg-violet-50 dark:bg-violet-500/15' },
          { label: 'Articles', desc: 'सारांश अपडेट करें', href: '/admin/articles', icon: FileText, cls: 'text-[#D71920] bg-rose-50 dark:bg-[#D71920]/15' },
          { label: 'Categories', desc: 'श्रेणियां प्रबंधित', href: '/admin/categories', icon: FolderTree, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15' },
          { label: 'Tags', desc: 'टैग्स सूची', href: '/admin/tags', icon: Tag, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15' },
        ];
      case 'ceo':
        return [
          { label: 'नया आर्टिकल लिखें', desc: 'खबर ड्राफ्ट करें', href: '/admin/articles/new', icon: Edit, cls: 'text-[#D71920] bg-rose-50 dark:bg-[#D71920]/15' },
          { label: 'रील अपलोड', desc: '9:16 वीडियो जोड़ें', href: '/admin/reels/new', icon: Film, cls: 'text-pink-600 bg-pink-50 dark:bg-pink-500/15' },
          { label: 'वेब स्टोरी', desc: 'नई स्टोरी बनाएं', href: '/admin/web-stories/new', icon: BookOpen, cls: 'text-purple-600 bg-purple-50 dark:bg-purple-500/15' },
          { label: 'मीडिया अपलोड', desc: 'फ़ोटो व वीडियो', href: '/admin/media/upload', icon: ImageIcon, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15' },
          { label: 'Lead CRM', desc: 'बिज़नेस पाइपलाइन', href: '/admin/crm', icon: Briefcase, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15' },
          { label: 'Analytics', desc: 'ट्रैफ़िक व व्यूज़ रिपोर्ट', href: '/admin/analytics', icon: BarChart3, cls: 'text-blue-600 bg-blue-50 dark:bg-blue-500/15' },
        ];
      case 'reporter':
        return [
          { label: 'नया आर्टिकल लिखें', desc: 'खबर ड्राफ्ट करें', href: '/admin/articles/new', icon: Edit, cls: 'text-[#D71920] bg-rose-50 dark:bg-[#D71920]/15' },
          { label: 'मेरे आर्टिकल्स', desc: 'सभी स्टोरीज़ देखें', href: '/admin/articles', icon: FileText, cls: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/15' },
          { label: 'मीडिया अपलोड', desc: 'फ़ोटो जोड़ें', href: '/admin/media/upload', icon: ImageIcon, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15' },
          { label: 'रील अपलोड', desc: 'शॉर्ट वीडियो', href: '/admin/reels/new', icon: Film, cls: 'text-pink-600 bg-pink-50 dark:bg-pink-500/15' },
          { label: 'वेब स्टोरी', desc: 'नई स्टोरी बनाएं', href: '/admin/web-stories/new', icon: BookOpen, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15' },
          { label: 'मेरी प्रोफाइल', desc: 'अकाउंट सेटिंग्स', href: '/admin/profile', icon: UserIcon, cls: 'text-slate-700 bg-slate-100 dark:bg-white/10 dark:text-slate-200' },
        ];
      case 'editorial':
        return [
          { label: 'Write Article', desc: 'नया समाचार लिखें', href: '/admin/articles/new', icon: Edit, cls: 'text-[#D71920] bg-rose-50 dark:bg-[#D71920]/15' },
          { label: 'Review Queue', desc: 'लंबित खबरें जांचें', href: '/admin/articles?status=IN_REVIEW', icon: Clock, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15' },
          { label: 'Breaking News', desc: 'टिकर मैनेज करें', href: '/admin/breaking-news', icon: Zap, cls: 'text-red-600 bg-red-50 dark:bg-red-500/15' },
          { label: 'Upload Reel', desc: 'वीडियो रील जोड़ें', href: '/admin/reels/new', icon: Film, cls: 'text-pink-600 bg-pink-50 dark:bg-pink-500/15' },
          { label: 'AI Newsroom', desc: 'राइटर व SEO', href: '/admin/ai', icon: Zap, cls: 'text-violet-600 bg-violet-50 dark:bg-violet-500/15' },
          { label: 'Media Gallery', desc: 'फ़ोटो अपलोड', href: '/admin/media/upload', icon: ImageIcon, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15' },
        ];
      default:
        return [
          { label: 'Write Article', desc: 'नया समाचार लिखें', href: '/admin/articles/new', icon: Edit, cls: 'text-[#D71920] bg-rose-50 dark:bg-[#D71920]/15' },
          { label: 'Upload Reel', desc: 'वीडियो रील जोड़ें', href: '/admin/reels/new', icon: Film, cls: 'text-pink-600 bg-pink-50 dark:bg-pink-500/15' },
          { label: 'Lead CRM', desc: 'पाइपलाइन देखें', href: '/admin/crm', icon: Briefcase, cls: 'text-amber-600 bg-amber-50 dark:bg-amber-500/15' },
          { label: 'AI Newsroom', desc: 'राइटर व SEO', href: '/admin/ai', icon: Zap, cls: 'text-violet-600 bg-violet-50 dark:bg-violet-500/15' },
          { label: 'Analytics', desc: 'व्यूज़ रिपोर्ट', href: '/admin/analytics', icon: BarChart3, cls: 'text-blue-600 bg-blue-50 dark:bg-blue-500/15' },
          { label: 'Media Gallery', desc: 'फ़ोटो अपलोड', href: '/admin/media/upload', icon: ImageIcon, cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15' },
        ];
    }
  }, [scope]);

  return (
    <div className="space-y-6 pb-8">
      {/* ── Role-Specific Command Hero (Clean White + Red Liquid UI) ── */}
      <section className="relative overflow-hidden rounded-2xl bg-white/95 dark:bg-[#0D1526] backdrop-blur-xl text-[#171A21] dark:text-white p-6 sm:p-8 shadow-sm border border-slate-200/90 dark:border-[#1F2D45] border-t-2 border-t-[#D71920]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(215,25,32,0.08),transparent_70%)]"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#D71920]/8 border border-[#D71920]/20 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-[#D71920]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D71920] animate-pulse" />
              {viewer ? `${viewer.roleName} · ${meta.badge}` : 'Loading Workspace...'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#171A21] dark:text-white">
              {meta.heading}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {viewer ? `नमस्ते, ${viewer.fullName} — ` : ''}
              {meta.subtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {(scope === 'executive' || scope === 'ceo') && (
              <Link
                href="/admin/crm"
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-white/10 hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] dark:text-white text-xs sm:text-sm font-bold px-4 py-2.5 shadow-sm transition-all"
              >
                <Briefcase className="h-4 w-4 text-[#D71920]" />
                Lead CRM
              </Link>
            )}
            {scope === 'ceo' ? (
              <>
                <Link
                  href="/admin/reels/new"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-white/10 hover:border-[#D71920] hover:text-[#D71920] text-[#171A21] dark:text-white text-xs sm:text-sm font-bold px-4 py-2.5 shadow-sm transition-all"
                >
                  <Film className="h-4 w-4 text-[#D71920]" />
                  रील अपलोड
                </Link>
                <Link
                  href="/admin/articles/new"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs sm:text-sm font-bold px-5 py-2.5 transition-all"
                >
                  <Plus className="h-4 w-4" />
                  नया आर्टिकल लिखें
                </Link>
              </>
            ) : scope === 'moderator' ? (
              <Link
                href="/admin/comments"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs sm:text-sm font-bold px-5 py-2.5 transition-all"
              >
                <MessageSquare className="h-4 w-4" />
                Comments Queue
              </Link>
            ) : scope === 'social' ? (
              <Link
                href="/admin/reels"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs sm:text-sm font-bold px-5 py-2.5 transition-all"
              >
                <Film className="h-4 w-4" />
                Reels Studio
              </Link>
            ) : scope === 'seo' ? (
              <Link
                href="/admin/ai/seo"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs sm:text-sm font-bold px-5 py-2.5 transition-all"
              >
                <Search className="h-4 w-4" />
                SEO Manager
              </Link>
            ) : (
              <Link
                href="/admin/articles/new"
                className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs sm:text-sm font-bold px-5 py-2.5 transition-all"
              >
                <Plus className="h-4 w-4" />
                {scope === 'reporter' ? 'नया आर्टिकल लिखें' : 'New Article'}
              </Link>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-center gap-3 rounded-xl bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-800/60 px-4 py-3">
          <AlertCircle className="h-5 w-5 text-red-500 shrink-0" />
          <p className="text-sm font-medium text-red-700 dark:text-red-400">{error}</p>
        </div>
      )}

      {/* ── Role-Scoped KPI Cards ── */}
      <section className={`grid grid-cols-2 ${statCards.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.title}
              href={card.href}
              className="group relative overflow-hidden rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-4 sm:p-5 flex flex-col gap-2.5 shadow-sm hover:shadow-md transition-all"
            >
              <div className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${card.accent} opacity-80`} />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#727B89] dark:text-slate-400 uppercase tracking-wider truncate">
                  {card.title}
                </span>
                <div className={`p-2 rounded-lg shrink-0 ${card.iconCls}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white tabular-nums leading-none">
                {loading ? '—' : card.value.toLocaleString('en-IN')}
              </p>
              <div className="flex items-center justify-between text-[11px] text-[#727B89] group-hover:text-[#D71920] transition-colors mt-0.5">
                <span className="truncate">{card.sub}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* ── Editorial Pipeline Strip (real DB counts) ── */}
      {(scope === 'executive' || scope === 'editorial' || scope === 'ceo' || scope === 'reporter') && (
        <section className="rounded-2xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[#101A2C] dark:text-[#DEC285]">
              Editorial Pipeline
            </span>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              {(stats.missingExcerptCount ?? 0) > 0 && (
                <Link
                  href="/admin/articles"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-500/30"
                >
                  <AlertCircle className="w-3 h-3" /> {stats.missingExcerptCount} Missing Summary
                </Link>
              )}
              {(scope === 'executive' || scope === 'editorial') && (stats.pendingComments ?? 0) > 0 && (
                <Link
                  href="/admin/comments"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-[#D71920]/15 text-[#D71920] dark:text-rose-300 border border-rose-200/70 dark:border-[#D71920]/30"
                >
                  <MessageSquare className="w-3 h-3" /> {stats.pendingComments} Pending Comments
                </Link>
              )}
              {(stats.breakingActive ?? 0) > 0 && (
                <Link
                  href="/admin/breaking-news"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D71920] text-white"
                >
                  <Zap className="w-3 h-3" /> {stats.breakingActive} Live Breaking
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Drafts', val: stats.draftArticles ?? 0, href: '/admin/articles?status=DRAFT', cls: 'border-slate-200 dark:border-[#24344F] text-slate-700 dark:text-slate-200' },
              { label: 'In Review', val: stats.reviewArticles ?? 0, href: '/admin/articles?status=IN_REVIEW', cls: 'border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300' },
              { label: 'Scheduled', val: stats.scheduledArticles ?? 0, href: '/admin/articles', cls: 'border-[#C8A45D]/50 text-[#8F6F2C] dark:text-[#DEC285]' },
              { label: 'Published', val: stats.publishedArticles ?? 0, href: '/admin/articles?status=PUBLISHED', cls: 'border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300' },
            ].map((stage) => (
              <Link
                key={stage.label}
                href={stage.href}
                className={`rounded-xl border bg-[#F7F8FA] dark:bg-[#0B1220] px-3.5 py-2.5 flex items-center justify-between hover:border-[#D71920] transition-colors ${stage.cls}`}
              >
                <span className="text-[11px] font-bold">{stage.label}</span>
                <span className="text-lg font-black tabular-nums">
                  {loading ? '—' : stage.val.toLocaleString('en-IN')}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Role-Filtered Quick Launch Dock ── */}
      <section className={`grid grid-cols-2 sm:grid-cols-3 ${quickActions.length >= 6 ? 'lg:grid-cols-6' : 'lg:grid-cols-4'} gap-3`}>
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href + action.label}
              href={action.href}
              className="group rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] p-3.5 hover:border-[#D71920]/40 transition-all flex items-center gap-3"
            >
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${action.cls}`}>
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#101A2C] dark:text-white group-hover:text-[#D71920] truncate">
                  {action.label}
                </p>
                <p className="text-[10px] text-[#727B89] truncate mt-0.5">{action.desc}</p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* ── Scoped Content Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${topArticles.length > 0 || topAuthors.length > 0 ? 'lg:col-span-2' : 'lg:col-span-3'} rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] shadow-sm overflow-hidden`}>
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#E2E6ED] dark:border-[#1F2D45]">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-[#D71920]/15 flex items-center justify-center text-[#D71920]">
                <TrendingUp className="h-4 w-4" />
              </div>
              <h2 className="font-extrabold text-[#101A2C] dark:text-white text-sm sm:text-base">
                {scope === 'reporter' || scope === 'ceo' ? 'मेरी हालिया खबरें' : 'Recent Articles'}
              </h2>
            </div>
            <Link
              href="/admin/articles"
              className="text-xs text-[#D71920] font-bold hover:underline flex items-center gap-1"
            >
              सभी देखें <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-[#E2E6ED] dark:divide-[#1F2D45]">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="px-6 py-4 animate-pulse">
                  <div className="h-4 bg-slate-100 dark:bg-white/[0.06] rounded w-3/4 mb-2" />
                  <div className="h-3 bg-slate-50 dark:bg-white/[0.03] rounded w-1/2" />
                </div>
              ))
            ) : recentArticles.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Newspaper className="h-10 w-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                <p className="text-sm text-[#727B89]">
                  {scope === 'reporter' || scope === 'ceo'
                    ? 'आपने अभी तक कोई खबर नहीं लिखी है।'
                    : 'अभी कोई आर्टिकल नहीं है।'}
                </p>
                {scope !== 'moderator' && scope !== 'social' && (
                  <Link
                    href="/admin/articles/new"
                    className="mt-2 text-xs text-[#D71920] font-bold hover:underline inline-block"
                  >
                    पहला आर्टिकल बनाएं →
                  </Link>
                )}
              </div>
            ) : (
              recentArticles.map((article) => (
                <div
                  key={article.id}
                  className="px-5 sm:px-6 py-3.5 hover:bg-[#F7F8FA] dark:hover:bg-white/[0.03] transition-colors group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/admin/articles/${article.id}/edit`}
                        className="text-sm font-bold text-[#101A2C] dark:text-slate-100 group-hover:text-[#D71920] line-clamp-1"
                      >
                        {article.title}
                      </Link>
                      <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-[#727B89]">
                        <span>{article.author?.display_name || 'Khabar Cut'}</span>
                        {article.category?.name && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-[#171A21] dark:text-slate-300">
                              {article.category.name}
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Eye className="h-3 w-3" />
                          {(article.views || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                    <StatusBadge status={article.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {(topArticles.length > 0 || topAuthors.length > 0) && (
          <div className="space-y-6">
            {topArticles.length > 0 && (
              <div className="rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E6ED] dark:border-[#1F2D45]">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center text-amber-600">
                      <Flame className="h-4 w-4" />
                    </div>
                    <h2 className="font-extrabold text-[#101A2C] dark:text-white text-sm">
                      {scope === 'reporter' || scope === 'ceo' ? 'मेरी टॉप खबरें' : 'Top Stories'}
                    </h2>
                  </div>
                </div>
                <div className="divide-y divide-[#E2E6ED] dark:divide-[#1F2D45]">
                  {topArticles.map((art, idx) => {
                    const pct = Math.max(((art.views || 0) / maxTopViews) * 100, 6);
                    return (
                      <Link
                        key={art.id}
                        href={
                          scope === 'social'
                            ? `/${art.category?.slug || 'national'}/${art.slug}`
                            : `/admin/articles/${art.id}/edit`
                        }
                        className="block px-5 py-3.5 hover:bg-[#F7F8FA] dark:hover:bg-white/[0.03] space-y-2"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-6 h-6 rounded text-[11px] font-black flex items-center justify-center shrink-0 ${
                              idx === 0
                                ? 'bg-[#D71920] text-white'
                                : 'bg-slate-100 dark:bg-white/[0.08] text-[#101A2C] dark:text-slate-300'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <p className="text-xs font-bold text-[#171A21] dark:text-slate-200 line-clamp-1 flex-1">
                            {art.title}
                          </p>
                          <span className="text-[11px] font-black text-[#101A2C] dark:text-slate-300 tabular-nums shrink-0">
                            {(art.views || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#D71920]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {(scope === 'executive' || scope === 'editorial') && topAuthors.length > 0 && (
              <div className="rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E6ED] dark:border-[#1F2D45]">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center text-[#101A2C] dark:text-sky-300">
                      <Users className="h-4 w-4" />
                    </div>
                    <h2 className="font-extrabold text-[#101A2C] dark:text-white text-sm">
                      Active Team
                    </h2>
                  </div>
                  {scope === 'executive' && (
                    <Link
                      href="/admin/users"
                      className="text-xs text-[#D71920] font-bold hover:underline flex items-center gap-1"
                    >
                      Manage <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                <div className="divide-y divide-[#E2E6ED] dark:divide-[#1F2D45]">
                  {topAuthors.map((author) => (
                    <div key={author.id} className="px-5 py-3 flex items-center gap-3">
                      {author.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={author.avatar_url}
                          alt={author.full_name}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-white flex items-center justify-center text-[#C8A45D] text-xs font-black shrink-0">
                          {getInitials(author.full_name)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#101A2C] dark:text-slate-100 truncate">
                          {author.full_name}
                        </p>
                        <p className="text-[11px] font-medium text-[#727B89] truncate">
                          {author.role?.name || 'Team'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
