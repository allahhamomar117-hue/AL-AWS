import {
  BarChart3,
  ClipboardList,
  Factory,
  Layers3,
  Package,
  Plus,
  ReceiptText,
  Settings,
  UserRound,
  UsersRound,
  WalletCards,
  Wrench,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLang } from './hooks/useLang';
import { useTenant } from './contexts/tenantState';

export default function TopNavbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, isArabic } = useLang();
  const { company, appSettings, membership, isDemoGuest, notifyDemoBlocked } =
    useTenant();
  const logoSrc = company?.logo_url || appSettings.logo_url || '/logo1.png';
  const segments = location.pathname.split('/').filter(Boolean);
  const isDemoPath = segments[0] === 'demo';
  const currentLang = isDemoPath
    ? segments[1] === 'en' || segments[1] === 'ar'
      ? segments[1]
      : 'ar'
    : segments[0] === 'en' || segments[0] === 'ar'
      ? segments[0]
      : 'ar';
  const routePrefix = isDemoPath
    ? `/demo/${currentLang}`
    : `/${currentLang}`;
  const currentRoute = (segments[isDemoPath ? 2 : 1] ?? '').toLowerCase();
  const menu = [
    {
      label: t('nav.customer_custody'),
      path: 'operations',
      Icon: ClipboardList,
    },
    { label: t('nav.inventory'), path: 'inventory', Icon: Package },
    { label: t('nav.molds_trials'), path: 'Molds', Icon: Layers3 },
    {
      label: t('nav.mold_work_orders'),
      path: 'mold-work-orders',
      Icon: Wrench,
      enabled: false,
    },
    { label: t('nav.customers'), path: 'customers', Icon: UsersRound },
    { label: t('nav.expenses'), path: 'expenses', Icon: WalletCards },
    { label: t('nav.statistics'), path: 'statistics', Icon: BarChart3 },
    {
      label: t('nav.employees_payroll'),
      path: 'employees',
      Icon: UserRound,
    },
    { label: t('nav.invoices'), path: 'invoices', Icon: ReceiptText },
  ];

  return (
    <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 text-slate-900 shadow-sm backdrop-blur print:hidden">
      <Link
        to={routePrefix}
        aria-label={t('nav.dashboard')}
        className="flex shrink-0 items-center gap-2"
      >
        <img
          key={logoSrc}
          src={logoSrc}
          onError={(event) => {
            event.currentTarget.src = '/logo1.png';
          }}
          alt={company?.name || 'AL AWS'}
          className="h-9 w-auto max-w-12 object-contain"
        />
        <span className="hidden text-sm font-bold text-slate-800 lg:inline">
          AL AWS
        </span>
      </Link>

      <nav
        aria-label={t('nav.menu')}
        className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto whitespace-nowrap"
      >
        {menu
          .filter(({ enabled }) => enabled !== false)
          .map(({ label, path, Icon }) => {
            const active =
              currentRoute === path.toLowerCase() ||
              (path === 'operations' && currentRoute === 'customer-custody');

            return (
              <Link
                key={path}
                to={`${routePrefix}/${path}`}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-100 ${
                  active
                    ? 'border-blue-200/70 bg-blue-50 font-bold text-blue-700'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon aria-hidden="true" size={17} />
                <span>{label}</span>
              </Link>
            );
          })}
      </nav>

      <div className="flex shrink-0 items-center gap-1.5">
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
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-hover"
        >
          <Plus aria-hidden="true" size={17} />
          <span className="whitespace-nowrap">{t('nav.add_invoice')}</span>
        </button>

        {membership.role === 'SUPER_ADMIN' && (
          <button
            type="button"
            onClick={() => navigate(`${routePrefix}/companies`)}
            aria-label={isArabic ? 'إدارة المعامل' : 'Manage companies'}
            title={isArabic ? 'إدارة المعامل' : 'Manage companies'}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <Factory aria-hidden="true" size={18} />
          </button>
        )}

        <button
          type="button"
          onClick={() => navigate(`${routePrefix}/settings`)}
          aria-label={t('nav.settings')}
          title={t('nav.settings')}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <Settings aria-hidden="true" size={18} />
        </button>
      </div>
    </header>
  );
}