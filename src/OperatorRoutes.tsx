import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import i18n, { type Lang } from './i18n';
import CustomerCustodyPage from './pages/CustomerCustodyPage';
import DeliveryNotesTab from './components/DeliveryNotesTab';
import { supabase } from './utils/supabaseClient';

import {
  readPermissions,
  type Permission,
} from '../supabase/functions/_shared/permissions';
import { useTenant } from './shared/contexts/tenantState';
import { cncTabs } from './shared/workspace';
import CncPage from './pages/CncPage';
import OperatorCatalog from './pages/OperatorCatalog';

function OperatorDeliveryNotes() {
  const [history, setHistory] = useState(false);
  const [search, setSearch] = useState('');
  return (
    <main className="mx-auto max-w-7xl space-y-4 p-4" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h1 className="text-xl font-bold">
          {history ? 'سجل التسليم' : 'إشعار تسليم'}
        </h1>
        {history && (
          <input
            type="search"
            aria-label="بحث في الإشعارات"
            placeholder="بحث في الإشعارات"
            className="rounded-lg border p-2"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        )}
        <button
          className="ui-button ui-button-primary"
          onClick={() => setHistory(!history)}
        >
          {history ? 'إشعار جديد' : 'سجل التسليم'}
        </button>
      </div>
      <DeliveryNotesTab historyOnly={history} searchTerm={search} />
    </main>
  );
}

export default function OperatorRoutes({ lang }: { lang: Lang }) {
  useEffect(() => {
    void i18n.changeLanguage(lang);
  }, [lang]);

  const { membership } = useTenant();
  const flags = readPermissions(membership.permissions);
  const pages: {
    permission: Permission;
    path: string;
    label: string;
    page: React.ReactNode;
  }[] = [
    {
      permission: 'production',
      path: 'operations',
      label: 'التشغيل',
      page: <CustomerCustodyPage key="run" />,
    },
    {
      permission: 'consignments',
      path: 'customer-custody',
      label: 'أمانات للغير',
      page: <CustomerCustodyPage key="custody" custodyOnly />,
    },
    {
      permission: 'delivery_notes',
      path: 'delivery-notes',
      label: 'إشعار تسليم',
      page: <OperatorDeliveryNotes />,
    },
    {
      permission: 'inventory_view',
      path: 'inventory',
      label: 'المستودع',
      page: <OperatorCatalog key="stock" molds={false} />,
    },
    {
      permission: 'molds',
      path: 'Molds',
      label: 'القوالب',
      page: <OperatorCatalog key="molds" molds />,
    },
    {
      permission: 'cnc',
      path: 'cnc',
      label: 'قسم CNC',
      page: (
        <>
          <nav className="flex flex-wrap justify-center gap-3 p-4">
            {cncTabs(lang === 'en').map((item) => (
              <NavLink
                end
                key={item.key}
                to={'/' + lang + '/' + item.path}
                className={({ isActive }) =>
                  isActive ? 'font-bold underline' : ''
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <CncPage />
        </>
      ),
    },
  ];
  const tabs = pages.filter((item) => flags[item.permission]);
  return (
    <div dir="rtl">
      <header className="flex flex-wrap items-center justify-center gap-2 bg-primary-900 p-2 text-white print:hidden">
        <nav className="flex flex-wrap justify-center gap-1 text-sm font-bold">
          {tabs.map(({ path, label }) => (
            <NavLink
              key={path}
              to={`/${lang}/${path}`}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 ${isActive ? 'bg-white text-primary-900' : 'hover:bg-white/10'}`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <button
          className="rounded-lg px-3 py-2 text-sm hover:bg-white/10"
          onClick={() => void supabase.auth.signOut()}
        >
          تسجيل الخروج
        </button>
      </header>
      <Routes>
        {tabs.map(({ path, page }) => (
          <Route
            key={path}
            path={`/${lang}/${path}${path === 'cnc' ? '/:tab?' : ''}`}
            element={page}
          />
        ))}
        <Route
          path="*"
          element={
            tabs.length ? (
              <Navigate to={`/${lang}/${tabs[0].path}`} replace />
            ) : (
              <p className="p-8 text-center">
                لم تُمنح صلاحية فتح أي قسم. تواصل مع مدير الشركة.
              </p>
            )
          }
        />
      </Routes>
    </div>
  );
}
