'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider } from 'next-auth/react';
import { useState, type ReactNode } from 'react';
import { ThemeProvider } from '@/app/src/theme';
import { AppSnackbar } from '@/app/src/components/ui';
import { SplashScreen } from '@/components/ui/SplashScreen';
import { LanguageProvider } from '@/components/LanguageProvider';

export default function Providers({ children }: { children: ReactNode }) {
  // Splash screen shows on EVERY browser refresh (no localStorage suppression)
  const [showSplash, setShowSplash] = useState(true);
  
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            retry: 1,
          },
        },
      })
  );

  return (
    <ThemeProvider>
      <SessionProvider>
        <QueryClientProvider client={queryClient}>
          <LanguageProvider>
            {/* Splash screen - shows every refresh, no localStorage */}
            {showSplash && (
              <SplashScreen 
                minDuration={1500} 
                onComplete={() => setShowSplash(false)} 
              />
            )}
            {children}
            <AppSnackbar />
          </LanguageProvider>
        </QueryClientProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}
