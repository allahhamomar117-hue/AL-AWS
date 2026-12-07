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
    <div className="grid grid-cols-2 gap-y-2 gap-x-3 lg:grid-cols-5 items-center p-4 border-b border-secondaryLighter dark:border-primary/20 hover:bg-secondaryLighter/10 dark:hover:bg-primary/30 transition-colors text-start text-xs md:text-sm text-secondary dark:text-secondaryLight font-medium">
      <div
        className="flex items-center justify-start lg:justify-end gap-1 font-mono font-bold text-gray-900 dark:text-surface"
        dir="ltr"
      >
        <span>{currencySymbol}</span>
        <span className="select-all">
          {amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </span>
      </div>

      <div
        className="text-secondary/80 dark:text-secondaryLight/80 font-mono text-center"
        dir="ltr"
      >
        {new Date(date).toLocaleDateString('en-GB')}
      </div>

      <div className="text-primary dark:text-surface font-bold truncate px-2 text-center">
        {client}
      </div>

      <div className="text-secondary/60 dark:text-secondaryLight/50 font-mono text-center">
        {formatInvoiceNumber(invoiceNumber, id).replace(
          /^#/,
          `#${invoicePrefix}`
        )}
      </div>

      <div className="col-span-2 lg:col-span-1 flex items-center justify-end gap-1.5">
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
    <div className="min-h-screen bg-background dark:bg-primary p-4 md:p-6 font-cairo flex transition-colors duration-300">
      <main className="flex-1 min-w-0 overflow-y-auto">
        <nav
          aria-label="أقسام الفواتير"
          className="mx-auto mb-4 grid max-w-5xl grid-cols-1 gap-1 rounded-xl border border-secondaryLighter bg-surface p-1 dark:border-primary/30 dark:bg-primaryDark sm:grid-cols-3"
        >
          <button
            type="button"
            aria-pressed={activeTab === 'invoices'}
            onClick={() => setActiveTab('invoices')}
            className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-bold transition-colors ${
              activeTab === 'invoices'
                ? 'bg-primary-600 text-white'
                : 'text-secondary hover:bg-secondaryLighter/40 dark:text-secondaryLight'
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
                : 'text-secondary hover:bg-secondaryLighter/40 dark:text-secondaryLight'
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
                : 'text-secondary hover:bg-secondaryLighter/40 dark:text-secondaryLight'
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
            <section className="bg-surface dark:bg-primaryDark rounded-2xl shadow-sm border border-secondaryLight dark:border-primary/40 p-4 sm:p-6 md:p-8 mb-8 max-w-4xl mx-auto relative overflow-hidden transition-all duration-200 hover:shadow-md">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-gray-100 dark:border-primary/20 pb-6 mb-6">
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

              <div className="flex flex-col sm:flex-row justify-start items-stretch gap-4">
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
                  className="bg-primary-600 dark:bg-primary-500 text-white font-bold text-xs px-5 py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-primary-700 transition active:scale-95 shadow-sm cursor-pointer"
                >
                  <span>{t('invoices.list.add_invoice')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(true)}
                  className="border border-secondaryLighter dark:border-primary/40 text-primary dark:text-primaryLight font-bold text-xs px-5 py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-primaryLight/20 dark:hover:bg-primary/50 transition active:scale-95 shadow-sm cursor-pointer"
                >
                  <span>{t('invoices.list.edit_factory')}</span>
                </button>
              </div>
            </section>

            <section className="bg-surface dark:bg-primaryDark rounded-2xl shadow-sm border border-secondaryLighter dark:border-primary/20 p-6 max-w-4xl mx-auto transition-all duration-200 hover:shadow-md">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2 text-primary dark:text-surface">
                  <LuHistory className="w-4 h-4 text-secondary dark:text-secondaryLight" />
                  <h3 className="font-black text-base">
                    {t('invoices.list.recent')}
                  </h3>
                </div>
              </div>

              <div className="hidden lg:grid grid-cols-5 bg-secondaryLighter dark:bg-primary p-3 rounded-xl text-xs font-bold text-secondary dark:text-secondaryLight tracking-wider">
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

              <div className="divide-y divide-secondaryLighter/40 dark:divide-primary/10">
                {recentInvoices.length === 0 ? (
                  <div className="p-8 text-center text-sm text-secondary">
                    {t('invoices.list.empty')}
                  </div>
                ) : (
                  recentInvoices.map((inv) => (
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
