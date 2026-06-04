import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './MainLayout';
import Dashboard from './pages/Dashboard/Dashboard';
import Inventory from './pages/Inventory/inventory';
import Expenses from './pages/Expenses/Expenses';
import Statistics from './pages/Statistics/Statistics';
import MoldsDashboard from './pages/Molds/MoldsDashboard';
import CustomersPage from './pages/Customers/CustomersPage';
import InvoicesPage from './pages/Invoices/InvoicesPage';
import InvoiceViewPage from './pages/Invoices/InvoiceViewPage';
import TemplateDetails from './pages/Molds/TemplateDetails'; 
import CustomerDetailsPage from './pages/Customers/CustomerDetailsPage';

const MainRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/ar" replace />} />
      <Route path="/:lang" element={<MainLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="Molds" element={<MoldsDashboard />} />
        <Route path="Molds/:id" element={<TemplateDetails />} /> 
        <Route path="inventory" element={<Inventory />} />
        <Route path="expenses" element={<Expenses />} />
        <Route path="statistics" element={<Statistics />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerDetailsPage />} />
                <Route path="invoices" element={<InvoicesPage />} />
        <Route path="invoices/:id" element={<InvoiceViewPage />} />
      </Route>
    </Routes>
  );
};

export default MainRoutes;