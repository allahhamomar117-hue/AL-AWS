import { displayLocale, formatNumber } from '../../utils/format';
import React, { useState, useEffect, useCallback } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import {
  PAGE_CONTENT_CLASS,
  PAGE_PRIMARY_ACTION_CLASS,
  PAGE_SEARCH_CLASS,
  PAGE_SHELL_CLASS,
  PageActionBar,
} from '../../shared/components/PageDesignSystem';
import { useNavigate } from 'react-router-dom';
import { LuSearch, LuCreditCard } from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';
import AddCustomerPopup from './AddCustomerPopup';
import type { NewCustomerData } from './AddCustomerPopup';
import { useTenant } from '../../shared/contexts/tenantState';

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
  const { t, lang, tr } = useLang();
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
        interactive-card cursor-pointer hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900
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
        <div className="wrap-anywhere text-start text-xs text-secondary dark:text-secondaryLight sm:text-sm">
          <span dir="ltr">{phone || '—'}</span>
        </div>
      </Field>

      <Field label={t('customers.col_balance')}>
        <div
          className={`truncate text-start text-xs font-bold sm:text-sm ${isZero ? 'text-slate-600 dark:text-slate-300' : isNegative ? 'text-rose-600' : 'text-emerald-600'}`}
        >
          <span dir="ltr">
            {formatNumber(normalizedBalance)} {currencySymbol}
          </span>
        </div>
      </Field>

      <Field label={t('customers.col_last_payment')} hideOnMobile>
        <div className="hidden text-start text-sm text-secondary dark:text-secondaryLight lg:block">
          {lastPayment && Number.isFinite(Date.parse(lastPayment))
            ? new Date(lastPayment).toLocaleDateString(
                displayLocale(lang === 'ar')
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
        {tr('عرض التفاصيل ←', 'View details →')}
      </div>
    </div>
  );
};

const CustomersPage: React.FC = () => {
  const { companyId, appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customers, setCustomers] = useState<CustomerRowProps[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [mutationError, setMutationError] = useState('');

  const navigate = useNavigate();
  const { t, routePrefix } = useLang();

  const fetchCustomers = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('company_id', companyId)
        .order('name', { ascending: true });

      if (signal?.aborted) return;
      if (error) {
        setMutationError(error.message);
      } else if (data) {
        const mapped: CustomerRowProps[] = data.map((c: CustomerRecord) => ({
          id: c.id,
          name: c.name ?? '—',
          initials: c.initials || (c.name ?? '').substring(0, 2).toUpperCase(),
          location: c.location || '',
          balance: Number(c.balance || 0),
          lastPayment: c.last_payment || '',
          phone: c.phone || '',
          notes: c.notes || '',
        }));
        setCustomers(mapped);
      }
    } catch (err) {
      if (signal?.aborted) return;
      setMutationError('تعذر تحميل قائمة العملاء.');
      console.error('Error fetching customers:', err);
    }
    setLoading(false);
  }, [companyId]);

  useEffect(() => {
    const request = new AbortController();
    void fetchCustomers(request.signal);
    return () => request.abort();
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
      <div className={PAGE_SHELL_CLASS}>
        <div className={PAGE_CONTENT_CLASS}>
          <PageActionBar
            title={
              <h1 className="ui-page-title hidden md:block">
                {t('customers.title')}
              </h1>
            }
            actions={
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className={PAGE_PRIMARY_ACTION_CLASS}
              >
                <LuCreditCard aria-hidden="true" /> {t('customers.add')}
              </button>
            }
          />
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
              {formatNumber(totalReceivables)} {currencySymbol}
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
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <div className="relative min-w-45 flex-1">
              <LuSearch className="absolute inset-s-3 top-3 text-secondary" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`${PAGE_SEARCH_CLASS} ps-10`}
                placeholder={t('customers.search_placeholder')}
              />
            </div>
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
              {t(searchQuery.trim() ? 'customers.empty' : 'customers.no_records')}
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
                  navigate(`${routePrefix}/customers/${customer.id}`)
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
      </div>
    </>
  );
};

export default CustomersPage;
