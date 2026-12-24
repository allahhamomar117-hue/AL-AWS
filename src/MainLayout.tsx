// MainLayout.tsx
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import type { MouseEvent } from 'react';
import { Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList,
  BarChart3,
  Factory,
  Layers3,
  Package,
  ReceiptText,
  Settings,
  UserRound,
  UsersRound,
  WalletCards,
  Wrench,
} from 'lucide-react';
import { isLang } from './i18n';
import PageSkeleton from './shared/components/PageSkeleton';
import TopNavbar from './shared/TopNavbar';
import CompanyBrand from './shared/CompanyBrand';
import { useTenant } from './shared/contexts/tenantState';
import WorkspaceSwitcher from './shared/WorkspaceSwitcher';
import { cncTabs, rememberWorkspace, savedWorkspace } from './shared/workspace';

const MainLayout = () => {
  const { lang } = useParams();
  const location = useLocation();
  const { i18n, t } = useTranslation();
  const { membership, isDemoGuest } = useTenant();
  const navigate = useNavigate();
  const [demoNotice, setDemoNotice] = useState(false);

  const routeParts = location.pathname.split('/').filter(Boolean);
  const routeOffset = routeParts[0] === 'demo' ? 2 : 1;
  const currentRoute = (routeParts[routeOffset] ?? '').toLowerCase();
  const routePrefix =
    routeParts[0] === 'demo'
      ? `/demo/${isLang(lang) ? lang : 'ar'}`
      : `/${isLang(lang) ? lang : 'ar'}`;
  const isEnglish = i18n.language === 'en';
  const sharedPage = ['settings', 'companies', 'admin', 'company-settings'].includes(
    currentRoute
  );
  const isCnc =
    currentRoute === 'cnc' || (sharedPage && savedWorkspace() === 'cnc');
  const workspace = isCnc ? 'cnc' : 'plastic';
  const activePath =
    currentRoute === 'cnc'
      ? routeParts.slice(routeOffset, routeOffset + 2).join('/').toLowerCase()
      : currentRoute;
  const tabs = cncTabs(isEnglish);

  useEffect(() => {
    rememberWorkspace(workspace);
  }, [workspace]);

  const routeTitles: Record<string, string> = {
    cnc: tabs.find(({ path }) => path === activePath)?.label ?? tabs[0].label,
    molds: t('nav.molds'),
    'mold-work-orders': t('nav.mold_work_orders'),
    operations: isEnglish ? 'Operations' : 'التشغيل',
    inventory: t('nav.inventory'),
    'customer-custody': isEnglish ? 'Operations' : 'التشغيل',
    expenses: t('nav.expenses'),
    statistics: isEnglish ? 'Statistics' : 'الإحصائيات',
    customers: t('nav.customers'),
    employees: t('nav.employees_payroll'),
    invoices: t('nav.invoices'),
    settings: t('nav.settings'),
    admin: isEnglish ? 'Companies' : 'الشركات',
    companies: isEnglish ? 'Companies' : 'الشركات',
  };
  const currentPageTitle =
    routeTitles[currentRoute] ?? (isEnglish ? 'Dashboard' : 'الرئيسية');

  useEffect(() => {
    if (isLang(lang) && lang !== i18n.language) {
      i18n.changeLanguage(lang);
    }
  }, [lang, i18n]);

  useEffect(() => {
    if (!isDemoGuest) return;
    let timer: number | undefined;
    const showNotice = () => {
      setDemoNotice(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setDemoNotice(false), 3500);
    };
    window.addEventListener('demo-action-blocked', showNotice);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('demo-action-blocked', showNotice);
    };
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
      className="print-page-shell relative isolate flex min-h-screen flex-col bg-transparent text-slate-900 dark:bg-transparent dark:text-slate-100"
      onClickCapture={blockDemoWrite}
      onSubmitCapture={(event) => {
        if (!isDemoGuest) return;
        event.preventDefault();
        event.stopPropagation();
        window.dispatchEvent(new Event('demo-action-blocked'));
      }}
    >
      <div className="no-print sticky top-0 z-40 hidden md:flex print:hidden">
        <TopNavbar workspace={workspace} activePath={activePath} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col bg-transparent">
        <header className="no-print sticky top-0 z-30 flex min-h-14 items-center justify-between border-b border-slate-200/80 bg-white/95 px-3 text-slate-900 backdrop-blur-md md:hidden">
          <Link
            to={isCnc ? routePrefix + '/cnc' : routePrefix}
            aria-label={t('nav.dashboard')}
            className="flex h-10 max-w-20 shrink-0 cursor-pointer items-center justify-center rounded-md bg-transparent p-0"
          >
            <CompanyBrand
              imageClassName="max-h-9 w-auto max-w-20 object-contain rounded-md dark:bg-white"
              fallbackClassName="flex max-w-20 flex-col items-center justify-center gap-0.5 text-center text-[11px] font-bold leading-tight text-slate-600"
              iconSize={19}
            />
          </Link>

          <h1 className="min-w-0 flex-1 truncate px-2 text-center text-sm font-bold text-slate-800">
            {currentPageTitle}
          </h1>

          <div className="flex shrink-0 items-center gap-1" dir="ltr">
            {membership.role === 'SUPER_ADMIN' && (
              <button
                type="button"
                onClick={() => navigate(`${routePrefix}/companies`)}
                aria-label={isEnglish ? 'Manage companies' : 'إدارة المعامل'}
                title={isEnglish ? 'Manage companies' : 'إدارة المعامل'}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 p-0 text-[#0044AA]"
              >
                <Factory aria-hidden="true" size={17} />
              </button>
            )}
            <WorkspaceSwitcher workspace={workspace} />
            <button
              type="button"
              onClick={() => navigate(`${routePrefix}/settings`)}
              aria-label={t('nav.settings')}
              title={t('nav.settings')}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 p-0 text-sm font-bold text-[#0044AA]"
            >
              <Settings aria-hidden="true" size={17} />
            </button>
          </div>
        </header>

        {isDemoGuest && (
          <div className="no-print relative z-20 flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-950 sm:text-sm">
            <p>{isEnglish ? 'Read-only demo' : 'نسخة تجريبية للقراءة فقط'}</p>
            <button
              type="button"
              onClick={() => navigate(`/${isLang(lang) ? lang : 'ar'}/login`)}
              className="shrink-0 font-bold text-amber-800 underline underline-offset-2"
            >
              {isEnglish ? 'Sign in' : 'تسجيل الدخول'}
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
        <main className="relative z-10 min-w-0 flex-1 overflow-x-hidden bg-transparent pb-24 md:pb-6">
          <div
            key={location.pathname}
            className="mx-auto w-full max-w-360 px-3 py-4 sm:px-6 sm:py-6 print:mx-0 print:max-w-none print:px-0 print:py-0"
          >
            <Suspense fallback={<PageSkeleton variant="cards" />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      <nav
        aria-label={isEnglish ? 'Primary navigation' : 'التنقل الرئيسي'}
        className="no-print no-scrollbar fixed bottom-0 inset-x-0 z-40 flex items-center gap-1 overflow-x-auto border-t border-slate-200 bg-white/95 px-2 py-1.5 pb-[calc(env(safe-area-inset-bottom)+0.375rem)] shadow-lg backdrop-blur-md md:hidden"
      >
        {(isCnc ? tabs : [
          {
            key: 'operations',
            label: isEnglish ? 'Operations' : 'التشغيل',
            path: 'operations',
            Icon: ClipboardList,
          },
          {
            key: 'inventory',
            label: t('nav.inventory'),
            path: 'inventory',
            Icon: Package,
          },
          {
            key: 'molds',
            label: t('nav.molds_trials'),
            path: 'Molds',
            Icon: Layers3,
          },
          {
            key: 'mold-work-orders',
            label: t('nav.mold_work_orders'),
            path: 'mold-work-orders',
            Icon: Wrench,
            enabled: false,
          },
          {
            key: 'customers',
            label: t('nav.customers'),
            path: 'customers',
            Icon: UsersRound,
          },
          {
            key: 'expenses',
            label: t('nav.expenses'),
            path: 'expenses',
            Icon: WalletCards,
          },
          {
            key: 'statistics',
            label: t('nav.statistics'),
            path: 'statistics',
            Icon: BarChart3,
          },
          {
            key: 'employees',
            label: t('nav.employees_payroll'),
            path: 'employees',
            Icon: UserRound,
          },
          ...(membership.role === 'SUPER_ADMIN'
            ? [
                {
                  key: 'admin',
                  label: isEnglish ? 'Companies' : 'إدارة المعامل',
                  path: 'admin',
                  Icon: Factory,
                },
              ]
            : []),
          {
            key: 'invoices',
            label: t('nav.invoices'),
            path: 'invoices',
            Icon: ReceiptText,
          },
        ])
          .filter((item) => !('enabled' in item) || item.enabled !== false)
          .map(({ key, label, path, Icon }) => {
            const active =
              activePath === path.toLowerCase() ||
              (path === 'operations' && currentRoute === 'customer-custody') ||
              (path === 'admin' && currentRoute === 'companies');
            return (
              <button
                key={key}
                type="button"
                onClick={() => navigate(`${routePrefix}/${path}`)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 min-w-17.5 shrink-0 flex-col items-center justify-center gap-1 rounded-none px-2 py-2 text-[11px] ${active ? 'bg-blue-50 text-blue-800' : 'text-slate-600'}`}
              >
                <Icon
                  aria-hidden="true"
                  size={19}
                  strokeWidth={active ? 2.5 : 2}
                />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
      </nav>
    </div>
  );
};

export default MainLayout;
