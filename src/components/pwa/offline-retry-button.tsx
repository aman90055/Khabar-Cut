'use client';

import * as React from 'react';
import { RefreshCw } from 'lucide-react';

export function OfflineRetryButton() {
  const [checking, setChecking] = React.useState(false);

  React.useEffect(() => {
    const handleOnline = () => {
      window.location.href = '/';
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  const handleRetry = () => {
    setChecking(true);
    window.location.reload();
  };

  return (
    <button
      type="button"
      onClick={handleRetry}
      disabled={checking}
      className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#D90429] to-[#B00320] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-red-900/25 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-70"
    >
      <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
      <span>{checking ? 'कनेक्ट हो रहा है...' : 'पुनः प्रयास करें (Retry)'}</span>
    </button>
  );
}
