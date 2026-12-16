import React, { useState, useEffect, useCallback } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { useNavigate, useParams } from 'react-router-dom';
import { LuSearch, LuFilter, LuCreditCard } from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';
import AddCustomerPopup from './AddCustomerPopup';
import type { NewCustomerData } from './AddCustomerPopup';
import { useTenant } from '../../shared/contexts/TenantContext';
import PrintLayout from '../../components/print/PrintLayout';
import PrintButton from '../../components/ui/PrintButton';

interface CustomerRowProps {
  id: string;
  initials: string;
  name: string;
  location: string;
  balance: number;
  lastPayment: string;
  phone?: string;
  notes?: string;
}

interface CustomerRecord {
  id: string;
  name: string;
  initials?: string;
  location?: string;
  balance?: number;
  phone?: string;
  notes?: string;
  last_payment?: string;
}

const TABLE_PADDING = 'py-2.5 px-3 sm:px-4';
const TABLE_GRID_HEAD = 'hidden lg:grid grid-cols-7 gap-x-3 items-center';
const TABLE_GRID_ROW =
  'grid grid-cols-2 gap-y-2 gap-x-3 items-center lg:grid-cols-7';

const Field: React.FC<{
  label: string;
  children: React.ReactNode;
  hideOnMobile?: boolean;
}> = ({ label, children, hideOnMobile = false }) => (
  <>
    <span
      className={`${hideOnMobile ? 'hidden lg:block' : 'lg:hidden'} text-xs font-bold text-secondary`}
    >
      {label}
    </span>
    {children}
  </>
);

const CustomerRow: React.FC<CustomerRowProps & { onNavigate: () => void }> = ({
  initials,
  name,
  location,
  balance,
  lastPayment,
  phone,
  notes,
  onNavigate,
}) => {
  const { t, lang } = useLang();
  const { appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const normalizedBalance = Math.abs(balance) < 0.01 ? 0 : balance;
  const isZero = normalizedBalance === 0;
  const isNegative = normalizedBalance < 0;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={name}
      onClick={onNavigate}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onNavigate();
        }
      }}
      className={`
        ${TABLE_GRID_ROW} ${TABLE_PADDING}
        mb-2 rounded-xl border border-slate-200 bg-white
        cursor-pointer transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900
        lg:mb-0 lg:rounded-none lg:border-x-0 lg:border-t-0 lg:border-b lg:border-slate-100
      `}
    >
      <div className="flex items-center gap-3 col-span-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primaryLight/20 font-bold text-primary dark:text-primaryLight">
          {initials}
        </div>
        <div className="min-w-0">
          <h5 className="font-bold text-primary dark:text-surface truncate">
            {name}
          </h5>
          <p className="hidden truncate text-xs text-secondary dark:text-secondaryLight sm:block">
            {location}
          </p>
        </div>
      </div>

      <Field label={t('customers.col_phone')}>
        <div className="truncate text-start text-xs text-secondary dark:text-secondaryLight sm:text-sm">
          <span dir="ltr">{phone || '—'}</span>
        </div>
      </Field>

      <Field label={t('customers.col_balance')}>
        <div
          className={`truncate text-start text-xs font-bold sm:text-sm ${isZero ? 'text-slate-600 dark:text-slate-300' : isNegative ? 'text-rose-600' : 'text-emerald-600'}`}
        >
          <span dir="ltr">
            {normalizedBalance.toLocaleString()} {currencySymbol}
          </span>
        </div>
      </Field>

      <Field label={t('customers.col_last_payment')} hideOnMobile>
        <div className="hidden text-start text-sm text-secondary dark:text-secondaryLight lg:block">
          {lastPayment
            ? new Date(lastPayment).toLocaleDateString(
                lang === 'ar' ? 'ar-SY' : 'en-GB'
              )
            : '—'}
        </div>
      </Field>

      <Field label={t('customers.col_notes')} hideOnMobile>
        <div className="hidden truncate text-start text-sm italic text-secondary dark:text-secondaryLight lg:block">
          {notes || (
            <span className="text-secondaryLighter dark:text-primaryLight">
              {t('common.none')}
            </span>
          )}
        </div>
      </Field>

      <div className="col-span-2 text-end text-xs font-semibold text-slate-500 lg:col-span-1">
        عرض التفاصيل ←
      </div>
    </div>
  );
};

const CustomersPage: React.FC = () => {
  const { companyId, appSettings, company, invoiceSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customers, setCustomers] = useState<CustomerRowProps[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [mutationError, setMutationError] = useState('');

  const navigate = useNavigate();
  const { lang } = useParams<{ lang: string }>();
  const { t } = useLang();

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('company_id', companyId)
        .order('name', { ascending: true });

      if (error) {
        setMutationError(error.message);
      } else if (data) {
        const mapped: CustomerRowProps[] = data.map((c: CustomerRecord) => ({
          id: c.id,
          name: c.name,
          initials: c.initials || c.name.substring(0, 2).toUpperCase(),
          location: c.location || '',
          balance: Number(c.balance || 0),
          lastPayment: c.last_payment || '',
          phone: c.phone || '',
          notes: c.notes || '',
        }));
        setCustomers(mapped);
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
    }
    setLoading(false);
  }, [companyId]);

  useEffect(() => {
    void fetchCustomers();
  }, [fetchCustomers]);

  const handleSaveCustomer = async (
    newCustomer: NewCustomerData
  ): Promise<boolean> => {
    setMutationError('');
    try {
      const { data, error } = await supabase
        .from('customers')
        .insert([
          {
            company_id: companyId,
            name: newCustomer.name,
            initials:
              newCustomer.initials ||
              newCustomer.name.substring(0, 2).toUpperCase(),
            location: newCustomer.location,
            phone: newCustomer.phone,
            balance: Number(newCustomer.balance) || 0,
            notes: newCustomer.notes,
            last_payment: new Date().toISOString().split('T')[0],
          },
        ])
        .select('id')
        .single();

      if (error) throw new Error(error.message);
      if (data) {
        await fetchCustomers();
        setIsModalOpen(false);
        return true;
      }
      setMutationError('لم تُرجع قاعدة البيانات بيانات العميل المحفوظ.');
      return false;
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : 'تعذر إضافة العميل.'
      );
      return false;
    }
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery))
  );

  const totalReceivables = customers
    .filter((customer) => customer.balance > 0)
    .reduce((sum, customer) => sum + customer.balance, 0);

  if (loading) {
    return <PageSkeleton variant="page" />;
  }

  return (
    <>
      <div className="min-h-screen space-y-6 bg-transparent p-4 font-cairo sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h1 className="ui-page-title hidden md:block">
            {t('customers.title')}
          </h1>
          <div className="flex flex-wrap gap-2">
            <PrintButton>طباعة</PrintButton>
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary-600 px-3 text-xs font-bold text-white transition-colors hover:bg-primary-700 sm:px-4 sm:text-sm"
            >
              <LuCreditCard /> {t('customers.add')}
            </button>
          </div>
        </div>
        {mutationError && (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
          >
            {mutationError}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div className="ui-stat-card">
            <p className="text-xs font-bold text-slate-500">
              {t('customers.total_debts')}
            </p>
            <h2
              className="mt-1 text-lg font-black text-emerald-600 text-start"
              dir="ltr"
            >
              {totalReceivables.toLocaleString()} {currencySymbol}
            </h2>
          </div>
          <div className="ui-stat-card">
            <p className="text-xs font-bold text-slate-500">
              {t('customers.total_customers')}
            </p>
            <h2 className="mt-1 text-lg font-black text-slate-900">
              {customers.length}
            </h2>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3">
            <div className="relative min-w-45 flex-1">
              <LuSearch className="absolute inset-s-3 top-3 text-secondary" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ui-input ps-10 pe-3 text-slate-800"
                placeholder={t('customers.search_placeholder')}
              />
            </div>
            <button className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm text-slate-600 hover:bg-slate-50">
              <LuFilter /> {t('customers.filter')}
            </button>
          </div>

          <div
            className={`${TABLE_GRID_HEAD} ${TABLE_PADDING} rounded-t-lg bg-slate-100 text-sm font-bold text-slate-600`}
          >
            <div className="col-span-2 text-start">
              {t('customers.col_customer')}
            </div>
            <div className="text-start">{t('customers.col_phone')}</div>
            <div className="text-start">{t('customers.col_balance')}</div>
            <div className="text-start">{t('customers.col_last_payment')}</div>
            <div className="text-start">{t('customers.col_notes')}</div>
            <div className="text-end">{t('common.actions')}</div>
          </div>

          {filteredCustomers.length === 0 ? (
            <div className="p-10 text-center text-secondary text-sm">
              {t('customers.empty')}
            </div>
          ) : (
            filteredCustomers.map((customer) => (
              <CustomerRow
                key={customer.id}
                id={customer.id}
                initials={customer.initials}
                name={customer.name}
                location={customer.location}
                balance={customer.balance}
                lastPayment={customer.lastPayment}
                phone={customer.phone}
                notes={customer.notes}
                onNavigate={() =>
                  navigate(`/${lang || 'ar'}/customers/${customer.id}`)
                }
              />
            ))
          )}
        </div>

        <AddCustomerPopup
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSaveCustomer}
        />
      </div>
      <PrintLayout
        title="قائمة العملاء"
        companyName={company?.name || 'AL AWS'}
        logoUrl={company?.logo_url || appSettings.logo_url}
        address={invoiceSettings.address}
        phone={invoiceSettings.phone}
        date={new Date().toLocaleDateString(lang === 'ar' ? 'ar-SY' : 'en-GB')}
        className="print-only"
      >
        <table className="print-zebra w-full border-collapse text-right text-xs">
          <thead>
            <tr>
              <th className="border border-slate-300 p-2">العميل</th>
              <th className="border border-slate-300 p-2">الهاتف</th>
              <th className="border border-slate-300 p-2">الموقع</th>
              <th className="border border-slate-300 p-2">الرصيد</th>
              <th className="border border-slate-300 p-2">آخر دفعة</th>
              <th className="border border-slate-300 p-2">ملاحظات</th>
            </tr>
          </thead>
          <tbody>
            {filteredCustomers.map((customer) => (
              <tr key={customer.id}>
                <td className="border border-slate-200 p-2">{customer.name}</td>
                <td className="border border-slate-200 p-2" dir="ltr">
                  {customer.phone || '—'}
                </td>
                <td className="border border-slate-200 p-2">
                  {customer.location || '—'}
                </td>
                <td className="border border-slate-200 p-2 text-left font-mono">
                  {customer.balance.toLocaleString()} {currencySymbol}
                </td>
                <td className="border border-slate-200 p-2">
                  {customer.lastPayment || '—'}
                </td>
                <td className="border border-slate-200 p-2">
                  {customer.notes || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="print-summary mt-4 flex justify-between rounded-md border border-[#0044AA]/25 bg-[#F8FAFC] p-3 text-sm font-black">
          <span>إجمالي الذمم المدينة</span>
          <span>
            {totalReceivables.toLocaleString()} {currencySymbol}
          </span>
        </div>
      </PrintLayout>
    </>
  );
};

export default CustomersPage;
