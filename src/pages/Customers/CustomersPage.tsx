import React, { useState, useEffect, useCallback } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { useNavigate, useParams } from 'react-router-dom';
import {
  LuSearch,
  LuPrinter,
  LuFilter,
  LuEye,
  LuPencil,
  LuCreditCard,
} from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient'; // استدعاء عميل سوبابيز المشترك
import { useLang } from '../../shared/hooks/useLang';
import AddCustomerPopup from './AddCustomerPopup';
import type { NewCustomerData } from './AddCustomerPopup';
import AddTransactionPopup from './AddTransactionPopup';
import { useTenant } from '../../shared/contexts/TenantContext';

// --- Types ---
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

// --- Layout ---
/**
 * تعريف واحد لشبكة الجدول يستخدمه الرأس والصفوف معاً.
 * أي اختلاف بالحشوة أو الفواصل بين الاثنين يزيح الأعمدة عن العناوين،
 * فنبقيها بمكان واحد بدل تكرارها.
 */
// الحشوة نفسها للرأس والصفوف — أي فرق هنا يزيح الأعمدة أفقياً
const TABLE_PADDING = 'py-4 px-4 sm:px-6';
// الرأس مخفي تحت lg (display:none)، فلا يحتاج بادئات للأعمدة
const TABLE_GRID_HEAD = 'hidden lg:grid grid-cols-7 gap-x-3 items-center';
// الصفوف: بطاقة بعمودين على الجوال، ونفس شبكة الرأس من lg
const TABLE_GRID_ROW =
  'grid grid-cols-2 gap-y-2 gap-x-3 items-center lg:grid-cols-7';

// --- Components ---
/** حقل بعنوان يظهر على الجوال فقط (لأن رأس الجدول مخفي هناك) */
const Field: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <>
    <span className="lg:hidden text-xs font-bold text-secondary">{label}</span>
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
  const isNegative = balance < 0;

  return (
    <div
      className={`
        ${TABLE_GRID_ROW} ${TABLE_PADDING}
        border-b border-secondaryLighter dark:border-primary
        hover:bg-secondaryLighter/20 transition-colors
      `}
    >
      {/* العميل والشركة */}
      <div className="flex items-center gap-3 col-span-2">
        <div className="w-10 h-10 rounded-lg bg-primaryLight/20 flex items-center justify-center font-bold text-primary dark:text-primaryLight shrink-0">
          {initials}
        </div>
        <div className="min-w-0">
          <h5 className="font-bold text-primary dark:text-surface truncate">
            {name}
          </h5>
          <p className="text-xs text-secondary dark:text-secondaryLight truncate">
            {location}
          </p>
        </div>
      </div>

      {/* dir="ltr" على الرقم نفسه فقط: لو وُضع على الخلية كلها لانقلب
          معنى text-start إلى اليسار فتنزاح عن عنوانها بالعربية */}
      <Field label={t('customers.col_phone')}>
        <div className="text-start text-secondary dark:text-secondaryLight text-sm truncate">
          <span dir="ltr">{phone || '—'}</span>
        </div>
      </Field>

      <Field label={t('customers.col_balance')}>
        <div
          className={`text-start font-bold truncate ${isNegative ? 'text-error' : 'text-success'}`}
        >
          <span dir="ltr">
            {balance.toLocaleString()} {currencySymbol}
          </span>
        </div>
      </Field>

      <Field label={t('customers.col_last_payment')}>
        <div className="text-start text-secondary dark:text-secondaryLight text-sm">
          {lastPayment
            ? new Date(lastPayment).toLocaleDateString(
                lang === 'ar' ? 'ar-SY' : 'en-GB'
              )
            : '—'}
        </div>
      </Field>

      <Field label={t('customers.col_notes')}>
        <div className="text-start text-secondary dark:text-secondaryLight text-sm truncate italic">
          {notes || (
            <span className="text-secondaryLighter dark:text-primaryLight">
              {t('common.none')}
            </span>
          )}
        </div>
      </Field>

      {/* الإجراءات */}
      <div className="flex justify-end gap-3 col-span-2 lg:col-span-1">
        <button
          onClick={onNavigate}
          aria-label={t('common.edit')}
          className="text-secondary hover:text-primary transition-colors cursor-pointer p-1"
        >
          <LuEye size={18} />
        </button>
        <button
          aria-label={t('common.edit')}
          className="text-secondary hover:text-primary transition-colors cursor-pointer p-1"
        >
          <LuPencil size={18} />
        </button>
      </div>
    </div>
  );
};

const CustomersPage: React.FC = () => {
  const { companyId, appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTransactionOpen, setIsTransactionOpen] = useState(false);
  const [customers, setCustomers] = useState<CustomerRowProps[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();
  const { lang } = useParams<{ lang: string }>();
  const { t } = useLang();

  // جلب بيانات العملاء من السيرفر حياً
  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .order('name', { ascending: true });

      if (!error && data) {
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
  }, []);

  useEffect(() => {
    void fetchCustomers();
  }, [fetchCustomers]);

  // إضافة عميل جديد لقاعدة البيانات وحفظه
  const handleSaveCustomer = async (newCustomer: NewCustomerData) => {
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
        .select();

      if (!error && data) {
        // إعادة تحديث القائمة فوراً لضمان جلب الـ ID المتولد من السيرفر
        fetchCustomers();
        setIsModalOpen(false);
      }
    } catch (err) {
      console.error('Error creating customer:', err);
    }
  };

  const handleAddTransaction = () => {
    // هنا يمكن ربط إضافة الحركات المالية لاحقاً وتعديل رصيد العميل حياً
    setIsTransactionOpen(false);
  };

  // تصفية العملاء برمجياً بناءً على حقل البحث (الاسم أو الموبايل)
  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery))
  );

  // حساب متأخرات السداد تلقائياً (مجموع الأرصدة السالبة فقط)
  const totalDebts = customers
    .filter((c) => c.balance < 0)
    .reduce((sum, c) => sum + Math.abs(c.balance), 0);

  if (loading) {
    return <PageSkeleton variant="page" />;
  }

  return (
    <div className="p-4 sm:p-6 font-cairo bg-background dark:bg-primary min-h-screen">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-primary dark:text-surface">
            {t('customers.title')}
          </h1>
          <p className="text-secondary dark:text-secondaryLight text-sm sm:text-base">
            {t('customers.subtitle')}
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer
           px-6 py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all duration-300
           hover:scale-105 hover:shadow-lg w-full sm:w-auto shrink-0"
        >
          <LuCreditCard /> {t('customers.add')}
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-8">
        <div className="bg-surface dark:bg-primaryDark p-4 sm:p-6 rounded-2xl border-s-4 border-error shadow-sm">
          <p className="text-secondary text-sm mb-1">
            {t('customers.total_debts')}
          </p>
          <h2
            className="text-2xl sm:text-3xl font-black text-error text-start"
            dir="ltr"
          >
            {totalDebts.toLocaleString()} {currencySymbol}
          </h2>
        </div>
        <div className="bg-surface dark:bg-primaryDark p-4 sm:p-6 rounded-2xl border-s-4 border-success shadow-sm">
          <p className="text-secondary text-sm mb-1">
            {t('customers.total_customers')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-black text-primary dark:text-surface">
            {customers.length}
          </h2>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-surface dark:bg-primaryDark rounded-2xl shadow-sm border border-secondaryLighter overflow-hidden">
        <div className="p-4 border-b border-secondaryLighter flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <LuSearch className="absolute start-3 top-3 text-secondary" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-secondaryLighter/30 p-2 ps-10 rounded-lg outline-none text-primary dark:text-surface text-sm"
              placeholder={t('customers.search_placeholder')}
            />
          </div>
          <button className="flex items-center gap-2 px-4 py-2 border border-secondaryLighter rounded-lg text-secondary text-sm cursor-pointer hover:bg-secondaryLighter/20">
            <LuFilter /> {t('customers.filter')}
          </button>
          <button
            onClick={() => window.print()}
            className="p-2 border border-secondaryLighter rounded-lg text-secondary cursor-pointer hover:bg-secondaryLighter/20"
          >
            <LuPrinter />
          </button>
        </div>

        {/* Table Head — مخفي على الجوال لأن كل صف صار بطاقة */}
        <div
          className={`${TABLE_GRID_HEAD} ${TABLE_PADDING} text-sm font-bold text-secondary bg-secondaryLighter/10`}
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

        {/* Rows Container */}
        {filteredCustomers.length === 0 ? (
          <div className="p-10 text-center text-secondary text-sm">
            {t('customers.empty')}
          </div>
        ) : (
          filteredCustomers.map((customer) => (
            <CustomerRow
              key={customer.id}
              {...customer}
              onNavigate={() =>
                navigate(`/${lang || 'ar'}/customers/${customer.id}`)
              }
            />
          ))
        )}
      </div>

      {/* Popups */}
      <AddCustomerPopup
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveCustomer}
      />

      <AddTransactionPopup
        isOpen={isTransactionOpen}
        onClose={() => setIsTransactionOpen(false)}
        onAdd={handleAddTransaction}
      />
    </div>
  );
};

export default CustomersPage;
