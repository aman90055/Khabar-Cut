'use client';

export function ReelsMarkIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="6" />
      <path d="M2 8.5h20" />
      <path d="M7.5 2l3 6.5" />
      <path d="M14 2l3 6.5" />
      <polygon points="10,12 10,18 15.5,15" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function readBooleanMap(storageKey: string): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = JSON.parse(window.localStorage.getItem(storageKey) || '{}');
    return raw && typeof raw === 'object' ? (raw as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function writeBooleanMap(storageKey: string, map: Record<string, boolean>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(map));
  } catch {}
}

export function getOrCreateFollowerKey(): string {
  if (typeof window === 'undefined') return 'guest-web';
  try {
    let key = window.localStorage.getItem('kc_follower_key') || '';
    if (!key) {
      key = `kcf_${Math.random().toString(36).slice(2, 12)}_${Date.now().toString(36)}`;
      window.localStorage.setItem('kc_follower_key', key);
    }
    return key;
  } catch {
    return 'guest-web';
  }
}

export const DEFAULT_REEL_FALLBACK_IMG =
  'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=900&q=80';
