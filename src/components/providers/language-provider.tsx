'use client';

import * as React from 'react';

export type SiteLanguage = 'hi' | 'en';

interface LanguageContextValue {
  lang: SiteLanguage;
  setLang: (next: SiteLanguage) => void;
  toggleLang: () => void;
}

const STORAGE_KEY = 'kc_lang';
const CHANGE_EVENT = 'kc-lang-change';

function subscribe(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function getClientSnapshot(): SiteLanguage {
  if (typeof window === 'undefined') return 'hi';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'hi') return saved;
  } catch {}
  return 'hi';
}

function getServerSnapshot(): SiteLanguage {
  return 'hi';
}

const LanguageContext = React.createContext<LanguageContextValue>({
  lang: 'hi',
  setLang: () => {},
  toggleLang: () => {},
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = React.useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);

  React.useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'en' ? 'en' : 'hi';
    }
  }, [lang]);

  const setLang = React.useCallback((next: SiteLanguage) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.cookie = `${STORAGE_KEY}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    } catch {}
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const toggleLang = React.useCallback(() => {
    setLang(getClientSnapshot() === 'hi' ? 'en' : 'hi');
  }, [setLang]);

  const value = React.useMemo(() => ({ lang, setLang, toggleLang }), [lang, setLang, toggleLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return React.useContext(LanguageContext);
}
