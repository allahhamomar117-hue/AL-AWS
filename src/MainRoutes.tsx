import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import i18n, { isLang, type Lang } from './i18n';
import MainLayout from './MainLayout';
import { useTenant } from './shared/contexts/tenantState';
import PageLoader from './components/ui/PageLoader';
import { savedWorkspace } from './shared/workspace';

const CncPage = lazy(() => import('./pages/CncPage'));
const Dashboard = lazy(() => import('./pages/Dashboard/Dashboard'));
const Inventory = lazy(() => import('./pages/Inventory/inventory'));
const InventoryProductDetailsPage = lazy(
  () => import('./pages/Inventory/ProductDetailsPage')
);
const StockItemDetailsPage = lazy(
  () => import('./pages/Inventory/StockItemDetailsPage')
);
const Expenses = lazy(() => import('./pages/Expenses/Expenses'));
const Statistics = lazy(() => import('./pages/Statistics/Statistics'));
const MoldsDashboard = lazy(() => import('./pages/Molds/MoldsDashboard'));
const MoldWorkOrdersPage = lazy(
  () => import('./pages/Molds/MoldWorkOrdersTab')
);
const CustomersPage = lazy(() => import('./pages/Customers/CustomersPage'));
const InvoicesPage = lazy(() => import('./pages/Invoices/InvoicesPage'));
const InvoiceViewPage = lazy(() => import('./pages/Invoices/InvoiceViewPage'));
const TemplateDetails = lazy(() => import('./pages/Molds/TemplateDetails'));
const CustomerDetailsPage = lazy(
  () => import('./pages/Customers/CustomerDetailsPage')
);
const EmployeesPage = lazy(() => import('./pages/EmployeesPage'));
const CompaniesPage = lazy(() => import('./pages/Settings/CompaniesPage'));
const CompanySettingsPage = lazy(
  () => import('./pages/Settings/CompanySettingsPage')
);
const CustomerCustodyPage = lazy(() => import('./pages/CustomerCustodyPage'));
const Login = lazy(() => import('./pages/Temp/Login'));
const OperatorRoutes = lazy(() => import('./OperatorRoutes'));

/**
 * اللغة المستخدمة عند فتح الجذر "/":
 * من i18n الحالية (وهي أصلاً بتقرأ آخر اختيار محفوظ)، وإلا العربية.
 */
const resolveLang = (): Lang => (isLang(i18n.language) ? i18n.language : 'ar');

const MainRoutes = () => {
  const { company, appSettings, membership } = useTenant();
  const location = useLocation();
  if (membership.role === 'OPERATOR') {
    const lang = location.pathname.split('/')[1];
    return (
      <Suspense fallback={<PageLoader company={company} />}>
        <OperatorRoutes lang={isLang(lang) ? lang : resolveLang()} />
      </Suspense>
    );
  }
  const home = savedWorkspace() === 'cnc' ? '/cnc' : '';
  const isDemoPath =
    location.pathname === '/demo' || location.pathname.startsWith('/demo/');

  return (
    <Suspense
      fallback={
        <PageLoader
          isDemo={isDemoPath}
          company={
            company && {
              ...company,
              logo_url: company.logo_url || appSettings.logo_url,
            }
          }
        />
      }
    >
      <Routes>
        {/* التوجيه الافتراضي: نحترم آخر لغة مختارة بدل التثبيت على العربية */}
        <Route
          path="/"
          element={<Navigate to={`/${resolveLang()}${home}`} replace />}
        />

        {/* 2. المسار الجديد المستقل لصفحة تسجيل الدخول (خارج MainLayout) */}
        <Route
          path="/:lang/login"
          element={company?.is_demo ? <Navigate to="/" replace /> : <Login />}
        />
        <Route
          path="/demo"
          element={<Navigate to={`/demo/${resolveLang()}${home}`} replace />}
        />
        <Route path="/demo/:lang" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="cnc/:tab?" element={<CncPage />} />
          <Route
            path="cnc/maintenance/orders"
            element={<MoldWorkOrdersPage maintenanceOnly />}
          />
          <Route path="Molds" element={<MoldsDashboard />} />
          <Route path="Molds/:id" element={<TemplateDetails />} />
          <Route path="mold-work-orders" element={<MoldWorkOrdersPage />} />
          <Route path="operations" element={<CustomerCustodyPage />} />
          <Route path="admin" element={<CompaniesPage />} />
          <Route path="inventory" element={<Inventory />} />
          <Route
            path="inventory/products/:id"
            element={<InventoryProductDetailsPage />}
          />
          <Route
            path="inventory/materials/:id"
            element={<StockItemDetailsPage />}
          />
          <Route path="inventory/dyes/:id" element={<StockItemDetailsPage />} />
          <Route path="customer-custody" element={<CustomerCustodyPage />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="statistics" element={<Statistics />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:id" element={<CustomerDetailsPage />} />
          <Route path="employees" element={<EmployeesPage />} />
          <Route path="invoices" element={<InvoicesPage />} />
          <Route path="invoices/:id" element={<InvoiceViewPage />} />
          <Route path="settings" element={<CompanySettingsPage />} />
          <Route path="companies" element={<CompaniesPage />} />
          <Route
            path="company-settings"
            element={<Navigate to="../settings" replace />}
          />
        </Route>

        {/* باقي صفحات النظام المحمية بداخل Layout الداشبورد (لم تتأثر أبداً) */}
        <Route path="/:lang" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="cnc/:tab?" element={<CncPage />} />
          <Route
            path="cnc/maintenance/orders"
            element={<MoldWorkOrdersPage maintenanceOnly />}
          />
          <Route path="Molds" element={<MoldsDashboard />} />
          <Route path="Molds/:id" element={<TemplateDetails />} />
          <Route path="mold-work-orders" element={<MoldWorkOrdersPage />} />
          <Route path="operations" element={<CustomerCustodyPage />} />
          <Route path="admin" element={<CompaniesPage />} />
          <Route path="inventory" element={<Inventory />} />
          <Route
            path="inventory/products/:id"
            element={<InventoryProductDetailsPage />}
          />
          <Route
            path="inventory/materials/:id"
            element={<StockItemDetailsPage />}
          />
          <Route path="inventory/dyes/:id" element={<StockItemDetailsPage />} />
          <Route path="customer-custody" element={<CustomerCustodyPage />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="statistics" element={<Statistics />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:id" element={<CustomerDetailsPage />} />
          <Route path="employees" element={<EmployeesPage />} />
          <Route path="invoices" element={<InvoicesPage />} />
          <Route path="invoices/:id" element={<InvoiceViewPage />} />
          <Route path="settings" element={<CompanySettingsPage />} />
          <Route path="companies" element={<CompaniesPage />} />
          <Route
            path="company-settings"
            element={<Navigate to="../settings" replace />}
          />
        </Route>
      </Routes>
    </Suspense>
  );
};

export default MainRoutes;
