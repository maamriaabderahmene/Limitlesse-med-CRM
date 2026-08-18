'use client';

import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import en from '../public/locales/en/global.json';
import fr from '../public/locales/fr/global.json';
import ar from '../public/locales/ar/global.json';

const SUPPORTED_LNGS = ['en', 'fr', 'ar'] as const;
export type AppLanguage = (typeof SUPPORTED_LNGS)[number];

export const DEFAULT_LANGUAGE: AppLanguage = 'fr';

const resources = {
  en: { global: en },
  fr: { global: fr },
  ar: { global: ar },
};

const isBrowser = typeof window !== 'undefined';

void i18next
  .use(initReactI18next)
  .use(LanguageDetector)
  .init({
    resources,
    ns: ['global'],
    defaultNS: 'global',
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LNGS,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'mm-pharma-language',
      caches: ['localStorage'],
    },
  });

export function getCurrentLanguage(): AppLanguage {
  if (!isBrowser) return DEFAULT_LANGUAGE;
  const saved = localStorage.getItem('mm-pharma-language') as AppLanguage | null;
  if (saved && SUPPORTED_LNGS.includes(saved)) return saved;
  return DEFAULT_LANGUAGE;
}

export function changeLanguage(lng: AppLanguage) {
  if (!isBrowser) return;
  localStorage.setItem('mm-pharma-language', lng);
  i18next.changeLanguage(lng);
  setDocumentDirection(lng);
}

export function setDocumentDirection(lng: AppLanguage) {
  if (typeof document === 'undefined') return;
  document.documentElement.dir = lng === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;
}

export function isRTL(lng?: AppLanguage): boolean {
  return (lng ?? getCurrentLanguage()) === 'ar';
}

export { SUPPORTED_LNGS, i18next };
