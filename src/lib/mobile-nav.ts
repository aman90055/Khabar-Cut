export interface MobileNavRoute {
  key: 'home' | 'trending' | 'reels' | 'stories' | 'explore';
  label: string;
  href: string;
}

/**
 * Single source of truth for the 5 main mobile tabs & full-page finger swipe order:
 * Home (/) <-> Trending (/trending) <-> Reels (/reels) <-> Stories (/web-stories) <-> Explore (/states)
 */
export const MOBILE_BOTTOM_NAV: MobileNavRoute[] = [
  { key: 'home', label: 'होम', href: '/' },
  { key: 'trending', label: 'ट्रेंडिंग', href: '/trending' },
  { key: 'reels', label: 'रील्स', href: '/reels' },
  { key: 'stories', label: 'स्टोरीज़', href: '/web-stories' },
  { key: 'explore', label: 'एक्सप्लोर', href: '/states' },
];

/**
 * Returns the exact index (0..4) ONLY for the 5 main tab root pages.
 * Sub-pages (article detail, story viewer, state detail) return -1 so
 * their own scroll/drawer gestures remain unaffected.
 */
export function getMainRouteIndex(pathname: string | null | undefined): number {
  if (!pathname) return -1;
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return MOBILE_BOTTOM_NAV.findIndex((item) => item.href === clean);
}

/**
 * Returns the active highlight index (0..4) for bottom nav highlighting,
 * including sub-routes under each section.
 */
export function getBottomNavActiveIndex(pathname: string | null | undefined): number {
  if (!pathname) return -1;
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return MOBILE_BOTTOM_NAV.findIndex((item) =>
    item.href === '/' ? clean === '/' : clean === item.href || clean.startsWith(`${item.href}/`)
  );
}
