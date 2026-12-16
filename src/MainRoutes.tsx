import { Routes, Route, Navigate } from 'react-router-dom';
import i18n, { isLang, type Lang } from './i18n';
import MainLayout from './MainLayout';
import Dashboard from './pages/Dashboard/Dashboard';
import Inventory from './pages/Inventory/inventory';
import InventoryProductDetailsPage from './pages/Inventory/ProductDetailsPage';
import StockItemDetailsPage from './pages/Inventory/StockItemDetailsPage';
import Expenses from './pages/Expenses/Expenses';
import Statistics from './pages/Statistics/Statistics';
import MoldsDashboard from './pages/Molds/MoldsDashboard';
import CustomersPage from './pages/Customers/CustomersPage';
import InvoicesPage from './pages/Invoices/InvoicesPage';
import InvoiceViewPage from './pages/Invoices/InvoiceViewPage';
import TemplateDetails from './pages/Molds/TemplateDetails';
import CustomerDetailsPage from './pages/Customers/CustomerDetailsPage';
import EmployeesPage from './pages/EmployeesPage';
import CompaniesPage from './pages/Settings/CompaniesPage';
import CompanySettingsPage from './pages/Settings/CompanySettingsPage';
import CustomerCustodyPage from './pages/CustomerCustodyPage';

// 1. استيراد صفحة تسجيل الدخول (تأكد من مسار الملف إذا كان مختلفاً لديك)
import Login from './pages/Temp/Login';

/**
 * اللغة المستخدمة عند فتح الجذر "/":
 * من i18n الحالية (وهي أصلاً بتقرأ آخر اختيار محفوظ)، وإلا العربية.
 */
const resolveLang = (): Lang => (isLang(i18n.language) ? i18n.language : 'ar');

const MainRoutes = () => {
  return (
    <Routes>
      {/* التوجيه الافتراضي: نحترم آخر لغة مختارة بدل التثبيت على العربية */}
      <Route path="/" element={<Navigate to={`/${resolveLang()}`} replace />} />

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
  );
};

export default MainRoutes;
