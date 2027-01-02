'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { signOut } from '@/features/auth/actions';
import { formatHeaderIstClock } from '@/lib/date';
import { siteConfig } from '@/config/site';
import { useLanguage } from '@/components/providers/language-provider';
import { PushBellButton } from '@/components/notifications/push-bell';
import { Portal } from '@/components/ui/portal';
import { SwipeDrawer } from '@/components/ui/swipe-drawer';
import { SwipeableTabBar, type SwipeableTabItem } from '@/components/ui/swipeable-tabs';
import { getMainRouteIndex } from '@/lib/mobile-nav';
import {
  Search, Menu, X, Bell, Tv, ChevronDown,
  TrendingUp, Globe, Zap, Mic, User, LogOut,
  Newspaper, Video, Film, BookOpen, BarChart3,
  Home, Smartphone, Hash, MapPin, Pause, Play, Mail,
  Twitter, Facebook, Youtube, Instagram, MessageCircle,
} from 'lucide-react';
import { toast } from 'sonner';

export interface BreakingHeadline {
  id: string;
  title: string;
  href: string;
}

const SOCIAL_LINKS: Array<{ key: keyof typeof siteConfig.social; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'twitter', label: 'X / Twitter', Icon: Twitter },
  { key: 'facebook', label: 'Facebook', Icon: Facebook },
  { key: 'youtube', label: 'YouTube', Icon: Youtube },
  { key: 'instagram', label: 'Instagram', Icon: Instagram },
  { key: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle },
];

function socialHref(platform: string, handle: string): string {
  if (handle.startsWith('http')) return handle;
  if (platform === 'youtube') return `https://www.youtube.com/${handle}`;
  return `https://${platform}.com/${handle.replace('@', '')}`;
}

const NAV_CATEGORIES: Array<{
  label: string;
  en: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  children?: Array<{ label: string; en: string; href: string }>;
}> = [
  { label: 'होम', en: 'Home', href: '/', icon: Home },
  {
    label: 'भारत',
    en: 'India',
    href: '/national',
    icon: Newspaper,
    children: [
      { label: 'राष्ट्रीय समाचार', en: 'National News', href: '/national' },
      { label: 'उत्तर प्रदेश', en: 'Uttar Pradesh', href: '/states/uttar-pradesh' },
      { label: 'बिहार', en: 'Bihar', href: '/states/bihar' },
      { label: 'झारखंड', en: 'Jharkhand', href: '/jharkhand' },
      { label: 'राजनीति व चुनाव', en: 'Politics', href: '/politics' },
      { label: 'सभी राज्य व ज़िले', en: 'All States', href: '/states' },
    ],
  },
  { label: 'विश्व', en: 'World', href: '/world', icon: Globe },
  { label: 'राजनीति', en: 'Politics', href: '/politics', icon: MapPin },
  { label: 'सरकारी योजना', en: 'Schemes', href: '/schemes', icon: BookOpen },
  { label: 'सुरक्षा', en: 'Security', href: '/security', icon: MapPin },
  { label: 'पर्यावरण', en: 'Environment', href: '/environment', icon: Globe },
  { label: 'उत्तर प्रदेश', en: 'Uttar Pradesh', href: '/states/uttar-pradesh', icon: MapPin },
  { label: 'बिहार', en: 'Bihar', href: '/states/bihar', icon: MapPin },
  { label: 'झारखंड', en: 'Jharkhand', href: '/jharkhand', icon: MapPin },
  { label: 'बिज़नेस', en: 'Business', href: '/business', icon: BarChart3 },
  { label: 'शिक्षा', en: 'Education', href: '/education', icon: BookOpen },
  { label: 'टेक', en: 'Tech', href: '/technology', icon: Smartphone },
  { label: 'खेल', en: 'Sports', href: '/sports', icon: Hash },
  {
    label: 'मनोरंजन',
    en: 'Entertainment',
    href: '/entertainment',
    icon: Video,
    children: [
      { label: 'मनोरंजन', en: 'Entertainment', href: '/entertainment' },
      { label: 'रील्स (Reels)', en: 'Reels', href: '/reels' },
      { label: 'वेब स्टोरीज़', en: 'Web Stories', href: '/web-stories' },
      { label: 'खेल समाचार', en: 'Sports News', href: '/sports' },
      { label: 'ट्रेंडिंग खबरें', en: 'Trending', href: '/trending' },
      { label: 'पॉपुलर गेम्स', en: 'Popular Games', href: '/games' },
    ],
  },
  {
    label: 'धर्म',
    en: 'Religion',
    href: '/religion',
    icon: BookOpen,
    children: [
      { label: 'धर्म व संस्कृति', en: 'Religion & Culture', href: '/religion' },
      { label: 'यात्रा (Travel)', en: 'Travel', href: '/travel' },
      { label: 'स्वास्थ्य (Health)', en: 'Health', href: '/health' },
      { label: 'पर्यावरण', en: 'Environment', href: '/environment' },
    ],
  },
];

const DRAWER_MENU_GROUPS: Array<{
  key: string;
  label: string;
  en: string;
  href?: string;
  highlight?: boolean;
  children?: Array<{ label: string; en: string; href: string }>;
}> = [
  {
    key: 'states',
    label: 'राज्य व शहर',
    en: 'States & Cities',
    children: [
      { label: 'उत्तर प्रदेश', en: 'Uttar Pradesh', href: '/states/uttar-pradesh' },
      { label: 'बिहार', en: 'Bihar', href: '/states/bihar' },
      { label: 'झारखंड', en: 'Jharkhand', href: '/jharkhand' },
      { label: 'सभी 28 राज्य व ज़िले', en: 'All States', href: '/states' },
    ],
  },
  {
    key: 'politics',
    label: 'देश व राजनीति',
    en: 'India & Politics',
    highlight: true,
    children: [
      { label: 'भारत', en: 'India', href: '/national' },
      { label: 'राजनीति', en: 'Politics', href: '/politics' },
      { label: 'डिफेंस', en: 'Defense', href: '/defense' },
      { label: 'कानून व कोर्ट', en: 'Legal', href: '/legal' },
    ],
  },
  {
    key: 'business',
    label: 'बिज़नेस & योजना',
    en: 'Business & Schemes',
    children: [
      { label: 'बिज़नेस', en: 'Business', href: '/business' },
      { label: 'अर्थव्यवस्था', en: 'Economy', href: '/economy' },
      { label: 'सरकारी योजनाएं', en: 'Schemes', href: '/schemes' },
      { label: 'कृषि न्यूज़', en: 'Agriculture', href: '/agriculture' },
    ],
  },
  {
    key: 'sports',
    label: 'खेल',
    en: 'Sports',
    href: '/sports',
  },
  {
    key: 'tech',
    label: 'टेक्नोलॉजी & विज्ञान',
    en: 'Tech & Science',
    children: [
      { label: 'टेक्नोलॉजी', en: 'Technology', href: '/technology' },
      { label: 'विज्ञान', en: 'Science', href: '/science' },
      { label: 'ऑटोमोबाइल', en: 'Automobile', href: '/automobile' },
      { label: 'इंफ्रास्ट्रक्चर', en: 'Infrastructure', href: '/infrastructure' },
    ],
  },
  {
    key: 'lifestyle',
    label: 'शिक्षा & लाइफस्टाइल',
    en: 'Education & Life',
    children: [
      { label: 'शिक्षा', en: 'Education', href: '/education' },
      { label: 'स्वास्थ्य', en: 'Health', href: '/health' },
      { label: 'पर्यावरण', en: 'Environment', href: '/environment' },
      { label: 'धर्म व संस्कृति', en: 'Religion', href: '/religion' },
      { label: 'यात्रा', en: 'Travel', href: '/travel' },
    ],
  },
  { key: 'world', label: 'विश्व', en: 'World', href: '/world' },
  { key: 'trending', label: 'ट्रेंडिंग', en: 'Trending', href: '/trending' },
  { key: 'reels', label: 'रील्स', en: 'Reels', href: '/reels' },
  { key: 'web-stories', label: 'वेब स्टोरीज़', en: 'Web Stories', href: '/web-stories' },
  { key: 'games', label: 'पॉपुलर गेम्स', en: 'Popular Games', href: '/games' },
  { key: 'epaper', label: 'ई-पेपर', en: 'E-Paper', href: '/epaper' },
  { key: 'live-blogs', label: 'लाइव ब्लॉग', en: 'Live Blogs', href: '/live-blogs' },
];

const MEGA_MENU_ITEMS = [
  { section: 'समाचार & राज्य', items: [
    { label: 'राष्ट्रीय (National)', href: '/national', icon: '🇮🇳' },
    { label: 'अंतरराष्ट्रीय (World)', href: '/world', icon: '🌍' },
    { label: 'राजनीति & चुनाव', href: '/politics', icon: '🏛️' },
    { label: 'ट्रेंडिंग खबरें', href: '/trending', icon: '🔥' },
    { label: 'लाइव ब्लॉग', href: '/live-blogs', icon: '📡' },
    { label: 'ई-पेपर (E-Paper)', href: '/epaper', icon: '📰' },
    { label: 'झारखंड विशेष', href: '/jharkhand', icon: '🌿' },
    { label: 'लीगल & क्राइम', href: '/legal', icon: '⚖️' },
  ]},
  { section: 'व्यापार & योजना', items: [
    { label: 'बिज़नेस', href: '/business', icon: '💼' },
    { label: 'अर्थव्यवस्था', href: '/economy', icon: '💹' },
    { label: 'शेयर बाज़ार', href: '/market', icon: '📈' },
    { label: 'सरकारी योजनाएं', href: '/schemes', icon: '📋' },
    { label: 'कृषि न्यूज़', href: '/agriculture', icon: '🌾' },
    { label: 'इंफ्रास्ट्रक्चर', href: '/infrastructure', icon: '🏗️' },
    { label: 'रेल व परिवहन', href: '/transport', icon: '🚆' },
    { label: 'ऑटोमोबाइल', href: '/automobile', icon: '🚗' },
  ]},
  { section: 'टेक, लाइफ & मीडिया', items: [
    { label: 'टेक्नोलॉजी & AI', href: '/technology', icon: '🤖' },
    { label: 'साइंस न्यूज़', href: '/science', icon: '🔬' },
    { label: 'डिफेंस न्यूज़', href: '/defense', icon: '🛡️' },
    { label: 'एजुकेशन', href: '/education', icon: '🎓' },
    { label: 'हेल्थ (Health)', href: '/health', icon: '🏥' },
    { label: 'पर्यावरण & सैर-सपाटा', href: '/travel', icon: '✈️' },
    { label: 'रील्स (Reels)', href: '/reels', icon: '🎬' },
    { label: 'वेब स्टोरीज़', href: '/web-stories', icon: '⚡' },
    { label: 'पॉपुलर गेम्स', href: '/games', icon: '🎮' },
  ]},
];

const MOBILE_QUICK_TABS: Array<{ key: string; hi: string; en: string; href: string; liveDot?: boolean }> = [
  { key: '/', hi: 'होम', en: 'Home', href: '/' },
  { key: '/trending', hi: 'ट्रेंडिंग', en: 'Trending', href: '/trending' },
  { key: '/national', hi: 'भारत', en: 'India', href: '/national' },
  { key: '/politics', hi: 'राजनीति', en: 'Politics', href: '/politics' },
  { key: '/schemes', hi: 'सरकारी योजना', en: 'Schemes', href: '/schemes' },
  { key: '/security', hi: 'सुरक्षा', en: 'Security', href: '/security' },
  { key: '/environment', hi: 'पर्यावरण', en: 'Environment', href: '/environment' },
  { key: '/states/jharkhand', hi: 'झारखंड', en: 'Jharkhand', href: '/states/jharkhand' },
  { key: '/world', hi: 'विश्व', en: 'World', href: '/world' },
  { key: '/business', hi: 'बिज़नेस', en: 'Business', href: '/business' },
  { key: '/sports', hi: 'खेल', en: 'Sports', href: '/sports' },
  { key: '/entertainment', hi: 'मनोरंजन', en: 'Entertainment', href: '/entertainment' },
  { key: '/technology', hi: 'टेक', en: 'Tech', href: '/technology' },
  { key: '/education', hi: 'शिक्षा', en: 'Education', href: '/education' },
  { key: '/religion', hi: 'धर्म', en: 'Dharma', href: '/religion' },
  { key: '/epaper', hi: 'ई-पेपर', en: 'e-Paper', href: '/epaper' },
  { key: '/live', hi: 'लाइव TV', en: 'Live TV', href: '/live', liveDot: true },
  { key: '/games', hi: 'गेम्स', en: 'Games', href: '/games' },
];

const ALWAYS_VISIBLE_HREFS = new Set([
  '/',
  '/trending',
  '/reels',
  '/epaper',
  '/live',
  '/live-blogs',
  '/states',
  '/authors',
  '/games',
  '/contact',
  '/about',
  '/advertise',
]);

export function Header({
  initialBreaking = [],
  activeNavHrefs,
}: {
  initialBreaking?: BreakingHeadline[];
  activeNavHrefs?: string[];
}) {
  const pathname = usePathname();
  const router = useRouter();

  const activeNavSet = React.useMemo(
    () => (activeNavHrefs ? new Set(activeNavHrefs.map((h) => h.toLowerCase())) : null),
    [activeNavHrefs]
  );

  const isHrefPopulated = React.useCallback(
    (href: string) => {
      if (!activeNavSet) return true;
      const clean = href.toLowerCase().split('?')[0] || '/';
      if (ALWAYS_VISIBLE_HREFS.has(clean)) return true;
      return activeNavSet.has(clean);
    },
    [activeNavSet]
  );

  const visibleNavCategories = React.useMemo(
    () =>
      NAV_CATEGORIES.map((item) => {
        if (!item.children || item.children.length === 0) {
          return isHrefPopulated(item.href) ? item : null;
        }
        const filteredChildren = item.children.filter((c) => isHrefPopulated(c.href));
        if (!isHrefPopulated(item.href) && filteredChildren.length === 0) {
          return null;
        }
        return {
          ...item,
          children: filteredChildren,
        };
      }).filter((x): x is (typeof NAV_CATEGORIES)[number] => x !== null),
    [isHrefPopulated]
  );

  const visibleMobileTabs = React.useMemo(
    () => MOBILE_QUICK_TABS.filter((t) => isHrefPopulated(t.href)),
    [isHrefPopulated]
  );

  const visibleMegaMenuItems = React.useMemo(
    () =>
      MEGA_MENU_ITEMS.map((section) => ({
        ...section,
        items: section.items.filter((i) => isHrefPopulated(i.href)),
      })).filter((s) => s.items.length > 0),
    [isHrefPopulated]
  );

  const visibleDrawerGroups = React.useMemo(
    () =>
      DRAWER_MENU_GROUPS.map((group) => {
        if (!group.children || group.children.length === 0) {
          return group.href && !isHrefPopulated(group.href) ? null : group;
        }
        const filteredChildren = group.children.filter((c) => isHrefPopulated(c.href));
        if (filteredChildren.length === 0) return null;
        return { ...group, children: filteredChildren };
      }).filter((x): x is (typeof DRAWER_MENU_GROUPS)[number] => x !== null),
    [isHrefPopulated]
  );
  const [istTime, setIstTime] = React.useState('Live Desk · IST');
  const [liveBreaking, setLiveBreaking] = React.useState<BreakingHeadline[]>(initialBreaking);
  const [tickerPaused, setTickerPaused] = React.useState(false);
  const { lang, setLang } = useLanguage();
  const [liveTrendingTags, setLiveTrendingTags] = React.useState<Array<{ title: string; slug: string; category?: { slug?: string } }>>([]);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [openDrawerKey, setOpenDrawerKey] = React.useState<string | null>('states');
  const clockOffsetRef = React.useRef<number>(0);

  React.useEffect(() => {
    let cancelled = false;
    const updateClock = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setIstTime(formatHeaderIstClock(Date.now() + clockOffsetRef.current));
    };
    const initTimer = setTimeout(updateClock, 0);
    const t = setInterval(updateClock, 30_000);

    // Defer authoritative IST server clock sync off the initial critical path
    const clockSyncTimer = setTimeout(() => {
      if (cancelled || (typeof document !== 'undefined' && document.hidden)) return;
      fetch('/api/public/live-market', { method: 'HEAD' })
        .then((r) => {
          const hdrDate = r.headers.get('date');
          if (hdrDate && !cancelled) {
            const serverMs = new Date(hdrDate).getTime();
            if (Number.isFinite(serverMs)) {
              clockOffsetRef.current = serverMs - Date.now();
              updateClock();
            }
          }
        })
        .catch(() => {});
    }, 2500);

    void Promise.resolve().then(() => {
      if (cancelled) return;
      // Avoid redundant breaking-news fetch if SSR already provided live headlines
      if (initialBreaking.length > 0) {
        try {
          sessionStorage.setItem(
            'kc_breaking_v2',
            JSON.stringify({ ts: Date.now(), items: initialBreaking })
          );
        } catch {}
        return;
      }
      try {
        const raw = sessionStorage.getItem('kc_breaking_v2');
        if (raw) {
          const parsed = JSON.parse(raw) as { ts?: number; items?: BreakingHeadline[] };
          if (parsed.ts && Date.now() - parsed.ts < 60_000 && Array.isArray(parsed.items) && parsed.items.length > 0) {
            setLiveBreaking(parsed.items);
            return;
          }
        }
      } catch {}

      fetch('/api/breaking-news')
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (cancelled) return;
          const list: BreakingHeadline[] = ((json?.data || []) as Array<{
            id?: string;
            title?: string;
            headline?: string;
            article?: { slug?: string; category?: { slug?: string } | Array<{ slug?: string }> } | null;
          }>)
            .map((item, idx) => {
              const title = (item?.title || item?.headline || '').trim();
              if (!title) return null;
              const slug = item?.article?.slug;
              const cat = Array.isArray(item?.article?.category) ? item?.article?.category[0] : item?.article?.category;
              const href = slug && !slug.includes(' ')
                ? `/${cat?.slug || 'national'}/${slug}`
                : `/search?q=${encodeURIComponent(title.slice(0, 48))}`;
              return { id: item?.id || `brk-${idx}`, title, href };
            })
            .filter((x): x is BreakingHeadline => x !== null);
          if (list.length > 0) {
            setLiveBreaking(list);
            try {
              sessionStorage.setItem('kc_breaking_v2', JSON.stringify({ ts: Date.now(), items: list }));
            } catch {}
          }
        })
        .catch(() => {});
    });

    return () => {
      cancelled = true;
      clearTimeout(initTimer);
      clearTimeout(clockSyncTimer);
      clearInterval(t);
    };
  }, [initialBreaking]);

  const handleLanguageSelect = (target: 'hi' | 'en') => {
    setLang(target);
  };
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [isListening, setIsListening] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [megaMenu, setMegaMenu] = React.useState(false);
  const [openNavDropdown, setOpenNavDropdown] = React.useState<{ key: string; left: number } | null>(null);
  const [scrolled, setScrolled] = React.useState(false);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const megaRef = React.useRef<HTMLDivElement>(null);
  const navBarRef = React.useRef<HTMLDivElement>(null);
  const notifRef = React.useRef<HTMLDivElement>(null);
  const navCloseTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [user, setUser] = React.useState<{
    id?: string;
    fullName: string;
    email?: string;
    avatarUrl?: string | null;
    role?: { name?: string; slug?: string } | null;
  } | null>(null);
  const [authDropdownOpen, setAuthDropdownOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const supabase = createClient();

    const fetchSessionUser = async (force = false) => {
      try {
        const hasSbCookie =
          typeof document !== 'undefined' && document.cookie.includes('sb-');
        if (!force && !hasSbCookie) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (!session) {
            setUser(null);
            try {
              sessionStorage.removeItem('kc_user_cache');
            } catch {}
            return;
          }
        }

        if (!force) {
          try {
            const raw = sessionStorage.getItem('kc_user_cache');
            if (raw) {
              const cached = JSON.parse(raw) as { ts?: number; user?: typeof user };
              if (cached.ts && Date.now() - cached.ts < 30_000 && cached.user) {
                setUser(cached.user);
                return;
              }
            }
          } catch {}
        }

        const res = await fetch('/api/auth/session');
        if (res.ok) {
          const json = await res.json();
          setUser(json.data || null);
          try {
            if (json.data) {
              sessionStorage.setItem(
                'kc_user_cache',
                JSON.stringify({ ts: Date.now(), user: json.data })
              );
            } else {
              sessionStorage.removeItem('kc_user_cache');
            }
          } catch {}
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      }
    };

    void fetchSessionUser(false);

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        void fetchSessionUser(true);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        try {
          sessionStorage.removeItem('kc_user_cache');
        } catch {}
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  React.useEffect(() => {
    const clickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAuthDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (navBarRef.current && !navBarRef.current.contains(e.target as Node)) {
        setOpenNavDropdown(null);
      }
    };
    document.addEventListener('mousedown', clickOutside);
    return () => {
      document.removeEventListener('mousedown', clickOutside);
      if (navCloseTimerRef.current) clearTimeout(navCloseTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {});
    }
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setUser(null);
    router.push('/');
    router.refresh();
  };

  React.useEffect(() => {
    let rafId = 0;
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const y = window.scrollY;
        const nextScrolled = y > 12;
        setScrolled((curr) => (curr === nextScrolled ? curr : nextScrolled));
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  React.useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchRef.current?.focus(), 100);
      fetch('/api/public/trending?limit=6', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (Array.isArray(json?.trending) && json.trending.length > 0) {
            setLiveTrendingTags(json.trending);
          }
        })
        .catch(() => {});
    }
  }, [searchOpen]);

  React.useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !isTyping && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        e.preventDefault();
        setSearchOpen(true);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMegaMenu(false);
        setOpenNavDropdown(null);
        setMenuOpen(false);
        setNotifOpen(false);
        setAuthDropdownOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  return (
    <>
      {/* ── Top Utility Bar (Clean White + Red) ── */}
      <div className="bg-white/95 dark:bg-[#0B1220] backdrop-blur-md text-slate-700 dark:text-slate-200 border-b border-slate-200/80 dark:border-white/10 text-[11px] font-medium py-1.5 px-4 hidden md:block no-print select-none">
        <div className="mx-auto max-w-[1440px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 overflow-x-auto scrollbar-hide">
            <span className="text-[#D71920] font-semibold tracking-wide shrink-0 tabular-nums">{istTime}</span>
            <span className="text-slate-300 dark:text-white/20">|</span>
            <Link href="/epaper" prefetch={false} className="inline-flex items-center gap-1 hover:text-[#D71920] transition-colors shrink-0">
              <Newspaper className="w-3 h-3" /> {lang === 'en' ? 'E-Paper' : 'ई-पेपर'}
            </Link>
            <span className="text-slate-300 dark:text-white/20">|</span>
            <Link href="/#newsletter" prefetch={false} className="inline-flex items-center gap-1 hover:text-[#D71920] transition-colors shrink-0">
              <Mail className="w-3 h-3" /> {lang === 'en' ? 'Newsletter' : 'न्यूज़लेटर'}
            </Link>
            <span className="hidden lg:inline text-slate-300 dark:text-white/20">|</span>
            <Link href="/reels" prefetch={false} className="hidden lg:inline hover:text-[#D71920] transition-colors shrink-0">{lang === 'en' ? 'Reels' : 'रील्स'}</Link>
            <span className="hidden lg:inline text-slate-300 dark:text-white/20">|</span>
            <Link href="/web-stories" prefetch={false} className="hidden lg:inline hover:text-[#D71920] transition-colors shrink-0">{lang === 'en' ? 'Web Stories' : 'वेब स्टोरीज़'}</Link>
            <span className="hidden lg:inline text-slate-300 dark:text-white/20">|</span>
            <Link href="/live-blogs" prefetch={false} className="hidden lg:inline-flex items-center gap-1.5 text-[#D71920] font-semibold hover:underline shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D71920] animate-pulse" />
              {lang === 'en' ? 'Live Blog' : 'लाइव ब्लॉग'}
            </Link>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5">
              {SOCIAL_LINKS.map(({ key, label, Icon }) => (
                <a
                  key={key}
                  href={socialHref(key, siteConfig.social[key])}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="w-5 h-5 rounded flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-[#D71920] transition-colors"
                >
                  <Icon className="w-3 h-3" />
                </a>
              ))}
            </div>
            <span className="text-slate-300 dark:text-white/20">|</span>
            <div data-no-translate className="inline-flex items-center rounded border border-slate-200 dark:border-white/15 overflow-hidden text-[10px] font-bold" role="group" aria-label="Language selector">
              <button
                type="button"
                onClick={() => handleLanguageSelect('hi')}
                aria-pressed={lang === 'hi'}
                className={`px-2 py-0.5 transition-colors cursor-pointer ${
                  lang === 'hi' ? 'bg-[#D71920] text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                हिं
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSelect('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-0.5 transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-[#D71920] text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Main Editorial Masthead & Navigation ── */}
      <header
        className={`sticky top-0 z-[200] w-full transition-shadow duration-200 no-print ${
          scrolled
            ? 'bg-white/95 dark:bg-[#101A2C]/95 backdrop-blur-md shadow-md border-b border-[#E2E6ED] dark:border-[#1F2D45]'
            : 'bg-white dark:bg-[#101A2C] border-b border-[#E2E6ED] dark:border-[#1F2D45]'
        }`}
      >
        <div className="mx-auto max-w-[1440px] px-2.5 sm:px-6 xl:px-10">
          <div className="flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-3">

            {/* ── Left: Hamburger Button + Logo & Brand Tagline ── */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-[#171A21] hover:border-[#D71920] hover:text-[#D71920] hover:bg-red-50/60 transition-colors cursor-pointer shrink-0"
                aria-label="Toggle menu"
                aria-expanded={menuOpen}
              >
                {menuOpen ? <X className="w-4.5 h-4.5 sm:w-5 sm:h-5" /> : <Menu className="w-4.5 h-4.5 sm:w-5 sm:h-5" />}
              </button>

              <Link href="/" className="flex items-center gap-2 shrink-0" aria-label="Khabar Cut Home">
                <img
                  src="/logo.png"
                  alt="Khabar Cut News Logo"
                  className="h-9 sm:h-12 w-auto object-contain"
                />
                <span className="hidden sm:flex flex-col leading-none border-l border-slate-200 pl-2.5">
                  <span className="text-[10px] font-extrabold tracking-[0.2em] text-[#171A21] uppercase">
                    {siteConfig.name}
                  </span>
                  <span className="text-[8.5px] font-bold tracking-[0.16em] text-[#D71920] mt-1">
                    {siteConfig.tagline}
                  </span>
                </span>
              </Link>
            </div>

            {/* ── Right Actions ── */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">

              {/* Search Trigger */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex items-center justify-center gap-2 h-8 w-8 sm:w-auto sm:h-9 sm:px-3.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 text-[12.5px] font-medium whitespace-nowrap shrink-0 hover:border-[#D71920]/40 hover:text-[#D71920] transition-colors cursor-pointer"
                aria-label="Search"
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline whitespace-nowrap">
                  {lang === 'en' ? 'Search news…' : 'खबर खोजें…'}
                </span>
                <kbd className="hidden md:inline-flex items-center text-[10px] px-1.5 py-0.5 bg-white border border-slate-200 rounded font-mono text-slate-500">
                  ⌘K
                </kbd>
              </button>

              {/* Live TV */}
              <Link
                href="/live"
                prefetch={false}
                className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#D71920] text-white text-[11px] font-black uppercase tracking-wider whitespace-nowrap shrink-0 hover:bg-[#AE1218] transition-colors"
                aria-label="Live TV"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                LIVE TV
              </Link>

              {/* Single Unified Notifications Bell (Breaking Alerts + Push Toggle inside dropdown) */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="ब्रेकिंग न्यूज़ अलर्ट्स"
                  className="flex w-8 h-8 sm:w-9 sm:h-9 rounded-lg items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-[#D71920] transition-colors relative cursor-pointer"
                >
                  <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                  {liveBreaking.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#D71920] rounded-full border border-white" />
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white border border-slate-200 rounded-xl shadow-xl p-3 z-[250] animate-slide-down">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
                      <span className="text-xs font-extrabold text-[#171A21] flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#D71920] animate-pulse" />
                        {lang === 'en' ? 'Latest Breaking Alerts' : 'ताज़ा ब्रेकिंग अलर्ट्स'}
                      </span>
                      <Link
                        href="/trending"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] font-bold text-[#D71920] hover:underline"
                      >
                        {lang === 'en' ? 'View All →' : 'सभी देखें →'}
                      </Link>
                    </div>
                    <div className="space-y-1.5 max-h-64 overflow-y-auto">
                      {liveBreaking.length === 0 ? (
                        <p className="text-xs text-slate-500 p-3 text-center">अभी कोई सक्रिय ब्रेकिंग अलर्ट नहीं है।</p>
                      ) : (
                        liveBreaking.slice(0, 5).map((item) => (
                          <Link
                            key={item.id}
                            href={item.href}
                            prefetch={false}
                            onClick={() => setNotifOpen(false)}
                            className="block p-2.5 rounded-lg bg-slate-50 hover:bg-red-50 text-xs font-semibold text-[#171A21] hover:text-[#D71920] transition-colors leading-snug"
                          >
                            {item.title}
                          </Link>
                        ))
                      )}
                    </div>
                    <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-center empty:hidden">
                      <PushBellButton variant="button" className="w-full justify-center" />
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Dropdown / Login Button */}
              <div className="relative" ref={dropdownRef}>
                {user ? (
                  <>
                    <button
                      onClick={() => setAuthDropdownOpen(!authDropdownOpen)}
                      className="flex items-center gap-1.5 focus:outline-none cursor-pointer"
                      aria-label="User menu"
                    >
                      {user.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.fullName}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full border border-gray-200 dark:border-zinc-700 object-cover"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[#D90429] text-white flex items-center justify-center font-bold text-xs shadow-sm uppercase">
                          {user.fullName.charAt(0)}
                        </div>
                      )}
                      <ChevronDown className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400 hidden sm:block" />
                    </button>

                    {authDropdownOpen && (
                      <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#0D1526] border border-gray-150 dark:border-white/5 rounded-2xl shadow-xl py-2 z-[250] animate-slide-down">
                        <div className="px-4 py-2 border-b border-gray-100 dark:border-white/5">
                          <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                            {user.fullName}
                          </p>
                          <p className="text-[11px] text-gray-400 truncate">
                            {user.email}
                          </p>
                          <span className="inline-block mt-1 text-[9px] font-black uppercase tracking-wider text-red-500 bg-red-50 dark:bg-red-950/20 px-2 py-0.5 rounded-md">
                            {user.role?.name || 'Reader'}
                          </span>
                        </div>

                        <div className="py-1">
                          {user.role?.slug !== 'reader' && (
                            <Link
                              href="/admin"
                              onClick={() => setAuthDropdownOpen(false)}
                              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 hover:text-[#D90429] transition-all"
                            >
                              <Tv className="w-4 h-4" />
                              डैशबोर्ड (Dashboard)
                            </Link>
                          )}
                          <Link
                            href="/profile"
                            onClick={() => setAuthDropdownOpen(false)}
                            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 hover:text-[#D90429] transition-all"
                          >
                            <User className="w-4 h-4" />
                            मेरी प्रोफाइल (Profile)
                          </Link>
                        </div>

                        <div className="border-t border-gray-100 dark:border-white/5 pt-1">
                          <button
                            onClick={() => { setAuthDropdownOpen(false); handleSignOut(); }}
                            className="w-full flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/10 transition-all text-left cursor-pointer"
                          >
                            <LogOut className="w-4 h-4" />
                            लॉग आउट (Logout)
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    href="/login"
                    className="flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-[11px] sm:text-xs font-black uppercase tracking-wide transition-all shadow-sm whitespace-nowrap shrink-0"
                  >
                    <User className="w-3.5 h-3.5" />
                    {lang === 'en' ? 'Login' : 'लॉगिन'}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── Mobile & Tablet Swipeable Category Tab Strip (Always crisp & unclipped) ── */}
        {(() => {
          const activeMobileTab =
            visibleMobileTabs.find((t) =>
              t.href === '/' ? pathname === '/' : pathname?.startsWith(t.href)
            )?.key || '';
          const mobileTabItems: SwipeableTabItem[] = visibleMobileTabs.map((t) => ({
            key: t.key,
            label: lang === 'en' ? t.en : t.hi,
            href: t.href,
            liveDot: t.liveDot,
          }));
          return (
            <div className="lg:hidden border-t border-slate-100 bg-white">
              <SwipeableTabBar
                items={mobileTabItems}
                activeKey={activeMobileTab}
                variant="compact"
                ariaLabel={lang === 'en' ? 'Quick news sections' : 'मुख्य समाचार सेक्शन'}
                listClassName="px-3 py-2"
                prefetchLinks={false}
              />
            </div>
          );
        })()}

        {/* ── Dedicated Editorial Navigation Bar (Core Sections + Angle Dropdowns + Mega Menu) ── */}
        <nav
          aria-label="Primary Editorial Navigation"
          className="hidden lg:block border-t border-slate-200 bg-white"
        >
          <div
            ref={navBarRef}
            onMouseLeave={() => {
              if (navCloseTimerRef.current) clearTimeout(navCloseTimerRef.current);
              navCloseTimerRef.current = setTimeout(() => setOpenNavDropdown(null), 160);
            }}
            onMouseEnter={() => {
              if (navCloseTimerRef.current) clearTimeout(navCloseTimerRef.current);
            }}
            className="relative mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-10 flex items-center justify-between h-11 gap-2"
          >
            <div className="flex items-center gap-0.5 xl:gap-1 overflow-x-auto scrollbar-hide min-w-0">
              {visibleNavCategories.map((item) => {
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const isOpen = openNavDropdown?.key === item.href;
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname?.startsWith(item.href) ||
                      Boolean(item.children?.some((c) => pathname?.startsWith(c.href)));

                const openForTarget = (el: HTMLElement) => {
                  if (!hasChildren) {
                    setOpenNavDropdown(null);
                    return;
                  }
                  if (navCloseTimerRef.current) clearTimeout(navCloseTimerRef.current);
                  const navRect = navBarRef.current?.getBoundingClientRect();
                  const elRect = el.getBoundingClientRect();
                  const rawLeft = navRect ? elRect.left - navRect.left : 0;
                  const maxLeft = navRect ? Math.max(12, navRect.width - 236) : rawLeft;
                  setMegaMenu(false);
                  setOpenNavDropdown({
                    key: item.href,
                    left: Math.min(Math.max(8, rawLeft), maxLeft),
                  });
                };

                if (!hasChildren) {
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={false}
                      onMouseEnter={() => setOpenNavDropdown(null)}
                      className={`relative px-2 xl:px-2.5 py-2.5 text-[12px] xl:text-[12.5px] font-bold whitespace-nowrap transition-colors ${
                        active ? 'text-[#D71920]' : 'text-[#171A21] hover:text-[#D71920]'
                      }`}
                    >
                      {lang === 'en' ? item.en : item.label}
                      {active && (
                        <span className="absolute bottom-0 left-2 right-2 h-[2.5px] bg-[#D71920]" />
                      )}
                    </Link>
                  );
                }

                return (
                  <button
                    key={item.href}
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    onMouseEnter={(e) => openForTarget(e.currentTarget)}
                    onClick={(e) => {
                      if (isOpen) {
                        setOpenNavDropdown(null);
                      } else {
                        openForTarget(e.currentTarget);
                      }
                    }}
                    className={`relative inline-flex items-center gap-1 px-2 xl:px-2.5 py-2.5 text-[12px] xl:text-[12.5px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      active || isOpen ? 'text-[#D71920]' : 'text-[#171A21] hover:text-[#D71920]'
                    }`}
                  >
                    <span>{lang === 'en' ? item.en : item.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#D71920]' : 'text-slate-400'
                      }`}
                    />
                    {active && (
                      <span className="absolute bottom-0 left-2 right-2 h-[2.5px] bg-[#D71920]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Category Dropdown Panel (White + Red Liquid UI) */}
            {openNavDropdown && (() => {
              const activeGroup = visibleNavCategories.find((c) => c.href === openNavDropdown.key);
              if (!activeGroup?.children) return null;
              return (
                <div
                  role="menu"
                  style={{ left: `${openNavDropdown.left}px` }}
                  onMouseEnter={() => {
                    if (navCloseTimerRef.current) clearTimeout(navCloseTimerRef.current);
                  }}
                  className="absolute top-full mt-1 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-[260] animate-slide-down"
                >
                  <div className="px-3.5 py-1.5 mb-1 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#D71920]">
                      {lang === 'en' ? activeGroup.en : activeGroup.label}
                    </span>
                    {isHrefPopulated(activeGroup.href) && (
                      <Link
                        href={activeGroup.href}
                        prefetch={false}
                        onClick={() => setOpenNavDropdown(null)}
                        className="text-[10px] font-bold text-slate-500 hover:text-[#D71920]"
                      >
                        {lang === 'en' ? 'View all →' : 'सभी →'}
                      </Link>
                    )}
                  </div>
                  {activeGroup.children.map((sub) => {
                    const subActive = pathname === sub.href;
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        prefetch={false}
                        role="menuitem"
                        onClick={() => setOpenNavDropdown(null)}
                        className={`flex items-center justify-between px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                          subActive
                            ? 'bg-red-50 text-[#D71920]'
                            : 'text-[#171A21] hover:bg-red-50/70 hover:text-[#D71920]'
                        }`}
                      >
                        <span>{lang === 'en' ? sub.en : sub.label}</span>
                      </Link>
                    );
                  })}
                </div>
              );
            })()}

            {/* More Dropdown */}
            <div className="relative shrink-0" ref={megaRef}>
              <button
                type="button"
                onClick={() => {
                  setOpenNavDropdown(null);
                  setMegaMenu(!megaMenu);
                }}
                onBlur={(e) => { if (!megaRef.current?.contains(e.relatedTarget as Node)) setMegaMenu(false); }}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-bold whitespace-nowrap text-slate-600 hover:text-[#D71920] rounded-lg transition-colors cursor-pointer"
              >
                {lang === 'en' ? 'All Sections' : 'सभी सेक्शन'}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${megaMenu ? 'rotate-180' : ''}`} />
              </button>

              {megaMenu && (
                <div className="absolute top-full right-0 mt-1.5 w-[660px] bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl shadow-2xl p-6 z-[250] animate-slide-down">
                  <div className="grid grid-cols-3 gap-6">
                    {visibleMegaMenuItems.map((section) => (
                      <div key={section.section}>
                        <h3 className="text-[10px] font-black uppercase tracking-[0.12em] text-[#727B89] dark:text-[#C8A45D] mb-3">
                          {section.section}
                        </h3>
                        <div className="space-y-0.5">
                          {section.items.map((item) => (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setMegaMenu(false)}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[13px] font-medium text-[#171A21] dark:text-slate-200 hover:bg-[#F7F8FA] dark:hover:bg-white/5 hover:text-[#D71920] transition-colors"
                            >
                              <span className="text-sm">{item.icon}</span>
                              {item.label}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>

        {/* ── Swipeable Slide-Over Accordion Drawer (Desktop & Mobile — Clean White + Red UI) ── */}
        <SwipeDrawer
          open={menuOpen}
          onOpen={() => setMenuOpen(true)}
          onClose={() => setMenuOpen(false)}
          width={340}
          ariaLabel="All sections menu"
          enableEdgeOpen
          fullScreenOpen={getMainRouteIndex(pathname) <= 0}
          showEdgeHandle
          edgeHandleClassName=""
          zIndexClassName="z-[9100]"
        >
          {/* Drawer Header — Centered Cinematic Brand Emblem (White + Red Liquid UI) */}
          <div className="relative flex flex-col items-center justify-center px-5 pt-6 pb-4 border-b border-slate-200/80 bg-white bg-[radial-gradient(ellipse_80%_90%_at_50%_0%,rgba(215,25,32,0.09),transparent_72%)] shrink-0 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#D71920] to-transparent"
            />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full border border-slate-200/90 bg-white/90 backdrop-blur-sm flex items-center justify-center text-[#171A21] hover:border-[#D71920] hover:text-[#D71920] hover:bg-red-50 transition-colors cursor-pointer touch-manipulation shadow-xs"
            >
              <X className="w-4 h-4" />
            </button>

            <Link
              href="/"
              onClick={() => setMenuOpen(false)}
              className="group flex flex-col items-center text-center focus:outline-none"
            >
              <div className="relative flex items-center justify-center w-[72px] h-[72px] rounded-full bg-white p-1.5 border border-red-100 ring-4 ring-[#D71920]/10 shadow-[0_10px_28px_-10px_rgba(215,25,32,0.38)] transition-transform duration-300 group-hover:scale-105">
                <img
                  src="/logo.png"
                  alt="Khabar Cut News Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="mt-2.5 text-[15px] font-black tracking-[0.14em] uppercase text-[#171A21] leading-none">
                {lang === 'en' ? 'Khabar Cut' : 'खबर कट'}
              </span>
              <span className="mt-1.5 inline-flex items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#D71920]">
                <span className="w-4 h-[1px] bg-[#D71920]/40" />
                {lang === 'en' ? 'Fast • Factual • Fearless' : 'सत्य • तेज़ • निष्पक्ष'}
                <span className="w-4 h-[1px] bg-[#D71920]/40" />
              </span>
            </Link>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4">
            <div className="divide-y divide-slate-200/80 rounded-2xl border border-slate-200/80 overflow-hidden bg-white">
              {visibleDrawerGroups.map((group) => {
                const hasChildren = Boolean(group.children && group.children.length > 0);
                const isExpanded = openDrawerKey === group.key;
                const label = lang === 'en' ? group.en : group.label;

                if (!hasChildren && group.href) {
                  const active = pathname === group.href;
                  return (
                    <Link
                      key={group.key}
                      href={group.href}
                      prefetch={false}
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center justify-between px-4 py-3.5 text-sm font-extrabold transition-colors touch-manipulation active:scale-[0.99] ${
                        active
                          ? 'text-[#D71920] bg-red-50/70'
                          : 'text-[#171A21] hover:text-[#D71920] hover:bg-slate-50'
                      }`}
                    >
                      <span>{label}</span>
                    </Link>
                  );
                }

                return (
                  <div key={group.key} className="bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenDrawerKey(isExpanded ? null : group.key)}
                      aria-expanded={isExpanded}
                      className={`w-full flex items-center justify-between px-4 py-3.5 text-sm font-extrabold transition-colors cursor-pointer touch-manipulation ${
                        isExpanded || group.highlight
                          ? 'text-[#D71920]'
                          : 'text-[#171A21] hover:text-[#D71920]'
                      }`}
                    >
                      <span>{label}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180 text-[#D71920]' : 'text-slate-500'
                        }`}
                      />
                    </button>
                    {isExpanded && group.children && (
                      <div className="bg-slate-50/70 border-t border-slate-100 py-1">
                        {group.children.map((sub) => {
                          const subActive = pathname === sub.href;
                          return (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              prefetch={false}
                              onClick={() => setMenuOpen(false)}
                              className={`flex items-center justify-between pl-7 pr-4 py-2.5 text-[13px] font-bold transition-colors touch-manipulation ${
                                subActive
                                  ? 'text-[#D71920]'
                                  : 'text-slate-700 hover:text-[#D71920]'
                              }`}
                            >
                              <span>{lang === 'en' ? sub.en : sub.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5 pt-1">
              {/* Language Toggle */}
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                  {lang === 'en' ? 'Language' : 'भाषा (Language)'}
                </span>
                <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => handleLanguageSelect('hi')}
                    aria-pressed={lang === 'hi'}
                    className={`px-3 py-1 cursor-pointer touch-manipulation ${
                      lang === 'hi' ? 'bg-[#D71920] text-white' : 'bg-white text-slate-700'
                    }`}
                  >
                    हिंदी
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageSelect('en')}
                    aria-pressed={lang === 'en'}
                    className={`px-3 py-1 cursor-pointer touch-manipulation ${
                      lang === 'en' ? 'bg-[#D71920] text-white' : 'bg-white text-slate-700'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>
              <Link
                href="/live"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-2 py-3 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white font-bold text-sm shadow-sm transition-colors touch-manipulation active:scale-[0.99]"
              >
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                {lang === 'en' ? 'Watch LIVE TV' : 'LIVE TV देखें'}
              </Link>
              <p className="text-center text-[10px] font-medium text-slate-400">
                {lang === 'en' ? 'Swipe left to close drawer' : 'बंद करने के लिए बाएँ स्वाइप करें'}
              </p>
            </div>
          </div>
        </SwipeDrawer>
      </header>

      {/* ── Accessible Admin-Managed Breaking News Ticker ── */}
      {liveBreaking.length > 0 && (
        <div
          role="region"
          aria-label="Breaking News Ticker"
          className="bg-[#D71920] text-white h-9 flex items-center overflow-hidden relative z-40 no-print"
        >
          <div className="flex items-center gap-0 h-full shrink-0">
            <div className="flex items-center gap-1.5 bg-white text-[#D71920] h-full px-2.5 sm:px-4 text-[10px] sm:text-[10.5px] font-black uppercase tracking-[0.08em] sm:tracking-[0.12em] select-none whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D71920] animate-pulse shrink-0" />
              <span className="sm:hidden">{lang === 'en' ? 'Breaking' : 'ब्रेकिंग'}</span>
              <span className="hidden sm:inline">{lang === 'en' ? 'Breaking News' : 'ब्रेकिंग न्यूज़'}</span>
            </div>
            <div className="w-0 h-0 border-t-[18px] border-b-[18px] border-l-[9px] border-t-transparent border-b-transparent border-l-white shrink-0" />
          </div>

          <div className="relative flex-1 overflow-hidden h-full flex items-center pl-2">
            <div className={`animate-marquee select-none ${tickerPaused ? 'ticker-paused' : ''}`}>
              {[...liveBreaking, ...liveBreaking].map((item, idx) => (
                <Link
                  key={`${item.id}-${idx}`}
                  href={item.href}
                  prefetch={false}
                  className="text-[12.5px] font-semibold hover:underline whitespace-nowrap mr-14 inline-flex items-center gap-3"
                >
                  <span>{item.title}</span>
                  <span className="text-white/50 text-[10px]" aria-hidden="true">•</span>
                </Link>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTickerPaused((p) => !p)}
            aria-pressed={tickerPaused}
            aria-label={tickerPaused ? 'ब्रेकिंग न्यूज़ टिकर चलाएं' : 'ब्रेकिंग न्यूज़ टिकर रोकें'}
            title={tickerPaused ? 'Play ticker' : 'Pause ticker'}
            className="h-full px-3 bg-[#AE1218] hover:bg-[#D71920] text-white transition-colors flex items-center justify-center shrink-0 border-l border-white/15 cursor-pointer"
          >
            {tickerPaused ? <Play className="w-3.5 h-3.5 fill-white" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}

      {/* ── Search Overlay ── */}
      {searchOpen && (
        <Portal lockScroll onEscape={() => setSearchOpen(false)}>
          <div
            className="fixed inset-0 z-[9000] bg-slate-900/40 backdrop-blur-md flex items-start justify-center pt-[12vh] sm:pt-[15vh] px-4 overflow-y-auto"
            onClick={() => setSearchOpen(false)}
          >
          <div
            className="w-full max-w-2xl animate-slide-down"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Search Box */}
            <div className="bg-white dark:bg-[#0D1526] rounded-2xl shadow-2xl border border-gray-100 dark:border-[#1E293B] overflow-hidden">
              <form onSubmit={handleSearch}>
                <div className="flex items-center px-5 py-4 gap-3">
                  <Search className="w-5 h-5 text-gray-400 shrink-0" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="खबर खोजें... (Search news)"
                    className="flex-1 bg-transparent text-base font-medium text-gray-900 dark:text-white placeholder-gray-400 outline-none"
                    autoComplete="off"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const SpeechRec =
                          (window as unknown as {
                            SpeechRecognition?: new () => {
                              lang: string;
                              interimResults: boolean;
                              onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
                              onerror: (() => void) | null;
                              onend: (() => void) | null;
                              start: () => void;
                            };
                            webkitSpeechRecognition?: new () => {
                              lang: string;
                              interimResults: boolean;
                              onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
                              onerror: (() => void) | null;
                              onend: (() => void) | null;
                              start: () => void;
                            };
                          }).SpeechRecognition ||
                          (window as unknown as {
                            webkitSpeechRecognition?: new () => {
                              lang: string;
                              interimResults: boolean;
                              onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
                              onerror: (() => void) | null;
                              onend: (() => void) | null;
                              start: () => void;
                            };
                          }).webkitSpeechRecognition;

                        if (!SpeechRec) {
                          toast.info('इस ब्राउज़र में वॉइस सर्च उपलब्ध नहीं है — कृपया टाइप करें');
                          return;
                        }
                        try {
                          const rec = new SpeechRec();
                          rec.lang = 'hi-IN';
                          rec.interimResults = false;
                          setIsListening(true);
                          rec.onresult = (ev) => {
                            const text = ev.results?.[0]?.[0]?.transcript || '';
                            if (text) {
                              setSearchQuery(text);
                              router.push(`/search?q=${encodeURIComponent(text.trim())}`);
                              setSearchOpen(false);
                            }
                            setIsListening(false);
                          };
                          rec.onerror = () => {
                            setIsListening(false);
                            toast.error('माइक से आवाज़ सुनने में समस्या आई');
                          };
                          rec.onend = () => setIsListening(false);
                          rec.start();
                        } catch {
                          setIsListening(false);
                        }
                      }}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                        isListening
                          ? 'bg-[#D90429] text-white animate-pulse'
                          : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-white/10'
                      }`}
                      title="वॉइस सर्च (Voice search)"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => setSearchOpen(false)} className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10 transition-all">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </form>

              {/* Live Trending Searches */}
              <div className="border-t border-gray-100 dark:border-[#1E293B] px-5 py-4 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#D90429]" />
                  लाइव ट्रेंडिंग खबरें & खोज
                </p>
                {liveTrendingTags.length > 0 && (
                  <div className="space-y-1.5">
                    {liveTrendingTags.slice(0, 3).map((item) => (
                      <Link
                        key={item.slug}
                        href={`/${item.category?.slug || 'national'}/${item.slug}`}
                        prefetch={false}
                        onClick={() => setSearchOpen(false)}
                        className="block px-3 py-1.5 rounded-lg bg-red-50/60 dark:bg-white/5 text-xs font-bold text-gray-800 dark:text-gray-200 hover:text-[#D90429] truncate"
                      >
                        🔥 {item.title}
                      </Link>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {['परिसीमन 2026', 'ISRO NGLV', 'RBI MPC', 'गोल्ड रेट', 'झारखंड', 'शेयर बाजार'].map((tag) => (
                    <button
                      key={tag}
                      onClick={() => { setSearchQuery(tag); searchRef.current?.focus(); }}
                      className="px-3 py-1.5 text-xs font-semibold bg-gray-50 dark:bg-white/5 text-gray-600 dark:text-gray-400 rounded-full border border-gray-200 dark:border-gray-700 hover:border-red-300 hover:text-[#D90429] hover:bg-red-50 dark:hover:bg-red-950/20 transition-all"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Links */}
              <div className="border-t border-gray-100 dark:border-[#1E293B] px-5 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    त्वरित लिंक
                  </p>
                  <kbd className="text-[10px] text-gray-400 px-1.5 py-0.5 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-gray-700 rounded font-mono">
                    ESC बंद करें
                  </kbd>
                </div>
                <div className="flex gap-3 mt-2">
                  {[
                    { label: 'ब्रेकिंग न्यूज़', href: '/national', icon: Zap },
                    { label: 'रील्स (Reels)', href: '/reels', icon: Film },
                    { label: 'वेब स्टोरीज़', href: '/web-stories', icon: Zap },
                  ].map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-50 dark:bg-white/5 text-xs font-semibold text-gray-600 dark:text-gray-400 hover:text-[#D90429] hover:bg-red-50 dark:hover:bg-red-950/20 transition-all"
                    >
                      <link.icon className="w-3.5 h-3.5" />
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
          </div>
        </Portal>
      )}
    </>
  );
}
