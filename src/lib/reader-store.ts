export interface ReaderArticleItem {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  categoryName?: string | null;
  imageUrl?: string | null;
  publishedAt?: string | null;
  readingTime?: number | null;
  timestamp: number;
}

const BOOKMARKS_KEY = 'kc_saved_articles_v1';
const HISTORY_KEY = 'kc_reading_history_v1';
const PREFS_KEY = 'kc_reader_prefs_v1';
export const READER_STORE_EVENT = 'kc-reader-store-updated';

const MAX_BOOKMARKS = 60;
const MAX_HISTORY = 24;

export interface ReaderPrefs {
  preferredState?: string;
  fontSizeStep?: number;
}

function emitUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(READER_STORE_EVENT));
  }
}

function safeReadList(key: string): ReaderArticleItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x) => x && typeof x.id === 'string' && typeof x.slug === 'string')
      : [];
  } catch {
    return [];
  }
}

function safeWriteList(key: string, items: ReaderArticleItem[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    emitUpdate();
  } catch {
    // Ignore storage quota errors
  }
}

export function getLocalBookmarks(): ReaderArticleItem[] {
  return safeReadList(BOOKMARKS_KEY);
}

export function isLocallyBookmarked(articleId: string): boolean {
  return getLocalBookmarks().some((a) => a.id === articleId);
}

export function toggleLocalBookmark(
  item: Omit<ReaderArticleItem, 'timestamp'>
): { saved: boolean; list: ReaderArticleItem[] } {
  const existing = getLocalBookmarks();
  const exists = existing.some((a) => a.id === item.id);
  const next = exists
    ? existing.filter((a) => a.id !== item.id)
    : [{ ...item, timestamp: Date.now() }, ...existing].slice(0, MAX_BOOKMARKS);
  safeWriteList(BOOKMARKS_KEY, next);
  return { saved: !exists, list: next };
}

export function removeLocalBookmark(articleId: string): ReaderArticleItem[] {
  const next = getLocalBookmarks().filter((a) => a.id !== articleId);
  safeWriteList(BOOKMARKS_KEY, next);
  return next;
}

export function getLocalHistory(): ReaderArticleItem[] {
  return safeReadList(HISTORY_KEY);
}

export function recordLocalHistory(item: Omit<ReaderArticleItem, 'timestamp'>): void {
  const existing = getLocalHistory().filter((a) => a.id !== item.id);
  const next = [{ ...item, timestamp: Date.now() }, ...existing].slice(0, MAX_HISTORY);
  safeWriteList(HISTORY_KEY, next);
}

export function clearLocalHistory(): void {
  safeWriteList(HISTORY_KEY, []);
}

export function getReaderPrefs(): ReaderPrefs {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as ReaderPrefs) : {};
  } catch {
    return {};
  }
}

export function saveReaderPrefs(patch: Partial<ReaderPrefs>): ReaderPrefs {
  const next = { ...getReaderPrefs(), ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      emitUpdate();
    } catch {}
  }
  return next;
}
