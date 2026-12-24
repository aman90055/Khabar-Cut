'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '@/components/providers/language-provider';

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const CACHE_STORAGE_KEY = 'kc_tr_en_v1';
const MAX_LOCAL_CACHE = 1500;
const BATCH_SIZE = 35;

// Instant 0ms dictionary for common UI labels, categories, and Hindi month abbreviations
const INSTANT_HI_EN: Record<string, string> = {
  'मुख्य समाचार': 'Top Story',
  'प्रमुख सुर्खियाँ': 'Top Headlines',
  'ताज़ा खबरें': 'Latest News',
  'बड़ी खबरें': 'Big Stories',
  'सभी बड़ी खबरें →': 'All Top News →',
  'सभी बड़ी खबरें': 'All Top News',
  'और देखें': 'View More',
  'और पढ़ें': 'Read More',
  'सभी देखें': 'View All',
  'सभी देखें →': 'View All →',
  'खबर खोजें...': 'Search news...',
  'खबर खोजें…': 'Search news…',
  'खबर खोजें': 'Search news',
  'लाइट': 'Light',
  'डार्क': 'Dark',
  'ऑटो': 'Auto',
  'सुरक्षा': 'Security',
  'भारत': 'India',
  'देश': 'India',
  'विश्व': 'World',
  'दुनिया': 'World',
  'राजनीति': 'Politics',
  'उत्तर प्रदेश': 'Uttar Pradesh',
  'उत्तर-प्रदेश': 'Uttar Pradesh',
  'बिहार': 'Bihar',
  'झारखंड': 'Jharkhand',
  'उत्तराखंड': 'Uttarakhand',
  'मध्य प्रदेश': 'Madhya Pradesh',
  'छत्तीसगढ़': 'Chhattisgarh',
  'राजस्थान': 'Rajasthan',
  'हरियाणा': 'Haryana',
  'दिल्ली-NCR': 'Delhi-NCR',
  'बिज़नेस': 'Business',
  'व्यापार': 'Business',
  'अर्थव्यवस्था': 'Economy',
  'शिक्षा': 'Education',
  'टेक्नोलॉजी': 'Tech',
  'टेक': 'Tech',
  'तकनीक': 'Tech',
  'खेल': 'Sports',
  'क्रिकेट': 'Cricket',
  'मनोरंजन': 'Entertainment',
  'धर्म': 'Religion',
  'राशिफल': 'Horoscope',
  'ऑटोमोबाइल': 'Auto',
  'ट्रेंडिंग': 'Trending',
  'ट्रेंडिंग न्यूज़': 'Trending News',
  'फोटोज़': 'Photos',
  'वीडियो': 'Videos',
  'रील्स': 'Reels',
  'वेब स्टोरीज़': 'Web Stories',
  'लाइव ब्लॉग': 'Live Blog',
  'लाइव अपडेट्स': 'Live Updates',
  'ई-पेपर': 'E-Paper',
  'संपादकीय पसंद': "Editor's Picks",
  'फ़ीचर्ड स्टोरीज़': 'Featured Stories',
  'खास रिपोर्ट': 'Special Reports',
  'विशेष जांच': 'Special Investigation',
  'ताज़ा ब्रेकिंग अलर्ट्स': 'Latest Breaking Alerts',
  'ब्रेकिंग न्यूज़': 'Breaking News',
  'स्थानीय खबरें': 'Local News',
  'अन्य राज्य': 'More States',
  'व्यूज़': 'views',
  'होम': 'Home',
  'प्रोफ़ाइल': 'Profile',
  'लॉगिन': 'Login',
  'लॉग आउट': 'Logout',
  'सभी सेक्शन': 'All Sections',
  'मेरी लोकेशन': 'Locate Me',
  'ताज़ा रेट व मौसम': 'Live Rates & Weather',
};

const MONTH_REPLACEMENTS: Array<[RegExp, string]> = [
  [/जनवरी|जन०?|जन/g, 'Jan'],
  [/फ़रवरी|फरवरी|फ़र०?|फर०?/g, 'Feb'],
  [/मार्च/g, 'Mar'],
  [/अप्रैल|अप्रै/g, 'Apr'],
  [/मई/g, 'May'],
  [/जून/g, 'Jun'],
  [/जुलाई|जुला/g, 'Jul'],
  [/अगस्त|अग०?/g, 'Aug'],
  [/सितंबर|सितं|सित/g, 'Sep'],
  [/अक्टूबर|अक्टू|अक्ट/g, 'Oct'],
  [/नवंबर|नवं|नव/g, 'Nov'],
  [/दिसंबर|दिसं|दिस/g, 'Dec'],
];

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'OPTION']);

function shouldSkipElement(el: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    if (SKIP_TAGS.has(cur.tagName)) return true;
    if (cur.hasAttribute('data-no-translate')) return true;
    if (cur.getAttribute('contenteditable') === 'true') return true;
    cur = cur.parentElement;
  }
  return false;
}

function quickTranslate(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (INSTANT_HI_EN[trimmed]) {
    return text.replace(trimmed, INSTANT_HI_EN[trimmed]);
  }
  // Fast inline Hindi date patterns like "15 दिसं 2026"
  if (/^\d{1,2}\s+[\u0900-\u097F.]+\s+\d{4}$/.test(trimmed)) {
    let out = trimmed;
    for (const [re, rep] of MONTH_REPLACEMENTS) out = out.replace(re, rep);
    if (!DEVANAGARI_RE.test(out)) return text.replace(trimmed, out);
  }
  // "12 व्यूज़"
  if (/^[\d.,KLMCr\s]+व्यूज़$/.test(trimmed)) {
    return text.replace('व्यूज़', 'views');
  }
  return null;
}

function loadLocalCache(): Map<string, string> {
  const map = new Map<string, string>();
  if (typeof window === 'undefined') return map;
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return map;
    const obj = JSON.parse(raw) as Record<string, string>;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string') map.set(k, v);
    }
  } catch {}
  return map;
}

function persistLocalCache(cache: Map<string, string>) {
  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(cache.entries()).slice(-MAX_LOCAL_CACHE);
    const obj: Record<string, string> = {};
    for (const [k, v] of entries) obj[k] = v;
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {}
}

export function PageTranslator() {
  const { lang } = useLanguage();
  const pathname = usePathname();
  const [busy, setBusy] = React.useState(false);

  const originalTextRef = React.useRef<WeakMap<Text, string>>(new WeakMap());
  const originalAttrRef = React.useRef<WeakMap<Element, Map<string, string>>>(new WeakMap());
  const touchedNodesRef = React.useRef<Set<Text>>(new Set());
  const touchedAttrsRef = React.useRef<Set<Element>>(new Set());
  const cacheRef = React.useRef<Map<string, string> | null>(null);
  const inflightRef = React.useRef<Set<string>>(new Set());
  const abortRef = React.useRef<AbortController | null>(null);

  const restoreHindi = React.useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;

    for (const node of touchedNodesRef.current) {
      const orig = originalTextRef.current.get(node);
      if (orig !== undefined && node.nodeValue !== orig) {
        node.nodeValue = orig;
      }
    }
    touchedNodesRef.current.clear();

    for (const el of touchedAttrsRef.current) {
      const attrMap = originalAttrRef.current.get(el);
      if (!attrMap) continue;
      for (const [attr, origVal] of attrMap.entries()) {
        if (el.getAttribute(attr) !== origVal) {
          el.setAttribute(attr, origVal);
        }
      }
    }
    touchedAttrsRef.current.clear();
  }, []);

  const translatePage = React.useCallback(async () => {
    if (typeof document === 'undefined' || !document.body) return;
    if (!cacheRef.current) cacheRef.current = loadLocalCache();
    const cache = cacheRef.current;

    const textTargets: Array<{ node: Text; orig: string; key: string }> = [];
    const attrTargets: Array<{ el: Element; attr: string; orig: string; key: string }> = [];
    const missingSet = new Set<string>();

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      const parent = textNode.parentElement;
      if (parent && !shouldSkipElement(parent)) {
        const storedOrig = originalTextRef.current.get(textNode);
        const raw = storedOrig ?? textNode.nodeValue ?? '';
        const trimmed = raw.trim();
        if (trimmed && DEVANAGARI_RE.test(trimmed)) {
          if (storedOrig === undefined) {
            originalTextRef.current.set(textNode, raw);
          }
          const instant = quickTranslate(raw);
          if (instant !== null) {
            if (textNode.nodeValue !== instant) textNode.nodeValue = instant;
            touchedNodesRef.current.add(textNode);
          } else {
            const cached = cache.get(trimmed);
            if (cached) {
              const nextVal = raw.replace(trimmed, cached);
              if (textNode.nodeValue !== nextVal) textNode.nodeValue = nextVal;
              touchedNodesRef.current.add(textNode);
            } else {
              textTargets.push({ node: textNode, orig: raw, key: trimmed });
              if (!inflightRef.current.has(trimmed) && trimmed.length <= 1200) {
                missingSet.add(trimmed);
              }
            }
          }
        }
      }
      current = walker.nextNode();
    }

    // Placeholders & aria-labels on inputs/buttons
    const inputs = document.body.querySelectorAll('input[placeholder], [title]');
    for (const el of inputs) {
      if (shouldSkipElement(el)) continue;
      for (const attr of ['placeholder', 'title'] as const) {
        const val = el.getAttribute(attr);
        if (!val || !DEVANAGARI_RE.test(val)) continue;
        let map = originalAttrRef.current.get(el);
        if (!map) {
          map = new Map<string, string>();
          originalAttrRef.current.set(el, map);
        }
        const orig = map.get(attr) ?? val;
        if (!map.has(attr)) map.set(attr, orig);
        const trimmed = orig.trim();
        const instant = quickTranslate(orig);
        if (instant !== null) {
          el.setAttribute(attr, instant);
          touchedAttrsRef.current.add(el);
        } else {
          const cached = cache.get(trimmed);
          if (cached) {
            el.setAttribute(attr, cached);
            touchedAttrsRef.current.add(el);
          } else {
            attrTargets.push({ el, attr, orig, key: trimmed });
            if (!inflightRef.current.has(trimmed) && trimmed.length <= 1200) {
              missingSet.add(trimmed);
            }
          }
        }
      }
    }

    const missing = Array.from(missingSet).slice(0, 120);
    if (missing.length === 0) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);

    missing.forEach((m) => inflightRef.current.add(m));

    try {
      const batches: string[][] = [];
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        batches.push(missing.slice(i, i + BATCH_SIZE));
      }

      const applyTranslations = (dict: Record<string, string>) => {
        let added = false;
        for (const [k, v] of Object.entries(dict)) {
          if (typeof v === 'string' && v.trim()) {
            cache.set(k, v);
            added = true;
          }
        }
        if (added) persistLocalCache(cache);

        for (const item of textTargets) {
          const tr = cache.get(item.key);
          if (!tr || !item.node.isConnected) continue;
          const nextVal = item.orig.replace(item.key, tr);
          if (item.node.nodeValue !== nextVal) {
            item.node.nodeValue = nextVal;
          }
          touchedNodesRef.current.add(item.node);
        }

        for (const item of attrTargets) {
          const tr = cache.get(item.key);
          if (!tr || !item.el.isConnected) continue;
          item.el.setAttribute(item.attr, tr);
          touchedAttrsRef.current.add(item.el);
        }
      };

      await Promise.all(
        batches.map(async (batch) => {
          const res = await fetch('/api/public/translate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ target: 'en', texts: batch }),
            signal: controller.signal,
          });
          if (!res.ok) return;
          const json = (await res.json().catch(() => null)) as {
            translations?: Record<string, string>;
          } | null;
          if (json?.translations) {
            applyTranslations(json.translations);
          }
        })
      );
    } catch {
      // Ignored on abort / transient network error
    } finally {
      missing.forEach((m) => inflightRef.current.delete(m));
      if (abortRef.current === controller) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  }, []);

  React.useEffect(() => {
    if (lang === 'hi') {
      restoreHindi();
      return;
    }

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const runScan = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void translatePage();
      }, 260);
    };

    const initialTimer = setTimeout(() => {
      void translatePage();
    }, 80);

    const observer = new MutationObserver(() => {
      runScan();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      clearTimeout(initialTimer);
      if (debounceTimer) clearTimeout(debounceTimer);
      observer.disconnect();
    };
  }, [lang, pathname, restoreHindi, translatePage]);

  if (!busy || lang !== 'en') return null;

  return (
    <div
      data-no-translate
      className="no-print fixed bottom-20 lg:bottom-5 right-4 z-[9500] inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#D71920]/92 text-white text-[11px] font-bold shadow-lg border border-white/15 backdrop-blur-md pointer-events-none"
    >
      <Loader2 className="w-3 h-3 animate-spin text-[#DEC285]" />
      Translating…
    </div>
  );
}
