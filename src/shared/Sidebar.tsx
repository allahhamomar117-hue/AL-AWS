import {
  FaBox,
  FaMoneyBill,
  FaUsers,
  FaClipboardList,
  FaPlus,
  FaCog,
  FaChevronRight,
  FaCubes,
  FaTimes,
  FaUserTie,
  FaHome,
  FaChartLine,
} from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useLang } from './hooks/useLang';
import { useTenant } from './contexts/tenantState';

type SidebarProps = {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
};

export default function Sidebar({
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, isArabic } = useLang();
  const { company, appSettings, membership, isDemoGuest, notifyDemoBlocked } =
    useTenant();
  const logoSrc = company?.logo_url || appSettings.logo_url || '/logo1.png';

  const [collapsed, setCollapsed] = useState(false);

  // حل مشكلة /ar/ وطريقة استخراج اللغة الحالية من الرابط
  const segments = location.pathname.split('/').filter(Boolean);
  const isDemoPath = segments[0] === 'demo';
  const currentLang = isDemoPath
    ? segments[1] === 'en' || segments[1] === 'ar'
      ? segments[1]
      : 'ar'
    : segments[0] === 'en' || segments[0] === 'ar'
      ? segments[0]
      : 'ar';
  const routePrefix = isDemoPath ? `/demo/${currentLang}` : `/${currentLang}`;

  const isActiveRoute = (path: string) => {
    const currentRoute = segments[isDemoPath ? 2 : 1] ?? '';
    return path
      ? currentRoute === path || location.pathname.includes(`/${path}`)
      : currentRoute === '';
  };

  const menu = [
    { name: t('nav.dashboard'), icon: FaHome, path: '' },
    {
      name: t('nav.customer_custody'),
      icon: FaCubes,
      path: 'customer-custody',
    },
    { name: t('nav.inventory'), icon: FaBox, path: 'inventory' },
    { name: t('nav.molds_trials'), icon: FaCubes, path: 'Molds' },
    { name: t('nav.invoices_quotes'), icon: FaClipboardList, path: 'invoices' },
    { name: t('nav.customers'), icon: FaUsers, path: 'customers' },
    { name: t('nav.expenses'), icon: FaMoneyBill, path: 'expenses' },
    { name: t('nav.statistics'), icon: FaChartLine, path: 'statistics' },
    { name: t('nav.employees_payroll'), icon: FaUserTie, path: 'employees' },
  ];

  // الطي خاص بالديسكتوب فقط — داخل درج الجوال تظهر العناوين دائماً
  const showLabels = !collapsed || mobileOpen;

  // نفس نقطة توقف md بتيلويند (48rem) — نستخدم matchMedia حتى تبقى متطابقة
  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== 'undefined' &&
      !window.matchMedia('(width >= 48rem)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(width >= 48rem)');
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
      setIsMobile(!e.matches);
      // لو انتقلنا للديسكتوب والدرج مفتوح، نغلقه حتى لا يبقى قفل التمرير شغالاً
      if (e.matches) onMobileClose?.();
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [onMobileClose]);

  // إغلاق الدرج بمفتاح Escape
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMobileClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen, onMobileClose]);

  // إغلاق الدرج بعد الانتقال لصفحة جديدة
  const go = (path: string) => {
    navigate(path ? `${routePrefix}/${path}` : routePrefix);
    onMobileClose?.();
  };

  // الرجوع للرئيسية مع الحفاظ على اللغة الحالية.
  // navigate('/') كان بيوقع على تحويل الجذر الثابت لـ /ar فيرجّع الواجهة للعربي.
  const goHome = () => {
    navigate(routePrefix);
    onMobileClose?.();
  };

  return (
    <>
      {/* طبقة تعتيم خلف الدرج على الجوال */}
      {mobileOpen && (
        <div
          onClick={onMobileClose}
          className="no-print fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-[1px] md:hidden"
          aria-hidden="true"
        />
      )}

      {/*
        الغلاف الخارجي = سياق التموضع فقط (بدون overflow) حتى لا يُقصّ زر الطي.
        التمرير انتقل للحاوية الداخلية، لأن أي عنصر فيه overflow بيقصّ
        كل شي بيطلع برّا حدوده حتى لو كان absolute.
      */}
      <div
        aria-label={t('nav.menu')}
        aria-hidden={!mobileOpen && isMobile}
        className={`
          no-print
          ${collapsed ? 'md:w-20' : 'md:w-64'}
          w-72 max-w-[85vw]
          border-e border-slate-200 bg-white text-slate-800 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100
          transition-[width,transform] duration-300
          fixed inset-y-0 inset-s-0 z-50
          ${mobileOpen ? 'translate-x-0' : 'drawer-closed'}
          md:translate-x-0 md:h-screen md:sticky md:top-0
        `}
      >
        {/* زر إغلاق الدرج — جوال فقط */}
        <button
          onClick={onMobileClose}
          aria-label={t('common.close')}
          className="
            md:hidden absolute top-4 inset-e-4 z-10 rounded-lg p-2
            text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white
          "
        >
          <FaTimes />
        </button>

        {/*
          زر الطي — ديسكتوب فقط.
          خارج حاوية التمرير، ومزاح للخارج بـ -end-4 فيظهر الدائرة كاملة.
          end = يمين بالإنجليزي / يسار بالعربي، فبيتموضع تلقائياً على الحافة
          المواجهة للمحتوى بالاتجاهين.
        */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          aria-label={t('nav.menu')}
          aria-expanded={!collapsed}
          className="
            hidden md:flex items-center justify-center
            absolute -inset-e-4 top-6 z-50
            w-8 h-8
            rounded-full border border-slate-300 bg-white text-slate-700 shadow-sm
            hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700
            transition-all duration-300 cursor-pointer
          "
        >
          <FaChevronRight
            className={`text-xs transition-transform duration-300 ${
              // السهم يشير دائماً لجهة الحركة القادمة:
              // مفرود  → يشير للخارج (جهة الطي)
              // مطوي   → يشير للداخل (جهة الفرد)
              (isArabic ? collapsed : !collapsed) ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* حاوية التمرير الداخلية */}
        <div className="flex h-full flex-col justify-between overflow-y-auto p-3">
          {/* TOP */}
          <div>
            {showLabels && (
              <button
                type="button"
                onClick={goHome}
                aria-label={t('nav.dashboard')}
                className="
                mb-3 flex min-h-14 w-full items-center justify-center rounded-lg bg-transparent px-4 py-3
                transition-colors duration-150 hover:bg-transparent
              "
              >
                <img
                  key={logoSrc}
                  src={logoSrc}
                  onError={(event) => {
                    event.currentTarget.src = '/logo1.png';
                  }}
                  alt={`${company?.name || 'AL-AWS'} Logo`}
                  className="mx-auto h-10 max-h-11 w-auto max-w-42.5 object-contain"
                />
              </button>
            )}

            {showLabels && (
              <div
                aria-hidden="true"
                className="mx-auto mb-4 h-0.5 w-3/4 rounded-full bg-linear-to-r from-transparent via-[#0044AA]/40 to-transparent"
              />
            )}

            {/* MENU */}
            <nav aria-label={t('nav.menu')} className="flex flex-col gap-1">
              {menu.map((item) => {
                const Icon = item.icon;
                const isActive = isActiveRoute(item.path);

                return (
                  <button
                    key={item.path}
                    onClick={() => go(item.path)}
                    aria-current={isActive ? 'page' : undefined}
                    title={showLabels ? '' : item.name}
                    className={`
                      group relative flex items-center
                      ${showLabels ? 'gap-3 px-3' : 'justify-center'}
                      min-h-11 border-s-4 py-2.5 rounded-lg cursor-pointer
                      transition-colors duration-150 ease-out
                      hover:bg-slate-50
                      ${
                        isActive
                          ? 'border-brand bg-brand-light font-bold text-brand dark:border-brand dark:bg-brand/20 dark:text-blue-200'
                          : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      }
                    `}
                  >
                    <Icon className="shrink-0 text-base" />

                    {showLabels && (
                      <span className="font-medium text-sm relative">
                        {item.name}
                        {isActive && (
                          <span className="sr-only">الصفحة الحالية</span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* BOTTOM */}
          <div className="flex flex-col gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
            {/* Add invoice */}
            <button
              onClick={() => {
                if (isDemoGuest) {
                  notifyDemoBlocked();
                  return;
                }
                navigate(`${routePrefix}/invoices`, {
                  state: { openInvoiceModal: true },
                });
                onMobileClose?.();
              }}
              className="
              flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand px-3 py-2.5
              text-sm font-bold text-white shadow-sm shadow-brand/20 transition-colors duration-150 hover:bg-brand-hover dark:bg-brand dark:text-white dark:hover:bg-brand-active
            "
            >
              <FaPlus />
              {showLabels && (
                <span className="ms-2">{t('nav.add_invoice')}</span>
              )}
            </button>

            {membership.role === 'SUPER_ADMIN' && (
              <button
                onClick={() => go('companies')}
                className="flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <FaUsers />
                {showLabels && <span>إدارة المعامل (Super Admin)</span>}
              </button>
            )}
            {/* Settings — صار صفحة مستقلة تحتوي الحساب والتفضيلات */}
            <button
              onClick={() => go('settings')}
              title={showLabels ? '' : t('nav.settings')}
              className={`
              flex min-h-10 items-center rounded-lg py-2 cursor-pointer
              transition-colors duration-150
              ${showLabels ? 'gap-3 px-3' : 'justify-center'}
              ${
                isActiveRoute('settings')
                  ? 'bg-brand-light font-bold text-brand dark:bg-brand/20 dark:text-blue-200'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }
            `}
            >
              <FaCog />
              {showLabels && (
                <span className="text-sm">{t('nav.settings')}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
