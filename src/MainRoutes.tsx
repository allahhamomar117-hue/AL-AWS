import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import i18n, { isLang, type Lang } from './i18n';
import MainLayout from './MainLayout';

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

/**
 * اللغة المستخدمة عند فتح الجذر "/":
 * من i18n الحالية (وهي أصلاً بتقرأ آخر اختيار محفوظ)، وإلا العربية.
 */
const resolveLang = (): Lang => (isLang(i18n.language) ? i18n.language : 'ar');

const MainRoutes = () => {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          aria-busy="true"
          className="flex min-h-[40vh] items-center justify-center"
        >
          <span
            aria-hidden="true"
            className="h-9 w-9 animate-spin rounded-full border-4 border-brand/15 border-t-[#0044AA]"
          />
          <span className="sr-only">جارٍ تحميل الصفحة...</span>
        </div>
      }
    >
      <Routes>
        {/* التوجيه الافتراضي: نحترم آخر لغة مختارة بدل التثبيت على العربية */}
        <Route
          path="/"
          element={<Navigate to={`/${resolveLang()}`} replace />}
        />

        {/* 2. المسار الجديد المستقل لصفحة تسجيل الدخول (خارج MainLayout) */}
        <Route path="/:lang/login" element={<Login />} />
        <Route
          path="/demo"
          element={<Navigate to={`/demo/${resolveLang()}`} replace />}
        />
        <Route path="/demo/:lang" element={<MainLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="Molds" element={<MoldsDashboard />} />
          <Route path="Molds/:id" element={<TemplateDetails />} />
          <Route
            path="mold-work-orders"
            element={<MoldWorkOrdersPage />}
          />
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
          <Route path="Molds" element={<MoldsDashboard />} />
          <Route path="Molds/:id" element={<TemplateDetails />} />
          <Route
            path="mold-work-orders"
            element={<MoldWorkOrdersPage />}
          />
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
