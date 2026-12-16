// MainLayout.tsx
import { Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { MouseEvent } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ClipboardList,
  Factory,
  House,
  Layers3,
  LogOut,
  MoreHorizontal,
  Package,
  Plus,
  ReceiptText,
  Settings,
  UserRound,
  UsersRound,
  WalletCards,
} from 'lucide-react';
import { isLang } from './i18n';
import Sidebar from './shared/Sidebar';
import { useTenant } from './shared/contexts/TenantContext';
import { useAuthUser } from './shared/hooks/useAuthUser';
import LogoutConfirmModal from './shared/components/LogoutConfirmModal';

const MainLayout = () => {
  const { lang } = useParams();
  const location = useLocation();
  const { i18n, t } = useTranslation();
  const {
    company,
    appSettings,
    membership,
    isDemoGuest,
    notifyDemoBlocked,
  } = useTenant();
  const { user, initial } = useAuthUser();
  const logoSrc = company?.logo_url || appSettings.logo_url || '/logo1.png';
  const navigate = useNavigate();
  const [demoNotice, setDemoNotice] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const routeParts = location.pathname.split('/').filter(Boolean);
  const routeOffset = routeParts[0] === 'demo' ? 2 : 1;
  const currentRoute = routeParts[routeOffset] ?? '';
  const routePrefix = routeParts[0] === 'demo'
    ? `/demo/${isLang(lang) ? lang : 'ar'}`
    : `/${isLang(lang) ? lang : 'ar'}`;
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

  useEffect(() => {
    if (isLang(lang) && lang !== i18n.language) {
      i18n.changeLanguage(lang);
    }
  }, [lang, i18n]);

  useEffect(() => {
    setProfileOpen(false);
    setMoreOpen(false);
  }, [location.pathname]);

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
      <div className="no-print hidden md:block">
        <Sidebar />
      </div>

      <div className="flex min-w-0 flex-1 flex-col bg-transparent">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/95 px-3 text-slate-900 backdrop-blur-md md:hidden">
          <button
            type="button"
            onClick={() => navigate(routePrefix)}
            aria-label={t('nav.dashboard')}
            className="flex h-10 max-w-20 shrink-0 items-center justify-center rounded-md bg-transparent p-0"
          >
            <img
              key={logoSrc}
              src={logoSrc}
              onError={(event) => {
                event.currentTarget.src = '/logo1.png';
              }}
              alt={company?.name || 'AL-AWS'}
              className="max-h-9 w-auto max-w-20 object-contain"
            />
          </button>

          <h1 className="min-w-0 flex-1 truncate px-2 text-center text-sm font-bold text-slate-800">
            {currentPageTitle}
          </h1>

          <div className="flex shrink-0 items-center gap-1" dir="ltr">
            <button
              type="button"
              onClick={() => {
                if (isDemoGuest) {
                  notifyDemoBlocked();
                  return;
                }
                navigate(`${routePrefix}/invoices`, {
                  state: { openInvoiceModal: true },
                });
              }}
              aria-label={t('nav.add_invoice')}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-brand px-2 text-xs font-bold text-white"
            >
              <Plus aria-hidden="true" size={15} />
              <span>{isEnglish ? 'Invoice' : 'فاتورة'}</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((open) => !open)}
                aria-label={isEnglish ? 'Account menu' : 'قائمة الحساب'}
                aria-expanded={profileOpen}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 p-0 text-sm font-bold text-[#0044AA]"
              >
                {initial !== '?' ? initial : <UserRound size={17} />}
              </button>
              {profileOpen && (
                <div className="absolute inset-e-0 top-11 z-50 w-56 rounded-xl border border-slate-200 bg-white p-2 text-start shadow-xl" dir={isEnglish ? 'ltr' : 'rtl'}>
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-sm font-bold text-slate-800">
                      {membership.full_name || company?.name || 'AL-AWS'}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {user?.email || company?.name || ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`${routePrefix}/settings`)}
                    className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <Settings aria-hidden="true" size={16} />
                    {t('nav.settings')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      setLogoutOpen(true);
                    }}
                    className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-sm text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut aria-hidden="true" size={16} />
                    {isEnglish ? 'Sign out' : 'تسجيل الخروج'}
                  </button>
                </div>
              )}
            </div>
          </div>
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
        <main className="relative z-10 min-w-0 flex-1 bg-transparent pb-24 md:pb-8">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label={isEnglish ? 'Primary navigation' : 'التنقل الرئيسي'}
        className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-lg backdrop-blur-md md:hidden"
      >
        {[
          { key: 'operations', label: isEnglish ? 'Operations' : 'التشغيل', path: 'customer-custody', Icon: ClipboardList },
          { key: 'inventory', label: t('nav.inventory'), path: 'inventory', Icon: Package },
          { key: 'invoices', label: t('nav.invoices'), path: 'invoices', Icon: ReceiptText },
          { key: 'molds', label: t('nav.molds_trials'), path: 'Molds', Icon: Layers3 },
        ].map(({ key, label, path, Icon }) => {
          const active = currentRoute.toLowerCase() === path.toLowerCase();
          return (
            <button
              key={key}
              type="button"
              onClick={() => navigate(`${routePrefix}/${path}`)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-none px-1 py-2 text-[10px] ${active ? 'text-[#0044AA]' : 'text-slate-500'}`}
            >
              <Icon aria-hidden="true" size={19} strokeWidth={active ? 2.5 : 2} />
              <span className="max-w-full truncate">{label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-none px-1 py-2 text-[10px] ${moreOpen ? 'text-[#0044AA]' : 'text-slate-500'}`}
        >
          <MoreHorizontal aria-hidden="true" size={20} />
          <span>{isEnglish ? 'More' : 'المزيد'}</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="no-print fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label={isEnglish ? 'Close menu' : 'إغلاق القائمة'}
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 min-h-0 rounded-none bg-slate-950/30"
          />
          <section className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-slate-200 bg-white px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300" />
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: t('nav.dashboard'), path: '', Icon: House },
                { label: t('nav.customers'), path: 'customers', Icon: UsersRound },
                { label: t('nav.expenses'), path: 'expenses', Icon: WalletCards },
                { label: t('nav.employees_payroll'), path: 'employees', Icon: UserRound },
                ...(membership.role === 'SUPER_ADMIN' ? [{ label: isEnglish ? 'Companies' : 'إدارة المعامل', path: 'companies', Icon: Factory }] : []),
                { label: t('nav.settings'), path: 'settings', Icon: Settings },
              ].map(({ label, path, Icon }) => (
                <button
                  key={path || 'dashboard'}
                  type="button"
                  onClick={() => navigate(path ? `${routePrefix}/${path}` : routePrefix)}
                  className="flex min-h-12 items-center gap-3 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Icon aria-hidden="true" size={17} className="text-[#0044AA]" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      <LogoutConfirmModal
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
      />
    </div>
  );
};

export default MainLayout;
