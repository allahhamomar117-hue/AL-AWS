import React, { useCallback, useState, useEffect } from 'react';
import PageSkeleton, { LoadError } from '../../shared/components/PageSkeleton';
import {
  PAGE_CONTENT_CLASS,
  PAGE_HISTORY_ACTION_CLASS,
  PAGE_SEARCH_CLASS,
  PAGE_SHELL_CLASS,
  PageActionBar,
  PageTabs,
} from '../../shared/components/PageDesignSystem';
import { LuHistory, LuEye, LuPencil, LuTrash2 } from 'react-icons/lu';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';
import EditInvoiceModal from './EditInvoiceModal';
import AddInvoiceModal from './AddInvoiceModal';
import EditInvoiceItemModal from './EditInvoiceItemModal';
import DeleteConfirmModal from './DeleteConfirmModal';
import PriceQuotesTab from './PriceQuotesTab';
import DeliveryNotesTab from '../../components/DeliveryNotesTab';
import type { InvoicePrefill, NewInvoiceFormData } from './AddInvoiceModal';
import { getBrand, useTenant } from '../../shared/contexts/tenantState';
import { saveProductStock } from '../Inventory/useInventory';
import {
  formatDocumentNumber,
  formatInvoiceNumber,
  getInvoiceNumberPrefix,
  getNextInvoiceNumber,
} from './invoiceNumber';

interface InvoiceRowProps {
  id: string;
  invoiceType: 'customer' | 'products';
  invoiceNumber?: number | string | null;
  createdAt?: string | null;
  client: string;
  date: string;
  amount: number;
  currencySymbol?: string;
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
  invoiceType,
  invoiceNumber,
  client,
  date,
  amount,
  currencySymbol = '$',
  onView,
  onEdit,
  onDelete,
}) => {
  const { t } = useLang();
  const { isDemoGuest, isDemoInteractive } = useTenant();

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onView}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onView();
        }
      }}
      className="interactive-card space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-sm hover:border-[#0044AA]/40 lg:grid lg:grid-cols-5 lg:items-center lg:space-y-0"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 lg:contents">
        <div className="flex min-w-0 items-center gap-2 lg:contents">
          <span
            dir="ltr"
            className="shrink-0 font-mono text-xs font-bold text-slate-600 lg:order-4 lg:text-center"
          >
            {formatInvoiceNumber(invoiceNumber, invoiceType)}
          </span>
          <span className="wrap-anywhere font-bold text-slate-900 lg:order-3 lg:text-center">
            {client}
          </span>
        </div>
        <span
          className="shrink-0 font-mono font-black text-slate-900 lg:order-1 lg:justify-self-start"
          dir="ltr"
        >
          {currencySymbol}{' '}
          {amount.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 lg:contents">
        <time
          className="text-xs text-slate-600 lg:order-2 lg:text-center"
          dir="ltr"
        >
          {date && Number.isFinite(Date.parse(date))
            ? new Date(date).toLocaleDateString('en-GB')
            : '—'}
        </time>
        <div className="flex items-center gap-1.5 lg:order-5 lg:justify-end">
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
            disabled={isDemoGuest && !isDemoInteractive}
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
            disabled={isDemoGuest && !isDemoInteractive}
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
  const {
    companyId,
    company,
    isDemoGuest,
    isDemoInteractive,
    refreshTenant,
  } = useTenant();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, routePrefix } = useLang();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [invoicePrefill, setInvoicePrefill] = useState<InvoicePrefill | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<
    'invoices' | 'products' | 'quotes' | 'deliveries'
  >('invoices');
  const [showHistory, setShowHistory] = useState(isDemoGuest);
  const [invoiceType, setInvoiceType] = useState<'customer' | 'products'>(
    'customer'
  );
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [invoiceSearch, setInvoiceSearch] = useState('');

  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [selectedInvoiceToEdit, setSelectedInvoiceToEdit] = useState<{
    id: string;
    invoiceNumber?: number | string | null;
    invoiceType: 'customer' | 'products';
    client: string;
    amount: number;
    date: string;
  } | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<{
    id: string;
    number?: number | string | null;
    type: 'customer' | 'products';
  } | null>(null);

  const brand = getBrand(company, null, isDemoGuest, t('demo.company_name'));
  const [invoiceHeader, setInvoiceHeader] = useState({
    title: t('invoices.list.document_title'),
    factoryName: brand.name,
    address: brand.official ? 'العنوان: القدم - قبل جسر سبينة' : '',
    phone: brand.official ? '0944418415' : '',
    invoiceNumber: '1',
  });

  const [recentInvoices, setRecentInvoices] = useState<InvoiceRowProps[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState('$');

  const openInvoiceForm = (type: 'customer' | 'products') => {
    setInvoiceType(type);
    setInvoicePrefill(null);
    setShowHistory(isDemoGuest);
    setActiveTab(type === 'customer' ? 'invoices' : 'products');
  };

  const filteredInvoices = recentInvoices.filter(
    (invoice) =>
      invoice.invoiceType ===
        (activeTab === 'products' ? 'products' : 'customer') &&
      `${invoice.client} ${invoice.date} ${formatInvoiceNumber(
        invoice.invoiceNumber,
        invoice.invoiceType
      )} ${invoice.invoiceNumber ?? ''} ${invoice.amount}`
        .toLocaleLowerCase()
        .includes(invoiceSearch.trim().toLocaleLowerCase())
  );

  const fetchInvoicesPageData = useCallback(
    async (signal: AbortSignal) => {
      setLoadError(false);
      try {
        const { data: settingsData, error: settingsError } = await supabase
          .from('invoice_settings')
          .select('*')
          .eq('id', 1)
          .eq('company_id', companyId)
          .abortSignal(signal)
          .maybeSingle();
        if (signal.aborted) return;
        if (settingsError) throw settingsError;
        const nextCurrencySymbol = '$';
        setCurrencySymbol(nextCurrencySymbol);

        // الأحدث أولاً: التاريخ ثم رقم الفاتورة (created_at قد لا يكون موجوداً بكل النسخ،
        // فنرتب به لاحقاً على العميل إذا رجع ضمن الصف)
        const { data: invoicesData, error: invoicesError } = await supabase
          .from('invoices')
          .select('*')
          .eq('company_id', companyId)
          .order('date', { ascending: false })
          .order('invoice_number', { ascending: false, nullsFirst: false })
          .abortSignal(signal);
        if (invoicesError) throw invoicesError;
        const { data: invoiceItemsData, error: itemsError } = await supabase
          .from('invoice_items')
          .select('invoice_id, product_id')
          .eq('company_id', companyId)
          .abortSignal(signal);
        if (signal.aborted) return;
        if (itemsError) throw itemsError;
        const productInvoiceIds = new Set(
          ((invoiceItemsData ?? []) as InvoiceItemTypeRow[])
            .filter((item) => item.product_id !== null)
            .map((item) => item.invoice_id)
        );

        if (settingsData) {
          // الرقم القادم يُحسب من الفواتير نفسها لا من العداد،
          // حتى لا يظهر رقم قديم إذا كان العداد غير متزامن
          const upcomingNumber = await getNextInvoiceNumber(
            companyId,
            invoiceType
          );

          if (signal.aborted) return;
          setInvoiceHeader({
            title: settingsData.title ?? t('invoices.list.document_title'),
            factoryName: brand.demo
              ? brand.name
              : (settingsData.factory_name ?? brand.name),
            address: brand.demo ? '' : (settingsData.address ?? ''),
            phone: brand.demo ? '' : (settingsData.phone ?? ''),
            invoiceNumber: String(upcomingNumber),
          });
        }

        if (invoicesData) {
          const mappedInvoices: InvoiceRowProps[] = invoicesData.map((inv) => ({
            id: inv.id,
            invoiceType:
              inv.invoice_type === 'products' || productInvoiceIds.has(inv.id)
                ? 'products'
                : 'customer',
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
        if (signal.aborted) return;
        setLoadError(true);
        console.error('Error fetching invoices data:', err);
      }
      setLoading(false);
    },
    [brand.demo, brand.name, companyId, invoiceType, navigate, routePrefix, t]
  );

  useEffect(() => {
    const request = new AbortController();
    void fetchInvoicesPageData(request.signal);
    return () => request.abort();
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
      setShowHistory(isDemoGuest);
    }
    if (
      (!isDemoGuest || isDemoInteractive) &&
      invoiceRouteState.openInvoiceModal
    ) {
      setInvoicePrefill(invoiceRouteState.invoicePrefill ?? null);
      setInvoiceType('customer');
      setActiveTab('invoices');
      setShowHistory(false);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [
    isDemoGuest,
    isDemoInteractive,
    location.key,
    location.pathname,
    location.state,
    navigate,
  ]);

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
        const message =
          error?.message ?? t('invoices.view.not_found');
        console.error('خطأ أثناء تحديث بيانات الفاتورة:', error ?? message);
        alert(message);
      }
    } catch (err) {
      console.error('حدث خطأ غير متوقع أثناء التعديل:', err);
    }
  };

  const openDeleteConfirmation = (
    id: string,
    invoiceNumber: number | string | null | undefined,
    type: 'customer' | 'products'
  ) => {
    setInvoiceToDelete({ id, number: invoiceNumber, type });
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
      const { items, customer_id, delivery_note_ids, ...mainInvoiceData } =
        invoiceData;

      // 1.b حجز الرقم التسلسلي التالي (#1003 → #1004)
      const nextInvoiceNumber = await getNextInvoiceNumber(
        companyId,
        invoiceType
      );

      // تجهيز بيانات الفاتورة الأساسية (بدون customer_id لأنه يسبب خطأ في جدول invoices)
      const payloadToSave = {
        company_id: companyId,
        ...mainInvoiceData,
        invoice_number: nextInvoiceNumber,
        invoice_type: invoiceType,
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

      if (delivery_note_ids && delivery_note_ids.length > 0) {
        const { data: linkedNotes, error: linkError } = await supabase
          .from('delivery_notes')
          .update({ invoice_id: createdInvoiceId })
          .eq('company_id', companyId)
          .is('invoice_id', null)
          .in('id', delivery_note_ids)
          .select('id');

        if (linkError) {
          throw new Error(
            `تعذر ربط إشعارات التسليم بالفاتورة: ${linkError.message}`
          );
        }
        if ((linkedNotes ?? []).length !== delivery_note_ids.length) {
          throw new Error(
            'تعذر ربط جميع إشعارات التسليم؛ ربما تمت فوترتها في عملية أخرى.'
          );
        }
      }

      // تقديم العداد ليعرض الرقم القادم بترويسة الصفحة
      const upcomingNumber = await getNextInvoiceNumber(companyId, invoiceType);
      setInvoiceHeader((prev) => ({
        ...prev,
        invoiceNumber: String(upcomingNumber),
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
                `خصم فاتورة رقم ${formatDocumentNumber(
                  getInvoiceNumberPrefix(invoiceType),
                  insertedInvoice.invoice_number
                )}`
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
                number: formatDocumentNumber(
                  getInvoiceNumberPrefix(invoiceType),
                  insertedInvoice.invoice_number
                ),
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
          .eq('company_id', companyId)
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
        })
        .eq('id', 1)
        .eq('company_id', companyId);

      if (error) throw error;
      setInvoiceHeader(newData);
      setIsEditModalOpen(false);
      await refreshTenant();
    } catch (err) {
      console.error('Error updating settings:', err);
      alert('تعذر تحديث بيانات ترويسة الفاتورة.');
    }
  };

  if (loadError) return <LoadError />;
  if (loading) {
    return <PageSkeleton variant="table" />;
  }

  return (
    <div className={PAGE_SHELL_CLASS}>
      <main className={PAGE_CONTENT_CLASS}>
        <PageActionBar
          title={
            <div className="hidden md:block">
              <h1 className="text-2xl font-black text-slate-900">
                {t('invoices.list.page_title')}
              </h1>
              {activeTab === 'invoices' && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#0044AA]">
                  {t('invoices.list.next_invoice_no')}{' '}
                  {formatDocumentNumber(
                    getInvoiceNumberPrefix(invoiceType),
                    invoiceHeader.invoiceNumber
                  )}
                  <button
                    type="button"
                    disabled={brand.demo}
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
          }
          actions={
            isDemoGuest && !isDemoInteractive ? (
              <span className="text-sm font-bold text-slate-600">
                {t('invoices.list.read_only')}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setShowHistory((current) => !current)}
                className={PAGE_HISTORY_ACTION_CLASS}
              >
                <LuHistory aria-hidden="true" size={14} />
                {showHistory
                  ? t('invoices.list.show_form')
                  : t('invoices.list.history')}
              </button>
            )
          }
        />
        <PageTabs
          items={[
            { id: 'invoices', label: t('invoices.list.tab_customer') },
            { id: 'products', label: t('invoices.list.tab_products') },
            { id: 'quotes', label: t('invoices.list.tab_quotes') },
            { id: 'deliveries', label: t('invoices.list.tab_deliveries') },
          ]}
          activeId={activeTab}
          onChange={(id) => {
            if (id === 'invoices') openInvoiceForm('customer');
            else if (id === 'products') openInvoiceForm('products');
            else {
              setActiveTab(id);
              setShowHistory(isDemoGuest);
            }
          }}
          label={t('invoices.list.tabs_label')}
          className="sticky top-14 z-30 md:top-0 md:grid-cols-4"
        />
        {showHistory && (
          <label className="relative block">
            <span className="sr-only">{t('invoices.list.search_history')}</span>
            <input
              type="search"
              value={invoiceSearch}
              onChange={(event) => setInvoiceSearch(event.target.value)}
              placeholder={t('invoices.list.search_placeholder')}
              className={`${PAGE_SEARCH_CLASS} ps-4`}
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
          />
        ) : showHistory ? (
          <>
            <section className="w-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2 text-primary dark:text-surface">
                  <LuHistory className="w-4 h-4 text-secondary dark:text-secondaryLight" />
                  <h3 className="font-black text-base">
                    {activeTab === 'products'
                      ? t('invoices.list.product_invoices')
                      : t('invoices.list.customer_invoices')}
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
                    {t(
                      invoiceSearch.trim()
                        ? 'invoices.list.no_matches'
                        : 'invoices.list.empty'
                    )}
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
                      onView={inv.onView}
                      onEdit={() => {
                        setSelectedInvoiceToEdit({
                          id: inv.id,
                          invoiceNumber: inv.invoiceNumber,
                          invoiceType: inv.invoiceType,
                          client: inv.client,
                          amount: inv.amount,
                          date: inv.date,
                        });
                        setIsEditItemModalOpen(true);
                      }}
                      onDelete={() =>
                        openDeleteConfirmation(
                          inv.id,
                          inv.invoiceNumber,
                          inv.invoiceType
                        )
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
        invoiceType={invoiceToDelete?.type ?? 'customer'}
      />
    </div>
  );
};

export default InvoicesPage;
