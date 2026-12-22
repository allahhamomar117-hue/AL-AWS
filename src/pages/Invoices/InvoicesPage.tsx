import React, { useCallback, useState, useEffect } from 'react';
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
import { useTenant } from '../../shared/contexts/tenantState';
import { saveProductStock } from '../Inventory/useInventory';
import {
  formatInvoiceNumber,
  getNextInvoiceNumber,
  syncInvoiceCounter,
} from './invoiceNumber';

interface InvoiceRowProps {
  id: string;
  invoiceType: 'customer' | 'products';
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

interface InvoiceItemTypeRow {
  invoice_id: string;
  product_id: number | null;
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
    <article
      role="button"
      tabIndex={0}
      onClick={onView}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onView();
        }
      }}
      className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-sm hover:border-[#0044AA]/40"
    >
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 font-mono text-xs font-bold text-slate-500">
            {formatInvoiceNumber(invoiceNumber, id).replace(
              /^#/,
              `#${invoicePrefix}`
            )}
          </span>
          <span className="truncate font-bold text-slate-900">{client}</span>
        </div>
        <span
          className="shrink-0 font-mono font-black text-slate-900"
          dir="ltr"
        >
          {currencySymbol}{' '}
          {amount.toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <time className="text-xs text-slate-500" dir="ltr">
          {new Date(date).toLocaleDateString('en-GB')}
        </time>
        <div className="flex items-center gap-1.5">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onView();
            }}
            title={t('invoices.list.view')}
            className="flex h-8 w-8 min-h-8 items-center justify-center rounded-lg bg-blue-50 p-0 text-blue-600 hover:bg-blue-100"
          >
            <LuEye className="w-4 h-4" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit?.();
            }}
            title={t('invoices.list.edit')}
            className="flex h-8 w-8 min-h-8 items-center justify-center rounded-lg bg-amber-50 p-0 text-amber-600 hover:bg-amber-100"
          >
            <LuPencil className="w-4 h-4" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.();
            }}
            title={t('invoices.list.delete')}
            className="flex h-8 w-8 min-h-8 items-center justify-center rounded-lg bg-rose-50 p-0 text-rose-600 hover:bg-rose-100"
          >
            <LuTrash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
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
  const [invoicePrefill, setInvoicePrefill] = useState<InvoicePrefill | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<
    'invoices' | 'products' | 'quotes' | 'deliveries'
  >('invoices');
  const [showHistory, setShowHistory] = useState(false);
  const [invoiceType, setInvoiceType] = useState<'customer' | 'products'>(
    'customer'
  );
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

  const openInvoiceForm = (type: 'customer' | 'products') => {
    if (isDemoGuest) {
      notifyDemoBlocked();
      return;
    }
    setInvoiceType(type);
    setInvoicePrefill(null);
    setShowHistory(false);
    setActiveTab(type === 'customer' ? 'invoices' : 'products');
  };

  const filteredInvoices = recentInvoices.filter(
    (invoice) =>
      invoice.invoiceType ===
        (activeTab === 'products' ? 'products' : 'customer') &&
      `${invoice.client} ${invoice.date} ${invoice.invoiceNumber ?? ''} ${invoice.amount}`
        .toLocaleLowerCase()
        .includes(invoiceSearch.trim().toLocaleLowerCase())
  );

  const fetchInvoicesPageData = useCallback(async () => {
    try {
      const { data: settingsData } = await supabase
        .from('invoice_settings')
        .select('*')
        .eq('id', 1)
        .single();
      const nextCurrencySymbol = '$';
      setCurrencySymbol(nextCurrencySymbol);

      // الأحدث أولاً: التاريخ ثم رقم الفاتورة (created_at قد لا يكون موجوداً بكل النسخ،
      // فنرتب به لاحقاً على العميل إذا رجع ضمن الصف)
      const { data: invoicesData } = await supabase
        .from('invoices')
        .select('*')
        .eq('company_id', companyId)
        .order('date', { ascending: false })
        .order('invoice_number', { ascending: false, nullsFirst: false });
      const { data: invoiceItemsData } = await supabase
        .from('invoice_items')
        .select('invoice_id, product_id')
        .eq('company_id', companyId);
      const productInvoiceIds = new Set(
        ((invoiceItemsData ?? []) as InvoiceItemTypeRow[])
          .filter((item) => item.product_id !== null)
          .map((item) => item.invoice_id)
      );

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
          invoiceType: productInvoiceIds.has(inv.id) ? 'products' : 'customer',
          invoiceNumber: inv.invoice_number,
          createdAt: inv.created_at ?? null,
          client: inv.client_name,
          date: inv.date,
          amount: Number(inv.amount),
          currencySymbol: nextCurrencySymbol,
          onView: () => navigate(`${routePrefix}/invoices/${inv.id}`),
        }));
        setRecentInvoices(mappedInvoices.sort(sortNewestFirst));
      }
    } catch (err) {
      console.error('Error fetching invoices data:', err);
    }
    setLoading(false);
  }, [companyId, navigate, routePrefix]);

  useEffect(() => {
    void fetchInvoicesPageData();
  }, [fetchInvoicesPageData]);

  useEffect(() => {
    const routeState = location.state;
    if (typeof routeState !== 'object' || routeState === null) return;
    const invoiceRouteState = routeState as {
      openInvoiceModal?: boolean;
      invoicePrefill?: InvoicePrefill;
      activeInvoiceTab?: 'invoices' | 'products' | 'quotes' | 'deliveries';
    };
    if (invoiceRouteState.activeInvoiceTab) {
      setActiveTab(invoiceRouteState.activeInvoiceTab);
      setInvoiceType(
        invoiceRouteState.activeInvoiceTab === 'products'
          ? 'products'
          : 'customer'
      );
      setShowHistory(false);
    }
    if (invoiceRouteState.openInvoiceModal) {
      setInvoicePrefill(invoiceRouteState.invoicePrefill ?? null);
      setInvoiceType('customer');
      setActiveTab('invoices');
      setShowHistory(false);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.key, location.pathname, location.state, navigate]);

  const handleUpdateInvoiceData = async (
    id: string,
    updatedData: { client: string; amount: number; date: string }
  ) => {
    try {
      const { data: updatedInvoice, error } = await supabase
        .from('invoices')
        .update({
          client_name: updatedData.client,
          amount: updatedData.amount,
          usd_amount: updatedData.amount,
          date: updatedData.date,
        })
        .eq('id', id)
        .eq('company_id', companyId)
        .select('id')
        .single();

      if (!error && updatedInvoice?.id === id) {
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
        const message = error?.message ?? 'لم يتم العثور على الفاتورة المطلوبة.';
        console.error('خطأ أثناء تحديث بيانات الفاتورة:', error ?? message);
        alert(message);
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
        alert(error.message);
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
        delivery_note_id: mainInvoiceData.delivery_note_id ?? null,
        delivery_note_reference:
          mainInvoiceData.delivery_note_reference ?? null,
        delivery_signature_data_url:
          mainInvoiceData.delivery_signature_data_url ?? null,
        delivery_signer_name: mainInvoiceData.delivery_signer_name ?? null,
        delivery_signed_at: mainInvoiceData.delivery_signed_at ?? null,
      };

      // 2. إدخال الفاتورة الأساسية
      const { data: insertedInvoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert([payloadToSave])
        .select()
        .single();

      if (invoiceError) {
        console.error('خطأ أثناء حفظ الفاتورة الأساسية:', invoiceError);
        alert(`${t('invoices.list.err_save')} ${invoiceError.message}`);
        return false;
      }
      if (
        !insertedInvoice ||
        typeof insertedInvoice.id !== 'string' ||
        insertedInvoice.id.trim() === ''
      ) {
        const message = 'لم يتم إرجاع معرف صالح للفاتورة المحفوظة.';
        console.error(message, insertedInvoice);
        alert(message);
        return false;
      }
      const createdInvoiceId = insertedInvoice.id;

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
          invoice_id: createdInvoiceId, // ربط كل صنف بمعرف الفاتورة الجديدة
        }));

        const { error: itemsError } = await supabase
          .from('invoice_items')
          .insert(itemsToInsert);

        if (itemsError) {
          console.error('خطأ في حفظ منتجات الفاتورة:', itemsError);
          throw new Error(itemsError.message);
        }

        // 4. خصم الكميات من المستودع لكل منتج تم اختياره
        for (const item of items) {
          if (item.product_id) {
            const { data: productData, error: fetchError } = await supabase
              .from('products')
              .select('stock')
              .eq('id', item.product_id)
              .eq('company_id', companyId)
              .single();

            if (fetchError) throw new Error(fetchError.message);
            if (productData) {
              const newStock = Number(productData.stock) - item.item_quantity;
              await saveProductStock(
                companyId,
                item.product_id,
                newStock,
                `خصم فاتورة رقم ${insertedInvoice.invoice_number}`
              );
            }
          }
        }
      }

      // 5. تسجيل المعاملات وتحديث رصيد الزبون
      if (customer_id) {
        const { data: persistedInvoice, error: invoiceLookupError } =
          await supabase
            .from('invoices')
            .select('id')
            .eq('id', createdInvoiceId)
            .eq('company_id', companyId)
            .single();

        if (invoiceLookupError || persistedInvoice?.id !== createdInvoiceId) {
          throw new Error(
            invoiceLookupError?.message ??
              'تعذر التحقق من وجود الفاتورة قبل ربط حركة العميل بها.'
          );
        }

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
              usd_amount: Math.abs(invoiceData.amount),
              date: new Date().toISOString().split('T')[0],
              status: 'completed',
              linked_invoice_id: createdInvoiceId,
              paid_amount: 0,
            },
          ]);

        if (txError) throw new Error(txError.message);

        const { data: customerData, error: fetchError } = await supabase
          .from('customers')
          .select('balance')
          .eq('id', customer_id)
          .single();

        if (fetchError) throw new Error(fetchError.message);
        if (customerData) {
          const currentBalance = Number(customerData.balance) || 0;
          const newBalance = currentBalance + Number(invoiceData.amount);

          const { error: balanceError } = await supabase
            .from('customers')
            .update({ balance: newBalance })
            .eq('id', customer_id)
            .eq('company_id', companyId);

          if (balanceError) throw new Error(balanceError.message);
        }
      }

      if (insertedInvoice) {
        setRecentInvoices((prev) =>
          [
            {
              id: createdInvoiceId,
              invoiceType,
              invoiceNumber: insertedInvoice.invoice_number,
              createdAt: insertedInvoice.created_at ?? new Date().toISOString(),
              client: insertedInvoice.client_name,
              date: insertedInvoice.date,
              amount: Number(insertedInvoice.amount),
              onView: () =>
                navigate(`${routePrefix}/invoices/${createdInvoiceId}`),
            },
            ...prev,
          ]
            .sort(sortNewestFirst)
            .slice(0, 10)
        );

        navigate(`${routePrefix}/invoices/${createdInvoiceId}`);
        return true;
      }

      return false;
    } catch (error) {
      console.error('خطأ غير متوقع:', error);
      alert(
        error instanceof Error
          ? error.message
          : t('invoices.list.err_unexpected')
      );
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
    <div className="min-h-screen bg-transparent p-4 font-cairo sm:p-6">
      <main className="mx-auto min-w-0 max-w-7xl space-y-6">
        <header className="flex items-center justify-between gap-3">
          <div className="hidden md:block">
            <h1 className="text-2xl font-black text-slate-900">الفواتير</h1>
            {activeTab === 'invoices' && (
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#0044AA]">
                {t('invoices.list.next_invoice_no')} #{invoicePrefix}
                {invoiceHeader.invoiceNumber}
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(true)}
                  aria-label={t('invoices.list.edit_factory')}
                  title={t('invoices.list.edit_factory')}
                  className="flex h-6 w-6 min-h-6 items-center justify-center rounded-full p-0 text-[#0044AA] hover:bg-blue-100"
                >
                  <LuPencil aria-hidden="true" size={12} />
                </button>
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistory((current) => !current)}
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <LuHistory aria-hidden="true" size={14} />
              {showHistory ? 'العودة إلى النموذج' : 'السجل'}
            </button>
          </div>
        </header>
        <nav
          aria-label="أقسام الفواتير"
          className="sticky top-14 z-30 mb-4 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm sm:grid-cols-2 md:top-0 md:mb-0 md:grid-cols-4 md:gap-1 md:p-1"
        >
          <button
            type="button"
            aria-pressed={activeTab === 'invoices'}
            onClick={() => openInvoiceForm('customer')}
            className={`min-h-10 rounded-xl border border-slate-200/80 px-4 py-3 text-center text-[14px] font-semibold leading-snug transition-colors md:rounded-lg md:border-transparent md:px-3 md:py-0 md:text-sm md:font-bold md:leading-normal ${
              activeTab === 'invoices'
                ? 'bg-primary-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 md:border-transparent'
            }`}
          >
            فاتورة للعميل
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'products'}
            onClick={() => openInvoiceForm('products')}
            className={`min-h-10 rounded-xl border border-slate-200/80 px-4 py-3 text-center text-[14px] font-semibold leading-snug transition-colors md:rounded-lg md:border-transparent md:px-3 md:py-0 md:text-sm md:font-bold md:leading-normal ${
              activeTab === 'products'
                ? 'bg-primary-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 md:border-transparent'
            }`}
          >
            فاتورة منتجات
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'quotes'}
            onClick={() => {
              setActiveTab('quotes');
              setShowHistory(false);
            }}
            className={`min-h-10 rounded-xl border border-slate-200/80 px-4 py-3 text-center text-[14px] font-semibold leading-snug transition-colors md:rounded-lg md:border-transparent md:px-3 md:py-0 md:text-sm md:font-bold md:leading-normal ${
              activeTab === 'quotes'
                ? 'bg-primary-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 md:border-transparent'
            }`}
          >
            عروض الأسعار (قبل الاعتماد)
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'deliveries'}
            onClick={() => {
              setActiveTab('deliveries');
              setShowHistory(false);
            }}
            className={`min-h-10 rounded-xl border border-slate-200/80 px-4 py-3 text-center text-[14px] font-semibold leading-snug transition-colors md:rounded-lg md:border-transparent md:px-3 md:py-0 md:text-sm md:font-bold md:leading-normal ${
              activeTab === 'deliveries'
                ? 'bg-primary-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 md:border-transparent'
            }`}
          >
            إشعارات التسليم (دفعات الشحن)
          </button>
        </nav>
        {showHistory && (
          <label className="relative block">
            <span className="sr-only">البحث في السجل</span>
            <input
              type="search"
              value={invoiceSearch}
              onChange={(event) => setInvoiceSearch(event.target.value)}
              placeholder="ابحث بالرقم أو العميل أو التاريخ أو الاسم"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-primary-500"
            />
          </label>
        )}
        {activeTab === 'quotes' ? (
          <PriceQuotesTab
            historyOnly={showHistory}
            searchTerm={invoiceSearch}
            onEditQuote={() => setShowHistory(false)}
            onConvertToInvoice={(draft) => {
              setInvoiceType('customer');
              setInvoicePrefill(draft);
              setActiveTab('invoices');
              setShowHistory(false);
            }}
          />
        ) : activeTab === 'deliveries' ? (
          <DeliveryNotesTab
            historyOnly={showHistory}
            searchTerm={invoiceSearch}
            onConvertToInvoice={(prefill) => {
              if (isDemoGuest) {
                notifyDemoBlocked();
                return;
              }
              setInvoiceType('customer');
              setInvoicePrefill(prefill);
              setActiveTab('invoices');
              setShowHistory(false);
            }}
          />
        ) : showHistory ? (
          <>
            <section className="w-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2 text-primary dark:text-surface">
                  <LuHistory className="w-4 h-4 text-secondary dark:text-secondaryLight" />
                  <h3 className="font-black text-base">
                    {activeTab === 'products'
                      ? 'سجل فواتير المنتجات'
                      : 'سجل فواتير العملاء'}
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
                      invoiceType={inv.invoiceType}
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
        ) : null}
      </main>

      <EditInvoiceModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        currentData={invoiceHeader}
        onSave={handleSaveHeaderSettings}
      />

      <AddInvoiceModal
        isOpen={
          !showHistory && (activeTab === 'invoices' || activeTab === 'products')
        }
        initialData={invoicePrefill}
        initialInvoiceType={invoiceType}
        onClose={() => {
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
