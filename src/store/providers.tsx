'use client';

import * as React from 'react';
import { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';
import { NavigationProgress } from '@/components/layout/navigation-progress';
import { LanguageProvider } from '@/components/providers/language-provider';

const TOASTER_PATH_PREFIXES = [
  '/admin',
  '/login',
  '/register',
  '/forgot-password',
  '/set-password',
  '/auth',
  '/profile',
];

function ScopedToaster() {
  const pathname = usePathname();
  const enabled = Boolean(
    pathname && TOASTER_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  );
  if (!enabled) return null;
  return <Toaster position="top-right" richColors />;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            gcTime: 5 * 60 * 1000, // 5 minutes
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="light" forcedTheme="light" enableSystem={false} disableTransitionOnChange>
        <LanguageProvider>
          <Suspense fallback={null}>
            <NavigationProgress />
          </Suspense>
          {children}
          <Suspense fallback={null}>
            <ScopedToaster />
          </Suspense>
        </LanguageProvider>
      </ThemeProvider>
      {process.env.NODE_ENV === 'development' && (
        <ReactQueryDevtools initialIsOpen={false} />
      )}
    </QueryClientProvider>
  );
}
