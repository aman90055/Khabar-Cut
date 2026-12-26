'use client';

import * as React from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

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

interface PushBellButtonProps {
  variant?: 'icon' | 'button';
  onSubscribedChange?: (subscribed: boolean) => void;
  className?: string;
}

function subscribeNoop() {
  return () => {};
}

function getPushSupportedSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function PushBellButton({
  variant = 'icon',
  onSubscribedChange,
  className = '',
}: PushBellButtonProps) {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || '';
  const supported = React.useSyncExternalStore(
    subscribeNoop,
    getPushSupportedSnapshot,
    () => false
  );
  const [subscribed, setSubscribed] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!supported) return;
    let active = true;
    navigator.serviceWorker
      .getRegistration('/')
      .then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => {
        if (active && sub) setSubscribed(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [supported]);

  if (!supported || !vapidPublicKey) {
    if (variant === 'button') {
      return (
        <span className="text-xs text-slate-400">
          {!vapidPublicKey
            ? 'VAPID keys deploy ke baad active hoga'
            : 'Is browser mein Web Push supported nahi hai'}
        </span>
      );
    }
    return null;
  }

  const handleToggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;

      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        await fetch('/api/public/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        }).catch(() => {});
        await existing.unsubscribe();
        setSubscribed(false);
        onSubscribedChange?.(false);
        toast.info('ब्रेकिंग न्यूज़ अलर्ट बंद कर दिए गए।');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error('कृपया ब्राउज़र सेटिंग्स में Notifications को Allow करें।');
        return;
      }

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
        const json = await res.json().catch(() => null);
        throw new Error(json?.error || 'Subscription save failed');
      }

      setSubscribed(true);
      onSubscribedChange?.(true);
      toast.success('ब्रेकिंग न्यूज़ अलर्ट चालू हो गए! 🔔');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'अलर्ट चालू नहीं हो सके');
    } finally {
      setBusy(false);
    }
  };

  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
          subscribed
            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
            : 'bg-[#D71920] hover:bg-[#AE1218] text-white'
        } ${className}`}
      >
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : subscribed ? (
          <Bell className="w-3.5 h-3.5" />
        ) : (
          <BellOff className="w-3.5 h-3.5" />
        )}
        {subscribed ? 'यह डिवाइस Subscribed है' : 'इस डिवाइस पर अलर्ट चालू करें'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      className={`h-9 w-9 rounded-lg flex items-center justify-center transition-colors border cursor-pointer shrink-0 ${
        subscribed
          ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
          : 'bg-[#F7F8FA] dark:bg-white/5 border-[#E2E6ED] dark:border-[#1F2D45] text-[#171A21] dark:text-slate-200 hover:bg-[#ECEFF4] dark:hover:bg-white/10'
      } ${className}`}
      aria-label={subscribed ? 'ब्रेकिंग अलर्ट बंद करें' : 'ब्रेकिंग न्यूज़ अलर्ट चालू करें'}
      title={subscribed ? 'ब्रेकिंग अलर्ट चालू हैं (बंद करने के लिए क्लिक करें)' : 'ब्रेकिंग न्यूज़ अलर्ट चालू करें'}
    >
      {busy ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Bell className={`w-4 h-4 ${subscribed ? 'fill-current' : ''}`} />
      )}
    </button>
  );
}
