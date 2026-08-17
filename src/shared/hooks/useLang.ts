import { useCallback } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isLang, type Lang } from '../../i18n';

/**
 * مصدر واحد للغة والاتجاه وتبديل اللغة.
 *
 * ملاحظة: التبديل يستبدل أول مقطع بالمسار فقط (وليس أي "/ar" بأي مكان)،
 * لأن المعرفات بالروابط ممكن تحتوي نفس الأحرف.
 */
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

  const isArabic = lang === 'ar';
  const dir = isArabic ? 'rtl' : 'ltr';

  const changeLang = useCallback(
    (next: Lang) => {
      if (next === lang) return;

      const segments = location.pathname.split('/').filter(Boolean);
      if (isLang(segments[0])) {
        segments[0] = next;
      } else {
        segments.unshift(next);
      }

      i18n.changeLanguage(next);
      navigate(`/${segments.join('/')}${location.search}`, { replace: true });
    },
    [lang, location.pathname, location.search, i18n, navigate]
  );

  const toggleLang = useCallback(
    () => changeLang(isArabic ? 'en' : 'ar'),
    [changeLang, isArabic]
  );

  return { lang, isArabic, dir, changeLang, toggleLang, t };
};
