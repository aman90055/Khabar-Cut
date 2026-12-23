'use client';

import * as React from 'react';
import { BellRing, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';

const DISMISS_KEY = 'kc_push_prompt_dismissed_v1';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const SHOW_DELAY_MS = 10_000;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function detectDeviceType(): string {
  const ua = navigator.userAgent.toLowerCase();
  if (/tablet|ipad/.test(ua)) return 'tablet';
  if (/mobile|android|iphone/.test(ua)) return 'mobile';
  return 'desktop';
}

function detectBrowser(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('Chrome/')) return 'Chrome';
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  return 'Browser';
}

export function PushOptInPrompt() {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || '';
  const [visible, setVisible] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!vapidPublicKey) return;
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      return;
    }
    if (Notification.permission !== 'default') return;

    try {
      const raw = window.localStorage.getItem(DISMISS_KEY);
      if (raw) {
        const ts = Number(raw);
        if (Number.isFinite(ts) && Date.now() - ts < DISMISS_TTL_MS) {
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => {
      if (Notification.permission === 'default') {
        setVisible(true);
      }
    }, SHOW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [vapidPublicKey]);

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  };

  const handleEnable = async () => {
    if (busy || !vapidPublicKey) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        dismiss();
        toast.info('आप कभी भी हेडर के 🔔 आइकन से अलर्ट चालू कर सकते हैं।');
        return;
      }

      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const subJson = sub.toJSON();
      const res = await fetch('/api/public/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          p256dh: subJson.keys?.p256dh || '',
          auth: subJson.keys?.auth || '',
          deviceType: detectDeviceType(),
          browser: detectBrowser(),
        }),
      });

      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(json?.error || 'Subscription save failed');
      }

      setVisible(false);
      toast.success('ब्रेकिंग न्यूज़ अलर्ट चालू हो गए! 🔔');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'अलर्ट चालू नहीं हो सके');
      dismiss();
    } finally {
      setBusy(false);
    }
  };

  if (!visible) return null;

  return (
    <div
      className="fixed left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm bottom-[124px] lg:bottom-5 z-40 rounded-2xl border border-slate-200/90 dark:border-[#1F2D45] bg-white/95 dark:bg-[#101A2C]/95 backdrop-blur-md shadow-2xl p-4"
      role="dialog"
      aria-label="ब्रेकिंग न्यूज़ अलर्ट"
    >
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-[#D71920]/10 text-[#D71920] flex items-center justify-center shrink-0">
          <BellRing className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold text-[#101A2C] dark:text-white leading-snug">
            ब्रेकिंग न्यूज़ अलर्ट पाएँ?
          </p>
          <p className="text-[11.5px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
            सबसे तेज़ व सटीक बड़ी खबरों का तुरंत नोटिफिकेशन पाएं। आप कभी भी बंद कर सकते हैं।
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={handleEnable}
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#D71920] hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              हाँ, चालू करें
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer transition-colors"
            >
              अभी नहीं
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="बंद करें"
          className="h-7 w-7 rounded-lg inline-flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
