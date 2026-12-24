import { displayLocale } from './utils/format';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import ar from './locales/ar.json';
import en from './locales/en.json';

export const SUPPORTED_LANGS = ['ar', 'en'] as const;
export type Lang = (typeof SUPPORTED_LANGS)[number];

export const isLang = (value: string | null | undefined): value is Lang =>
  !!value && (SUPPORTED_LANGS as readonly string[]).includes(value);

/**
 * اللغة الأولية: من الرابط أولاً (حتى لا ترتد الواجهة بعد التحميل)،
 * ثم من آخر اختيار محفوظ، وإلا العربية.
 */
const detectInitialLang = (): Lang => {
  const parts = window.location.pathname.split('/').filter(Boolean);
  const fromPath = parts[0] === 'demo' ? parts[1] : parts[0];
  if (isLang(fromPath)) return fromPath;

  try {
    const stored = localStorage.getItem('lang');
    if (isLang(stored)) return stored;
  } catch {
    return 'ar';
  }

  return 'ar';
};

/** ضبط اتجاه الصفحة ولغتها على عنصر <html> — أساس دعم RTL. */
export const applyDirection = (lang: Lang) => {
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = displayLocale(lang === 'ar');
  document.documentElement.dir = dir;
  try {
    localStorage.setItem('lang', lang);
  } catch {
    // The current document still uses the selected language.
  }
};

const initialLang = detectInitialLang();

i18n.use(initReactI18next).init({
  resources: {
    ar: { translation: ar },
    en: { translation: en },
  },
  lng: initialLang,
  fallbackLng: 'ar',
  interpolation: {
    escapeValue: false,
  },
});

applyDirection(initialLang);

// أي تغيير للغة يعيد ضبط الاتجاه تلقائياً
i18n.on('languageChanged', (lng) => {
  if (isLang(lng)) applyDirection(lng);
});

export default i18n;
