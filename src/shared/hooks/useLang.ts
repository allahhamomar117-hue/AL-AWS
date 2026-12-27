import { useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isLang, type Lang } from '../../i18n';

/** Preserve the demo prefix and identifiers when changing language. */
export const useLang = () => {
  const { lang: langParam } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { i18n, t } = useTranslation();

  const lang: Lang = isLang(langParam)
    ? langParam
    : isLang(i18n.language)
      ? (i18n.language as Lang)
      : 'ar';

  const isDemoPath = /^\/demo(?:\/|$)/.test(location.pathname);
  const routePrefix = (isDemoPath ? '/demo/' : '/') + lang;
  const isArabic = lang === 'ar';
  const dir = isArabic ? 'rtl' : 'ltr';
  const tr = (arabic: string, english: string) =>
    isArabic ? arabic : english;

  const changeLang = useCallback(
    (next: Lang) => {
      if (next === lang) return;

      const segments = location.pathname.split('/').filter(Boolean);
      const index = isDemoPath ? 1 : 0;
      segments.splice(index, isLang(segments[index]) ? 1 : 0, next);

      i18n.changeLanguage(next);
      navigate(`/${segments.join('/')}${location.search}${location.hash}`, {
        replace: true,
      });
    },
    [
      lang,
      isDemoPath,
      location.pathname,
      location.search,
      location.hash,
      i18n,
      navigate,
    ]
  );

  const toggleLang = useCallback(
    () => changeLang(isArabic ? 'en' : 'ar'),
    [changeLang, isArabic]
  );

  return { routePrefix, lang, isArabic, dir, changeLang, toggleLang, t, tr };
};
