import React, { useState, useEffect } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { LuHistory, LuEye, LuPencil, LuTrash2 } from 'react-icons/lu';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';
import EditInvoiceModal from './EditInvoiceModal';
import AddInvoiceModal from './AddInvoiceModal';
import EditInvoiceItemModal from './EditInvoiceItemModal';
import DeleteConfirmModal from './DeleteConfirmModal';
import PriceQuotesTab from './PriceQuotesTab';
import DeliveryNotesTab from '../../components/DeliveryNotesTab';
import type { InvoicePrefill, NewInvoiceFormData } from './AddInvoiceModal';
import { useTenant } from '../../shared/contexts/TenantContext';
import {
  formatInvoiceNumber,
  getNextInvoiceNumber,
  syncInvoiceCounter,
} from './invoiceNumber';

interface InvoiceRowProps {
  id: string;
  invoiceNumber?: number | null;
  createdAt?: string | null;
  client: string;
  date: string;
  amount: number;
  currencySymbol?: string;
  invoicePrefix?: string;
  onView: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

/** الأحدث أولاً: نعتمد created_at إن وُجد، وإلا التاريخ، ثم رقم الفاتورة كمرجّح */
const sortNewestFirst = (a: InvoiceRowProps, b: InvoiceRowProps) => {
  const aTime = new Date(a.createdAt || a.date).getTime();
  const bTime = new Date(b.createdAt || b.date).getTime();

  if (Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime) {
    return bTime - aTime;
  }

  // نفس اليوم (التاريخ بدون وقت) → نرتب برقم الفاتورة
  return (Number(b.invoiceNumber) || 0) - (Number(a.invoiceNumber) || 0);
};

const InvoiceHistoryRow: React.FC<InvoiceRowProps> = ({
  id,
  invoiceNumber,
  client,
  date,
  amount,
  currencySymbol = '$',
  invoicePrefix = '',
  onView,
  onEdit,
  onDelete,
}) => {
  const { t } = useLang();

  return (
    <div className="grid grid-cols-2 items-center gap-x-3 gap-y-2 rounded-lg border border-slate-200 bg-white p-3 text-start text-sm font-medium text-slate-600 lg:grid-cols-5 lg:rounded-none lg:border-0 lg:border-b lg:border-slate-100 lg:px-4 lg:py-3">
      <div
        className="flex flex-col gap-1 lg:flex-row lg:items-center lg:justify-end lg:gap-1"
        dir="ltr"
      >
        <span className="text-[11px] text-slate-400 lg:hidden">المبلغ</span>
        <span className="font-mono font-bold text-slate-900">
          {currencySymbol}
        </span>
        <span className="select-all font-mono font-bold text-slate-900">
          {amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </span>
      </div>

      <div
        className="flex flex-col gap-1 text-start font-mono lg:items-center lg:text-center"
        dir="ltr"
      >
        <span className="font-sans text-[11px] text-slate-400 lg:hidden">
          التاريخ
        </span>
        {new Date(date).toLocaleDateString('en-GB')}
      </div>

      <div className="col-span-2 flex min-w-0 flex-col gap-1 font-bold text-slate-900 lg:col-span-1 lg:truncate lg:px-2 lg:text-center">
        <span className="text-[11px] font-normal text-slate-400 lg:hidden">
          العميل
        </span>
        {client}
      </div>

      <div className="flex flex-col gap-1 font-mono text-slate-500 lg:items-center lg:text-center">
        <span className="font-sans text-[11px] text-slate-400 lg:hidden">
          رقم الفاتورة
        </span>
        {formatInvoiceNumber(invoiceNumber, id).replace(
          /^#/,
          `#${invoicePrefix}`
        )}
      </div>

      <div className="col-span-2 flex items-center justify-end gap-1.5 lg:col-span-1">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onView();
          }}
          title={t('invoices.list.view')}
          className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-400 transition active:scale-95 cursor-pointer"
        >
          <LuEye className="w-4 h-4" />
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onEdit?.();
          }}
          title={t('invoices.list.edit')}
          className="p-1.5 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-400 transition active:scale-95 cursor-pointer"
        >
          <LuPencil className="w-4 h-4" />
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete?.();
          }}
          title={t('invoices.list.delete')}
          className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 transition active:scale-95 cursor-pointer"
        >
          <LuTrash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const InvoicesPage: React.FC = () => {
  const { companyId, company, isDemoGuest, notifyDemoBlocked } = useTenant();
  const navigate = useNavigate();
  const location = useLocation();
  const { lang } = useParams<{ lang: string }>();
  const routePrefix = location.pathname.startsWith('/demo')
    ? `/demo/${lang || 'ar'}`
    : `/${lang || 'ar'}`;
  const { t } = useLang();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [invoicePrefill, setInvoicePrefill] = useState<InvoicePrefill | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<
    'invoices' | 'quotes' | 'deliveries'
  >('invoices');
  const [loading, setLoading] = useState(true);
  const [invoiceSearch, setInvoiceSearch] = useState('');

  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [selectedInvoiceToEdit, setSelectedInvoiceToEdit] = useState<{
    id: string;
    invoiceNumber?: number | string | null;
    client: string;
    amount: number;
    date: string;
  } | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<{
    id: string;
    number?: number | string | null;
  } | null>(null);

  const [invoiceHeader, setInvoiceHeader] = useState({
    title: 'فاتورة',
    factoryName: company?.name ?? '',
    address: 'العنوان: القدم - قبل جسر سبينة',
    phone: '0944418415',
    invoiceNumber: '1',
  });

  const [recentInvoices, setRecentInvoices] = useState<InvoiceRowProps[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [invoicePrefix, setInvoicePrefix] = useState('');

  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const filteredInvoices = recentInvoices.filter((invoice) =>
    `${invoice.client} ${invoice.date} ${invoice.invoiceNumber ?? ''} ${invoice.amount}`
      .toLocaleLowerCase()
      .includes(invoiceSearch.trim().toLocaleLowerCase())
  );
  const recentInvoiceTotal = recentInvoices.reduce(
    (total, invoice) => total + invoice.amount,
    0
  );

  const fetchInvoicesPageData = async () => {
    setLoading(true);
    try {
      const { data: settingsData } = await supabase
        .from('invoice_settings')
        .select('*')
        .eq('id', 1)
        .single();
      const { data: appSettings } = await supabase
        .from('app_settings')
        .select('currency_symbol')
        .eq('id', 1)
        .eq('company_id', companyId)
        .maybeSingle();
      if (appSettings?.currency_symbol)
        setCurrencySymbol(appSettings.currency_symbol);

      // الأحدث أولاً: التاريخ ثم رقم الفاتورة (created_at قد لا يكون موجوداً بكل النسخ،
      // فنرتب به لاحقاً على العميل إذا رجع ضمن الصف)
      const { data: invoicesData } = await supabase
        .from('invoices')
        .select('*')
        .order('date', { ascending: false })
        .order('invoice_number', { ascending: false, nullsFirst: false })
        .limit(10);

      if (settingsData) {
        setInvoicePrefix(settingsData.invoice_prefix ?? '');
        // الرقم القادم يُحسب من الفواتير نفسها لا من العداد،
        // حتى لا يظهر رقم قديم إذا كان العداد غير متزامن
        const upcomingNumber = await getNextInvoiceNumber();

        setInvoiceHeader({
          title: settingsData.title,
          factoryName: settingsData.factory_name,
          address: settingsData.address,
          phone: settingsData.phone,
          invoiceNumber: `${settingsData.invoice_prefix ?? ''}${upcomingNumber}`,
        });
      }

      if (invoicesData) {
        const mappedInvoices: InvoiceRowProps[] = invoicesData.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoice_number,
          createdAt: inv.created_at ?? null,
          client: inv.client_name,
          date: inv.date,
          amount: Number(inv.amount),
          currencySymbol,
          onView: () => navigate(`${routePrefix}/invoices/${inv.id}`),
        }));
        setRecentInvoices(mappedInvoices.sort(sortNewestFirst));
      }
    } catch (err) {
      console.error('Error fetching invoices data:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchInvoicesPageData();
  }, [lang, companyId, company?.name]);

  // الفواتير المُنشأة من القائمة الجانبية تُطلق هذا الحدث، فنعيد الجلب لتظهر فوراً
  useEffect(() => {
    const handleExternalSave = () => fetchInvoicesPageData();
    window.addEventListener('invoiceSavedFromSidebar', handleExternalSave);
    return () =>
      window.removeEventListener('invoiceSavedFromSidebar', handleExternalSave);
  }, []);

  const handleUpdateInvoiceData = async (
    id: string,
    updatedData: { client: string; amount: number; date: string }
  ) => {
    try {
      const { error } = await supabase
        .from('invoices')
        .update({
          client_name: updatedData.client,
          amount: updatedData.amount,
          date: updatedData.date,
        })
        .eq('id', id);

      if (!error) {
        setRecentInvoices((prev) =>
          prev.map((inv) =>
            inv.id === id
              ? {
                  ...inv,
                  client: updatedData.client,
                  amount: updatedData.amount,
                  date: updatedData.date,
                }
              : inv
          )
        );
      } else {
        console.error('خطأ أثناء تحديث بيانات الفاتورة:', error);
      }
    } catch (err) {
      console.error('حدث خطأ غير متوقع أثناء التعديل:', err);
    }
  };

  const openDeleteConfirmation = (
    id: string,
    invoiceNumber?: number | string | null
  ) => {
    setInvoiceToDelete({ id, number: invoiceNumber });
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteInvoice = async () => {
    if (!invoiceToDelete) return;

    try {
      const { error } = await supabase
        .from('invoices')
        .delete()
        .eq('id', invoiceToDelete.id);
      if (!error) {
        setRecentInvoices((prev) =>
          prev.filter((inv) => inv.id !== invoiceToDelete.id)
        );
      } else {
        console.error('حدث خطأ أثناء الحذف:', error);
      }
    } catch (err) {
      console.error('حدث خطأ أثناء الحذف:', err);
    } finally {
      setIsDeleteModalOpen(false);
      setInvoiceToDelete(null);
    }
  };

  // ترجع true عند النجاح فقط، ليعرف المودال متى يغلق ومتى يبقى مفتوحاً بعد الخطأ
  const handleSaveNewInvoice = async (
    invoiceData: NewInvoiceFormData
  ): Promise<boolean> => {
    try {
      // 1. فصل المنتجات و ID العميل عن البيانات الأساسية للفاتورة
      const { items, customer_id, ...mainInvoiceData } = invoiceData;

      // 1.b حجز الرقم التسلسلي التالي (#1003 → #1004)
      const nextInvoiceNumber = await getNextInvoiceNumber();

      // تجهيز بيانات الفاتورة الأساسية (بدون customer_id لأنه يسبب خطأ في جدول invoices)
      const payloadToSave = {
        company_id: companyId,
        ...mainInvoiceData,
        invoice_number: nextInvoiceNumber,
        date: new Date().toISOString().split('T')[0], // تمرير التاريخ الحالي
      };

      // 2. إدخال الفاتورة الأساسية
      const { data: insertedInvoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert([payloadToSave])
        .select()
        .single();

      if (invoiceError) {
        console.error('خطأ أثناء حفظ الفاتورة الأساسية:', invoiceError);
        alert(t('invoices.list.err_save') + invoiceError.message);
        return false;
      }

      // تقديم العداد ليعرض الرقم القادم بترويسة الصفحة
      const upcomingNumber = await syncInvoiceCounter(
        Number(insertedInvoice.invoice_number) || nextInvoiceNumber
      );
      setInvoiceHeader((prev) => ({
        ...prev,
        invoiceNumber: `${invoicePrefix}${upcomingNumber}`,
      }));

      // 3. إدخال المنتجات المرفقة في جدول التفاصيل (invoice_items)
      if (items && items.length > 0) {
        const itemsToInsert = items.map((item) => ({
          company_id: companyId,
          ...item,
          invoice_id: insertedInvoice.id, // ربط كل صنف برقم الفاتورة الجديدة
        }));

        const { error: itemsError } = await supabase
          .from('invoice_items')
          .insert(itemsToInsert);

        if (itemsError) {
          console.error('خطأ في حفظ منتجات الفاتورة:', itemsError);
          alert(t('invoices.list.err_items'));
        }

        // 4. خصم الكميات من المستودع لكل منتج تم اختياره
        for (const item of items) {
          if (item.product_id) {
            const { data: productData, error: fetchError } = await supabase
              .from('products')
              .select('stock')
              .eq('id', item.product_id)
              .single();

            if (!fetchError && productData) {
              const newStock = productData.stock - item.item_quantity;
              await supabase
                .from('products')
                .update({ stock: newStock })
                .eq('id', item.product_id);
            }
          }
        }
      }

      // 5. تسجيل المعاملات وتحديث رصيد الزبون
      if (customer_id) {
        const { error: txError } = await supabase
          .from('customer_transactions')
          .insert([
            {
              company_id: companyId,
              customer_id: customer_id,
              type: 'purchase',
              title: t('invoices.list.sales_invoice_no', {
                number: insertedInvoice.invoice_number,
              }),
              amount: Math.abs(invoiceData.amount),
              date: new Date().toISOString().split('T')[0],
              status: 'completed',
            },
          ]);

        if (txError) console.error('خطأ في تسجيل حركة الزبون:', txError);

        const { data: customerData, error: fetchError } = await supabase
          .from('customers')
          .select('balance')
          .eq('id', customer_id)
          .single();

        if (!fetchError && customerData) {
          const currentBalance = Number(customerData.balance) || 0;
          const newBalance = currentBalance + Number(invoiceData.amount);

          const { error: balanceError } = await supabase
            .from('customers')
            .update({ balance: newBalance })
            .eq('id', customer_id);

          if (balanceError)
            console.error('خطأ في تحديث رصيد الزبون:', balanceError);
        }
      }

      if (insertedInvoice) {
        setRecentInvoices((prev) =>
          [
            {
              id: insertedInvoice.id,
              invoiceNumber: insertedInvoice.invoice_number,
              createdAt: insertedInvoice.created_at ?? new Date().toISOString(),
              client: insertedInvoice.client_name,
              date: insertedInvoice.date,
              amount: Number(insertedInvoice.amount),
              onView: () =>
                navigate(`${routePrefix}/invoices/${insertedInvoice.id}`),
            },
            ...prev,
          ]
            .sort(sortNewestFirst)
            .slice(0, 10)
        );

        setIsAddModalOpen(false);
        navigate(`${routePrefix}/invoices/${insertedInvoice.id}`);
        return true;
      }

      return false;
    } catch (error) {
      console.error('خطأ غير متوقع:', error);
      alert(t('invoices.list.err_unexpected'));
      return false;
    }
  };

  const handleSaveHeaderSettings = async (newData: typeof invoiceHeader) => {
    try {
      const { error } = await supabase
        .from('invoice_settings')
        .update({
          title: newData.title,
          factory_name: company?.name ?? newData.factoryName,
          address: newData.address,
          phone: newData.phone,
          invoice_counter: Number(newData.invoiceNumber),
        })
        .eq('id', 1)
        .eq('company_id', companyId);

      if (!error) {
        setInvoiceHeader(newData);
        setIsEditModalOpen(false);
      }
    } catch (err) {
      console.error('Error updating settings:', err);
    }
  };

  if (loading) {
    return <PageSkeleton variant="table" />;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 font-cairo sm:p-6">
      <main className="mx-auto min-w-0 max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-black text-slate-900">الفواتير</h1>
            <p className="mt-1 text-sm text-slate-500">
              إدارة الفواتير وعروض الأسعار وإشعارات التسليم
            </p>
          </div>
          {activeTab === 'invoices' && (
            <button
              type="button"
              onClick={() => {
                if (isDemoGuest) {
                  notifyDemoBlocked();
                  return;
                }
                setInvoicePrefill(null);
                setIsAddModalOpen(true);
              }}
              className="flex h-10 items-center justify-center rounded-lg bg-primary-600 px-4 text-sm font-bold text-white hover:bg-primary-700"
            >
              {t('invoices.list.add_invoice')}
            </button>
          )}
        </header>
        {activeTab === 'invoices' && (
          <>
            <section className="grid gap-3 sm:grid-cols-2">
              <article className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-500">
                  الفواتير الأخيرة
                </p>
                <p className="mt-1 text-2xl font-black text-slate-900">
                  {recentInvoices.length}
                </p>
              </article>
              <article className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-500">
                  إجمالي المبالغ المعروضة
                </p>
                <p
                  className="mt-1 text-2xl font-black text-slate-900"
                  dir="ltr"
                >
                  {currencySymbol}
                  {recentInvoiceTotal.toLocaleString(undefined, {
                    maximumFractionDigits: 2,
                  })}
                </p>
              </article>
            </section>
            <label className="relative block">
              <span className="sr-only">البحث في الفواتير</span>
              <input
                type="search"
                value={invoiceSearch}
                onChange={(event) => setInvoiceSearch(event.target.value)}
                placeholder="ابحث برقم الفاتورة أو العميل أو التاريخ"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-primary-500"
              />
            </label>
          </>
        )}
        <nav
          aria-label="أقسام الفواتير"
          className="grid grid-cols-1 gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:grid-cols-3"
        >
          <button
            type="button"
            aria-pressed={activeTab === 'invoices'}
            onClick={() => setActiveTab('invoices')}
            className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-bold transition-colors ${
              activeTab === 'invoices'
                ? 'bg-primary-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            الفواتير المعتمدة
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'quotes'}
            onClick={() => setActiveTab('quotes')}
            className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-bold transition-colors ${
              activeTab === 'quotes'
                ? 'bg-primary-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            عروض الأسعار (قبل الاعتماد)
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'deliveries'}
            onClick={() => setActiveTab('deliveries')}
            className={`min-h-10 rounded-lg px-3 text-sm font-bold transition-colors ${
              activeTab === 'deliveries'
                ? 'bg-primary-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            إشعارات التسليم (دفعات الشحن)
          </button>
        </nav>

        {activeTab === 'quotes' ? (
          <PriceQuotesTab
            onConvertToInvoice={(draft) => {
              setInvoicePrefill(draft);
              setActiveTab('invoices');
              setIsAddModalOpen(true);
            }}
          />
        ) : activeTab === 'deliveries' ? (
          <DeliveryNotesTab />
        ) : (
          <>
            <section className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="mb-6 flex flex-col items-start justify-between gap-4 border-b border-slate-100 pb-6 sm:flex-row">
                <div className="text-start w-full sm:w-auto flex flex-col gap-1">
                  <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-primary-700 dark:text-surface mb-2 leading-none">
                    {invoiceHeader.title}
                  </h2>
                  <p className="font-bold text-base text-gray-900 dark:text-secondaryLight">
                    {company?.name || invoiceHeader.factoryName}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-secondaryLight/70">
                    {invoiceHeader.address}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-secondaryLight/70">
                    {t('invoices.view.phone')}{' '}
                    <span className="font-mono text-gray-900 dark:text-surface font-bold">
                      {invoiceHeader.phone}
                    </span>
                  </p>
                </div>

                <div className="w-full sm:w-auto flex flex-col items-start sm:items-end gap-2">
                  <div className="mb-2">
                    <img
                      src={company?.logo_url || '/logo.png'}
                      onError={(event) => {
                        event.currentTarget.src = '/logo.png';
                      }}
                      alt={t('invoices.view.logo_alt')}
                      className="h-12 md:h-16 w-auto object-contain"
                    />
                  </div>

                  <div className="space-y-0.5 text-xs text-gray-500 dark:text-secondaryLight/70 mt-1">
                    <p>
                      {t('invoices.list.next_invoice_no')}{' '}
                      <span className="font-mono text-gray-900 dark:text-surface font-bold">
                        #{invoiceHeader.invoiceNumber}
                      </span>
                    </p>
                    <p>
                      {t('invoices.list.current_date')}{' '}
                      <span className="text-gray-900 dark:text-surface font-bold font-mono inline-block dir-ltr">
                        {currentDate}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-stretch gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(true)}
                  className="flex h-10 items-center justify-center rounded-lg border border-slate-200 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
                >
                  <span>{t('invoices.list.edit_factory')}</span>
                </button>
              </div>
            </section>

            <section className="mx-auto w-full max-w-4xl rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2 text-primary dark:text-surface">
                  <LuHistory className="w-4 h-4 text-secondary dark:text-secondaryLight" />
                  <h3 className="font-black text-base">
                    {t('invoices.list.recent')}
                  </h3>
                </div>
              </div>

              <div className="hidden rounded-lg bg-slate-50 p-3 text-xs font-bold text-slate-500 lg:grid lg:grid-cols-5">
                <div className="text-start">
                  {t('invoices.list.col_amount')}
                </div>
                <div className="text-center">{t('invoices.list.col_date')}</div>
                <div className="text-center">
                  {t('invoices.list.col_client')}
                </div>
                <div className="text-center">
                  {t('invoices.list.col_number')}
                </div>
                <div className="text-end">{t('invoices.list.col_actions')}</div>
              </div>

              <div className="mt-3 space-y-2 lg:divide-y lg:divide-slate-100 lg:space-y-0">
                {filteredInvoices.length === 0 ? (
                  <div className="p-8 text-center text-sm text-secondary">
                    {t('invoices.list.empty')}
                  </div>
                ) : (
                  filteredInvoices.map((inv) => (
                    <InvoiceHistoryRow
                      key={inv.id}
                      id={inv.id}
                      invoiceNumber={inv.invoiceNumber}
                      client={inv.client}
                      date={inv.date}
                      amount={inv.amount}
                      currencySymbol={currencySymbol}
                      invoicePrefix={invoicePrefix}
                      onView={inv.onView}
                      onEdit={() => {
                        setSelectedInvoiceToEdit({
                          id: inv.id,
                          invoiceNumber: inv.invoiceNumber,
                          client: inv.client,
                          amount: inv.amount,
                          date: inv.date,
                        });
                        setIsEditItemModalOpen(true);
                      }}
                      onDelete={() =>
                        openDeleteConfirmation(inv.id, inv.invoiceNumber)
                      }
                    />
                  ))
                )}
              </div>
            </section>
          </>
        )}
      </main>

      <EditInvoiceModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        currentData={invoiceHeader}
        onSave={handleSaveHeaderSettings}
      />

      <AddInvoiceModal
        isOpen={isAddModalOpen}
        initialData={invoicePrefill}
        onClose={() => {
          setIsAddModalOpen(false);
          setInvoicePrefill(null);
        }}
        onSave={handleSaveNewInvoice}
      />

      <EditInvoiceItemModal
        isOpen={isEditItemModalOpen}
        onClose={() => setIsEditItemModalOpen(false)}
        invoiceData={selectedInvoiceToEdit}
        onSave={handleUpdateInvoiceData}
      />

      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setInvoiceToDelete(null);
        }}
        onConfirm={handleConfirmDeleteInvoice}
        invoiceNumber={invoiceToDelete?.number}
        invoiceId={invoiceToDelete?.id}
      />
    </div>
  );
};

export default InvoicesPage;
