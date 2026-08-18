'use client';

import { type ReactNode, useEffect } from 'react';
import { I18nextProvider } from 'react-i18next';
import { getCurrentLanguage, setDocumentDirection, SUPPORTED_LNGS, type AppLanguage, i18next } from '@/lib/i18n';

export function LanguageProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const lang = getCurrentLanguage();
    setDocumentDirection(lang);
    i18next.changeLanguage(lang);

    i18next.on('languageChanged', (lng: string) => {
      if (SUPPORTED_LNGS.includes(lng as AppLanguage)) {
        setDocumentDirection(lng as AppLanguage);
      }
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }
  }, []);

  return (
    <I18nextProvider i18n={i18next}>
      {children}
    </I18nextProvider>
  );
}

export { useTranslation } from 'react-i18next';
export type { AppLanguage };
