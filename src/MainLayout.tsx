// MainLayout.tsx
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { MouseEvent } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaBars } from 'react-icons/fa';
import { isLang } from './i18n';
import FactoryBackground from './components/ui/FactoryBackground';
import Sidebar from './shared/Sidebar';
import { useTenant } from './shared/contexts/TenantContext';

const MainLayout = () => {
  const { lang } = useParams();
  const location = useLocation();
  const { i18n, t } = useTranslation();
  const { company, appSettings, isDemoGuest } = useTenant();
  const logoSrc = company?.logo_url || appSettings.logo_url || '/logo.png';
  const navigate = useNavigate();
  const [demoNotice, setDemoNotice] = useState(false);

  const routeParts = location.pathname.split('/').filter(Boolean);
  const routeOffset = routeParts[0] === 'demo' ? 2 : 1;
  const currentRoute = routeParts[routeOffset] ?? '';
  const isEnglish = i18n.language === 'en';
  const routeTitles: Record<string, string> = {
    Molds: t('nav.molds'),
    inventory: t('nav.inventory'),
    'customer-custody': isEnglish
      ? 'Customer custody and production'
      : 'أمانات الزبائن والتشغيل',
    expenses: t('nav.expenses'),
    statistics: isEnglish ? 'Statistics' : 'الإحصائيات',
    customers: t('nav.customers'),
    employees: isEnglish ? 'Employees and payroll' : 'الموظفون والرواتب',
    invoices: t('nav.invoices'),
    settings: t('nav.settings'),
    companies: isEnglish ? 'Companies' : 'إدارة الشركات والمعامل',
  };
  const currentPageTitle = routeTitles[currentRoute] ?? t('nav.dashboard');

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
      className="print-page-shell relative isolate flex min-h-screen bg-transparent text-slate-900 dark:bg-transparent dark:text-slate-100"
      onClickCapture={blockDemoWrite}
      onSubmitCapture={(event) => {
        if (!isDemoGuest) return;
        event.preventDefault();
        event.stopPropagation();
        window.dispatchEvent(new Event('demo-action-blocked'));
      }}
    >
      <FactoryBackground />
      <Sidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col bg-transparent">
        <header className="no-print sticky top-0 z-30 flex min-h-16 items-center gap-3 border-b border-slate-200 bg-white px-4 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label={t('nav.menu')}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FaBars className="text-base" />
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
              {currentPageTitle}
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {company?.name || 'AL AWS'}
            </p>
          </div>
          <img
            key={logoSrc}
            src={logoSrc}
            onError={(event) => {
              event.currentTarget.src = '/logo.png';
            }}
            alt={company?.name || 'AL AWS'}
            className="h-9 w-auto max-w-20 shrink-0 object-contain"
          />
        </header>

        {isDemoGuest && (
          <div className="no-print sticky top-16 z-20 flex flex-col gap-2 border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between lg:top-0">
            <p>
              أنت تتصفح النسخة التجريبية الحية (للقراءة والاستعراض فقط) — للعودة
              وتسجيل الدخول لحسابك
            </p>
            <button
              type="button"
              onClick={() => navigate(`/${isLang(lang) ? lang : 'ar'}/login`)}
              className="shrink-0 font-bold text-amber-800 underline underline-offset-2"
            >
              اضغط هنا
            </button>
          </div>
        )}
        {demoNotice && (
          <div
            role="status"
            className="no-print fixed bottom-5 left-1/2 z-100 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm"
          >
            هذه الميزة متاحة في النسخة الكاملة فقط.
          </div>
        )}

        {/* min-w-0 يمنع الجداول العريضة من تمديد الصفحة أفقياً */}
        <main className="relative z-10 min-w-0 flex-1 bg-transparent">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
