// MainLayout.tsx
import { Outlet, useNavigate, useParams } from 'react-router-dom';
import type { MouseEvent } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaBars } from 'react-icons/fa';
import { isLang } from './i18n';
import Sidebar from './shared/Sidebar';
import { useTenant } from './shared/contexts/TenantContext';

const MainLayout = () => {
  const { lang } = useParams();
  const { i18n, t } = useTranslation();
  const { company, appSettings, isDemoGuest } = useTenant();
  const logoSrc = company?.logo_url || appSettings.logo_url || '/logo.png';
  const navigate = useNavigate();
  const [demoNotice, setDemoNotice] = useState(false);

  // درج الجوال — مغلق افتراضياً
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (isLang(lang) && lang !== i18n.language) {
      i18n.changeLanguage(lang);
    }
  }, [lang, i18n]);

  // منع تمرير الصفحة خلف الدرج وهو مفتوح
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!isDemoGuest) return;
    const showNotice = () => {
      setDemoNotice(true);
      window.setTimeout(() => setDemoNotice(false), 3500);
    };
    window.addEventListener('demo-action-blocked', showNotice);
    return () => window.removeEventListener('demo-action-blocked', showNotice);
  }, [isDemoGuest]);

  const blockDemoWrite = (event: MouseEvent<HTMLElement>) => {
    if (!isDemoGuest) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button');
    if (!button) return;
    const label = `${button.textContent ?? ''} ${button.title} ${button.getAttribute('aria-label') ?? ''}`;
    if (
      /إضافة|حفظ|تعديل|حذف|مسح|تأكيد|add|save|edit|delete|update|create/i.test(
        label
      )
    ) {
      event.preventDefault();
      event.stopPropagation();
      window.dispatchEvent(new Event('demo-action-blocked'));
    }
  };

  return (
    // الاتجاه يأتي من <html dir> — لا حاجة لـ flex-row-reverse
    <div
      className="flex min-h-screen bg-background dark:bg-primary-900"
      onClickCapture={blockDemoWrite}
      onSubmitCapture={(event) => {
        if (!isDemoGuest) return;
        event.preventDefault();
        event.stopPropagation();
        window.dispatchEvent(new Event('demo-action-blocked'));
      }}
    >
      <Sidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      <div className="flex flex-col flex-1 min-w-0">
        {/* شريط علوي للجوال فقط */}
        <header
          className="
            lg:hidden sticky top-0 z-30
            flex items-center gap-3 px-4 h-14
            bg-primary-600 dark:bg-primary-800 text-surface
            shadow-md
          "
        >
          <button
            onClick={() => setMobileOpen(true)}
            aria-label={t('nav.menu')}
            className="p-2 -ms-2 rounded-lg hover:bg-primaryDark transition cursor-pointer"
          >
            <FaBars className="text-xl" />
          </button>

          <img
            key={logoSrc}
            src={logoSrc}
            onError={(event) => {
              event.currentTarget.src = '/logo.png';
            }}
            alt={company?.name || 'AL AWS'}
            className="h-12 w-auto max-w-[160px] rounded-xl bg-white/95 px-3 py-1.5 object-contain"
          />
          <span className="max-w-[55vw] truncate text-sm font-bold">
            {company?.name || 'AL AWS'}
          </span>
        </header>

        {isDemoGuest && (
          <div className="sticky top-14 z-20 flex flex-col gap-2 border-b border-primary-100 bg-primary-50 px-4 py-3 text-sm text-primary-800 sm:flex-row sm:items-center sm:justify-between lg:top-0">
            <p>
              وضع المعاينة المباشرة (Demo Mode) — أنت تتصفح النظام بدون تسجيل
              دخول؛ التعديل والحذف معطّلان لحماية بيانات العرض
            </p>
            <button
              type="button"
              onClick={() => navigate(`/${isLang(lang) ? lang : 'ar'}/login`)}
              className="shrink-0 font-bold text-primary-700 underline underline-offset-2"
            >
              تسجيل الدخول بحساب شركة
            </button>
          </div>
        )}
        {demoNotice && (
          <div
            role="status"
            className="fixed bottom-5 left-1/2 z-[100] -translate-x-1/2 rounded-lg bg-primary-800 px-4 py-3 text-sm font-bold text-white shadow-xl"
          >
            هذه الميزة متاحة في النسخة الكاملة فقط.
          </div>
        )}

        {/* min-w-0 يمنع الجداول العريضة من تمديد الصفحة أفقياً */}
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
