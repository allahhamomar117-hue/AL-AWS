import React, { useState, useEffect } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import PrintLayout from '../../components/print/PrintLayout';
import { LuArrowRight, LuWallet, LuRotateCcw, LuX } from 'react-icons/lu';
import PrintButton from '../../components/ui/PrintButton';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/tenantState';

interface InvoiceItem {
  id: string | number;
  productId?: string | number;
  title: string;
  subTitle?: string;
  reference?: string;
  materialType?: string;
  materialQty?: string;
  quantity: number;
  itemWeight?: string;
  itemTime?: string;
  totalTime?: string;
  price: number;
  total: number;
}

interface FullInvoiceData {
  invoiceNumber: string | number;
  clientName: string;
  clientAddress: string;
  subTotal: number;
  discount: number;
  finalTotal: number;
  paidAmount: number;
  notes: string;
  vehicleNumber?: string;
  deliveryNoteId?: string;
  deliveryNoteReference?: string;
  deliverySignatureDataUrl?: string;
  deliverySignerName?: string;
  deliverySignedAt?: string;
  date: string;
  items: InvoiceItem[];
}

interface LocationRouterState {
  isNewInvoice?: boolean;
  clientName?: string;
  clientAddress?: string;
  initialDiscount?: string;
  notes?: string;
  itemTitle?: string;
  itemSubTitle?: string;
  itemReference?: string;
  itemMaterialType?: string;
  itemMaterialQty?: string;
  itemQuantity?: number;
  itemItemWeight?: string;
  itemItemTime?: string;
  itemTotalTime?: string;
  itemPrice?: number;
}

const arabicOnes = [
  'صفر',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];

const arabicTens = [
  '',
  '',
  'عشرون',
  'ثلاثون',
  'أربعون',
  'خمسون',
  'ستون',
  'سبعون',
  'ثمانون',
  'تسعون',
];

const integerToArabicWords = (value: number): string => {
  const number = Math.floor(Math.abs(value));
  if (number === 0) return arabicOnes[0];

  const hundreds = [
    '',
    'مئة',
    'مئتان',
    'ثلاثمئة',
    'أربعمئة',
    'خمسمئة',
    'ستمئة',
    'سبعمئة',
    'ثمانمئة',
    'تسعمئة',
  ];
  const scales = ['', 'ألف', 'مليون', 'مليار'];
  const scaleDuals = ['', 'ألفان', 'مليونان', 'ملياران'];
  const scalePlurals = ['', 'آلاف', 'ملايين', 'مليارات'];
  const parts: string[] = [];
  let remainder = number;
  let scaleIndex = 0;

  while (remainder > 0 && scaleIndex < scales.length) {
    const group = remainder % 1000;
    if (group > 0) {
      const groupParts: string[] = [];
      const hundred = Math.floor(group / 100);
      const rest = group % 100;
      if (hundred > 0) groupParts.push(hundreds[hundred]);
      if (rest > 0) {
        const words =
          rest < 20
            ? arabicOnes[rest]
            : rest % 10 === 0
              ? arabicTens[Math.floor(rest / 10)]
              : `${arabicOnes[rest % 10]} و ${arabicTens[Math.floor(rest / 10)]}`;
        groupParts.push(words);
      }
      let groupText = groupParts.join(' و ');
      if (scaleIndex > 0) {
        const scaleName = scales[scaleIndex];
        const scaleText =
          group === 1
            ? scaleName
            : group === 2
              ? scaleDuals[scaleIndex]
              : group < 11
                ? `${arabicOnes[group]} ${scalePlurals[scaleIndex]}`
                : `${groupText} ${scaleName}`;
        groupText = scaleText;
      }
      parts.unshift(groupText);
    }
    remainder = Math.floor(remainder / 1000);
    scaleIndex += 1;
  }

  return parts.join(' و ');
};

const formatAmountInArabicWords = (amount: number, currencySymbol: string) => {
  const fixedAmount = Math.abs(amount).toFixed(2).split('.');
  const wholeAmount = Number(fixedAmount[0]);
  const minorAmount = Number(fixedAmount[1]);
  const currencyName = currencySymbol === '$' ? 'دولار أمريكي' : 'ليرة سورية';
  const minorName = currencySymbol === '$' ? 'سنت' : 'قرش';
  const minorText =
    minorAmount > 0
      ? ` و ${integerToArabicWords(minorAmount)} ${minorName}`
      : '';
  return `${integerToArabicWords(wholeAmount)} ${currencyName}${minorText} فقط لا غير`;
};

const InvoiceViewPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, isArabic } = useLang();
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { company, companyId } = useTenant();
  const routerState = location.state as LocationRouterState | null;

  const [invoiceData, setInvoiceData] = useState<FullInvoiceData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [invoiceContact, setInvoiceContact] = useState({
    address: '',
    phone: '',
  });
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [invoicePrefix, setInvoicePrefix] = useState('');
  const [returnedQuantities, setReturnedQuantities] = useState<
    Record<string, number>
  >({});
  const [returnTotal, setReturnTotal] = useState(0);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [returnSelections, setReturnSelections] = useState<
    Record<string, number>
  >({});
  const [returnNote, setReturnNote] = useState('');
  const [isSavingReturn, setIsSavingReturn] = useState(false);
  const [returnError, setReturnError] = useState('');

  useEffect(() => {
    const fetchInvoiceDetails = async () => {
      const { data: settingsData } = await supabase
        .from('invoice_settings')
        .select('address, phone, invoice_prefix')
        .eq('id', 1)
        .eq('company_id', companyId)
        .maybeSingle();
      if (settingsData) {
        setInvoiceContact({
          address: settingsData.address,
          phone: settingsData.phone,
        });
        setInvoicePrefix(settingsData.invoice_prefix ?? '');
      }
      setCurrencySymbol('$');
      if (routerState && (routerState.isNewInvoice || routerState.itemTitle)) {
        const qty = Number(routerState.itemQuantity) || 1;
        const price = Number(routerState.itemPrice) || 0;
        const itemTotalValue = qty * price;
        const discountValue = Number(routerState.initialDiscount || 0);
        const finalTotalValue = itemTotalValue - discountValue;

        setInvoiceData({
          invoiceNumber: id || t('invoices.view.generating'),
          clientName: routerState.clientName || t('invoices.view.new_company'),
          clientAddress:
            routerState.clientAddress || t('invoices.view.default_city'),
          subTotal: itemTotalValue,
          discount: discountValue,
          finalTotal: finalTotalValue,
          paidAmount: 0,
          notes: routerState.notes || '',
          date: new Date().toISOString().split('T')[0],
          items: [
            {
              id: 1,
              title: routerState.itemTitle || t('invoices.view.custom_item'),
              subTitle: routerState.itemSubTitle,
              reference: routerState.itemReference,
              materialType: routerState.itemMaterialType,
              materialQty: routerState.itemMaterialQty,
              quantity: qty,
              itemWeight: routerState.itemItemWeight,
              itemTime: routerState.itemItemTime,
              totalTime: routerState.itemTotalTime,
              price: price,
              total: itemTotalValue,
            },
          ],
        });
        setLoading(false);
        return;
      }

      if (id) {
        try {
          // التعديل هنا: جلب الفاتورة مع جميع الأصناف المرتبطة بها من جدول invoice_items
          const { data, error } = await supabase
            .from('invoices')
            .select(
              `
              *,
              invoice_items (*)
            `
            )
            .eq('id', id)
            .single();

          if (!error && data) {
            const finalAmt = Number(data.amount) || 0;
            const discAmt = Number(data.discount) || 0;

            let mappedItems: InvoiceItem[] = [];
            let calculatedSubTotal = 0;

            // إذا كانت الفاتورة تحتوي على أصناف في الجدول الجديد
            if (data.invoice_items && data.invoice_items.length > 0) {
              mappedItems = data.invoice_items.map(
                (item: Record<string, unknown>, index: number) => {
                  const qty = Number(item.item_quantity) || 1;
                  const price = Number(item.item_price) || 0;
                  const itemTotalValue = qty * price;
                  calculatedSubTotal += itemTotalValue;

                  return {
                    id: String(item.id ?? index + 1),
                    productId: item.product_id as string | number | undefined,
                    title: item.item_title || t('invoices.view.unknown_item'),
                    subTitle: item.item_subtitle || undefined,
                    reference: item.item_reference || undefined,
                    materialType: item.item_material_type || undefined,
                    materialQty: item.item_material_qty || undefined,
                    quantity: qty,
                    itemWeight: item.item_weight || undefined,
                    itemTime: item.item_time || undefined,
                    totalTime: item.item_total_time || undefined,
                    price: price,
                    total: itemTotalValue,
                  };
                }
              );
            }

            const { data: returnRows, error: returnRowsError } = await supabase
              .from('invoice_item_returns')
              .select('invoice_item_id, quantity, amount')
              .eq('invoice_id', id)
              .eq('company_id', companyId);
            if (!returnRowsError && returnRows) {
              const returned = returnRows.reduce(
                (summary, row: Record<string, unknown>) => {
                  const itemId = String(row.invoice_item_id);
                  summary.quantities[itemId] =
                    (summary.quantities[itemId] || 0) +
                    Number(row.quantity || 0);
                  summary.total += Number(row.amount || 0);
                  return summary;
                },
                { quantities: {} as Record<string, number>, total: 0 }
              );
              setReturnedQuantities(returned.quantities);
              setReturnTotal(returned.total);
            }
            // توافق رجعي (Fallback): إذا كانت الفاتورة قديمة والبيانات لا تزال في جدول invoices الرئيسي
            else if (data.item_title) {
              const qty = Number(data.item_quantity) || 1;
              const price = Number(data.item_price) || 0;
              const itemTotalValue = qty * price;
              calculatedSubTotal += itemTotalValue;

              mappedItems = [
                {
                  id: 1,
                  title: data.item_title || t('invoices.view.custom_order'),
                  subTitle: data.item_subtitle || undefined,
                  reference: data.item_reference || undefined,
                  materialType: data.item_material_type || undefined,
                  materialQty: data.item_material_qty || undefined,
                  quantity: qty,
                  itemWeight: data.item_weight || undefined,
                  itemTime: data.item_time || undefined,
                  totalTime: data.item_total_time || undefined,
                  price: price,
                  total: itemTotalValue,
                },
              ];
            }

            // إذا لم يتم حساب المجموع الفرعي من المنتجات (مثلاً بسبب خطأ)، نعتمد على الإجمالي + الخصم
            if (calculatedSubTotal === 0 && finalAmt > 0) {
              calculatedSubTotal = finalAmt + discAmt;
            }

            setInvoiceData({
              invoiceNumber: data.invoice_number || data.id.slice(0, 8),
              clientName: data.client_name || t('invoices.view.local_client'),
              clientAddress: data.client_address || t('customers.unspecified'),
              subTotal: calculatedSubTotal,
              discount: discAmt,
              finalTotal: finalAmt,
              paidAmount: Number(data.paid_amount) || 0,
              notes: data.notes || '',
              vehicleNumber: data.vehicle_number || undefined,
              deliveryNoteId: data.delivery_note_id || undefined,
              deliveryNoteReference: data.delivery_note_reference || undefined,
              deliverySignatureDataUrl:
                data.delivery_signature_data_url || undefined,
              deliverySignerName: data.delivery_signer_name || undefined,
              deliverySignedAt: data.delivery_signed_at || undefined,
              date: data.date || data.created_at || new Date().toISOString(),
              items: mappedItems,
            });
          } else {
            console.error('خطأ في جلب بيانات الفاتورة من سوبابيز:', error);
          }
        } catch (err) {
          console.error('حدث خطأ غير متوقع:', err);
        }
      }
      setLoading(false);
    };

    fetchInvoiceDetails();
  }, [id, routerState, t, companyId]);

  const handleConfirmReturn = async () => {
    if (!id || !invoiceData || isSavingReturn) return;
    const itemsToReturn = Object.entries(returnSelections)
      .filter(([, quantity]) => quantity > 0)
      .map(([itemId, quantity]) => ({ item_id: itemId, quantity }));
    if (itemsToReturn.length === 0) return;

    setIsSavingReturn(true);
    setReturnError('');
    const { data, error } = await supabase.rpc('process_invoice_item_return', {
      p_company_id: companyId,
      p_invoice_id: id,
      p_items: itemsToReturn,
      p_note: returnNote.trim() || null,
      p_return_title: t('invoices.view.return_history_title', {
        number: invoiceData.invoiceNumber,
      }),
    });
    if (error) {
      setReturnError(error.message);
      setIsSavingReturn(false);
      return;
    }

    const amount = Number(data) || 0;
    setInvoiceData((current) =>
      current
        ? { ...current, finalTotal: Math.max(0, current.finalTotal - amount) }
        : current
    );
    setReturnTotal((current) => current + amount);
    setReturnedQuantities((current) => {
      const updated = { ...current };
      for (const [itemId, quantity] of Object.entries(returnSelections)) {
        updated[itemId] = (updated[itemId] || 0) + quantity;
      }
      return updated;
    });
    setReturnSelections({});
    setReturnNote('');
    setIsReturnModalOpen(false);
    setIsSavingReturn(false);
  };

  const hasData = (key: keyof InvoiceItem) => {
    if (!invoiceData || !invoiceData.items) return false;
    return invoiceData.items.some((item) => {
      const value = item[key];
      if (
        key === 'materialQty' ||
        key === 'itemWeight' ||
        key === 'itemTime' ||
        key === 'totalTime'
      ) {
        return Number(value) > 0;
      }
      return (
        value !== undefined && value !== null && String(value).trim() !== ''
      );
    });
  };

  const columns = [
    {
      id: 'title',
      label: t('invoices.cols.description'),
      align: 'text-right',
      show: true,
    },
    {
      id: 'materialType',
      label: t('invoices.cols.material_type'),
      align: 'text-center',
      show: hasData('materialType'),
    },
    {
      id: 'materialQty',
      label: t('invoices.cols.material_qty'),
      align: 'text-center',
      show: hasData('materialQty'),
    },
    {
      id: 'quantity',
      label: t('invoices.cols.quantity'),
      align: 'text-center',
      show: true,
    },
    {
      id: 'itemWeight',
      label: t('invoices.cols.weight'),
      align: 'text-center',
      show: hasData('itemWeight'),
    },
    {
      id: 'itemTime',
      label: t('invoices.cols.time'),
      align: 'text-center',
      show: hasData('itemTime'),
    },
    {
      id: 'totalTime',
      label: t('invoices.cols.total_time'),
      align: 'text-center',
      show: hasData('totalTime'),
    },
    {
      id: 'price',
      label: t('invoices.cols.price'),
      align: 'text-center',
      show: true,
    },
    {
      id: 'total',
      label: t('invoices.cols.total'),
      align: 'text-left',
      show: true,
    },
  ];

  const visibleColumns = columns.filter((column) => column.show);

  if (loading) {
    return <PageSkeleton variant="document" />;
  }

  if (!invoiceData) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center gap-4 font-cairo">
        <div className="text-sm text-gray-500">
          {t('invoices.view.not_found')}
        </div>
        <button
          onClick={() => navigate(-1)}
          className="bg-primary-600 text-white text-xs px-4 py-2 rounded-lg font-bold cursor-pointer"
        >
          {t('invoices.view.back_dashboard')}
        </button>
      </div>
    );
  }

  return (
    // الاتجاه موروث من <html dir> — فالطباعة تتبع اللغة المختارة
    <main className="print-page-shell min-h-screen bg-transparent p-4 font-cairo flex flex-col items-center select-none print:bg-white print:p-0">
      <div className="no-print mb-4 w-full max-w-2xl">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-base font-black text-slate-800">
            {t('invoices.view.invoice')}
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsReturnModalOpen(true)}
              disabled={
                !invoiceData.items.some(
                  (item) =>
                    item.quantity > (returnedQuantities[String(item.id)] || 0)
                )
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LuRotateCcw className="h-3.5 w-3.5" />
              {t('invoices.view.return')}
            </button>
            <PrintButton>{t('invoices.view.print')}</PrintButton>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mt-2 flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 shadow-sm transition hover:bg-gray-50"
        >
          <LuArrowRight className="w-3.5 h-3.5" />
          <span>{t('invoices.view.back_list')}</span>
        </button>
      </div>

      <div className="w-full max-w-2xl">
        {returnTotal > 0 && (
          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs">
            <span className="rounded-full bg-rose-100 px-2 py-1 font-bold text-rose-700">
              {t('invoices.view.partially_returned')}
            </span>
            <span className="font-semibold text-slate-700">
              {t('invoices.view.returned_total')}: {currencySymbol}{' '}
              {returnTotal.toFixed(2)}
              {' · '}
              {t('invoices.view.net_after_returns')}: {currencySymbol}{' '}
              {invoiceData.finalTotal.toFixed(2)}
            </span>
          </div>
        )}
        <PrintLayout
          title={t('invoices.view.invoice')}
          englishTitle="INVOICE"
          companyName={company?.name || 'شركة الأوس'}
          logoUrl={company?.logo_url}
          address={invoiceContact.address}
          phone={invoiceContact.phone}
          documentNumber={`${invoicePrefix}${invoiceData.invoiceNumber}`}
          documentNumberLabel="رقم الفاتورة"
          date={new Date(invoiceData.date).toLocaleDateString(
            isArabic ? 'ar-SY' : 'en-GB'
          )}
          dateLabel="تاريخ الإصدار"
          notes={invoiceData.notes}
          className="invoice-print-document"
        >
          <div className="invoice-parties mb-4 grid grid-cols-2 gap-3 border-b border-slate-300 pb-3 text-xs">
            <section className="min-w-0">
              <h2 className="mb-1 font-black text-[#0044AA]">فاتورة إلى</h2>
              <p className="text-base font-black text-[#0B1F3A]">
                {invoiceData.clientName}
              </p>
              <p className="mt-1 leading-5 text-slate-600">
                {invoiceData.clientAddress || '—'}
              </p>
            </section>
            <section className="min-w-0 border-s border-slate-300 ps-3">
              <h2 className="mb-1 font-black text-[#0044AA]">بيانات التسليم</h2>
              <p className="flex justify-between gap-2">
                <span>إشعار التسليم</span>
                <strong>
                  {invoiceData.deliveryNoteReference ||
                    invoiceData.deliveryNoteId?.slice(0, 8) ||
                    '—'}
                </strong>
              </p>
              <p className="mt-1 flex justify-between gap-2">
                <span>المستلم / السائق</span>
                <strong>{invoiceData.deliverySignerName || '—'}</strong>
              </p>
              <p className="mt-1 flex justify-between gap-2">
                <span>رقم السيارة</span>
                <strong>{invoiceData.vehicleNumber || '—'}</strong>
              </p>
            </section>
          </div>

          <div className="invoice-mobile-items mb-5 space-y-3 lg:hidden">
            {invoiceData.items.map((item) => (
              <article
                key={item.id}
                className="space-y-2 rounded-lg border border-gray-200 bg-white p-3"
              >
                {visibleColumns.map((col) => {
                  if (col.id === 'title') {
                    return (
                      <div key={col.id} className="min-w-0">
                        <h3 className="wrap-break-word text-sm font-bold text-gray-900">
                          {item.title}
                        </h3>
                        {item.subTitle?.trim() && (
                          <p className="mt-1 wrap-break-word text-xs text-gray-500">
                            الوصف الإضافي: {item.subTitle}
                          </p>
                        )}
                        {item.reference?.trim() && (
                          <p className="wrap-break-word font-mono text-[10px] text-gray-500">
                            المرجع: {item.reference}
                          </p>
                        )}
                      </div>
                    );
                  }
                  let value: unknown = item[col.id as keyof InvoiceItem];
                  if (col.id === 'price' || col.id === 'total') {
                    value = `${currencySymbol} ${Number(value).toFixed(2)}`;
                  } else if (col.id === 'quantity') {
                    value = item.quantity.toLocaleString();
                  }
                  return (
                    <div
                      key={col.id}
                      className="flex min-w-0 items-start justify-between gap-3 border-t border-gray-100 pt-2 text-xs"
                    >
                      <span className="shrink-0 font-semibold text-gray-500">
                        {col.label}
                      </span>
                      <span className="min-w-0 wrap-break-word text-left font-medium text-gray-800">
                        {value === undefined ||
                        value === null ||
                        String(value).trim() === ''
                          ? '—'
                          : String(value)}
                      </span>
                    </div>
                  );
                })}
              </article>
            ))}
          </div>
          <div className="invoice-items-table mb-5 hidden rounded-lg border border-gray-100 lg:block">
            <table className="print-zebra w-full border-collapse text-xs text-right print:min-w-0">
              <thead>
                <tr className="bg-brand text-[11px] text-white">
                  {visibleColumns.map((col, index) => (
                    <th
                      key={col.id}
                      className={`p-2.5 ${col.align} ${index === 0 ? 'rounded-r-lg' : ''} ${index === visibleColumns.length - 1 ? 'rounded-l-lg' : ''}`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                {invoiceData.items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-gray-50/50 transition-colors"
                  >
                    {visibleColumns.map((col) => {
                      if (col.id === 'title') {
                        return (
                          <td key={col.id} className="p-2.5 text-right">
                            <div className="font-bold text-gray-900 text-xs">
                              {item.title}
                            </div>
                            {item.subTitle?.trim() && (
                              <div className="text-gray-400 text-[10px] mt-0.5">
                                الوصف الإضافي: {item.subTitle}
                              </div>
                            )}
                            {item.reference?.trim() && (
                              <div className="text-gray-400 text-[9px] font-mono">
                                المرجع: {item.reference}
                              </div>
                            )}
                          </td>
                        );
                      }
                      if (col.id === 'price' || col.id === 'total') {
                        return (
                          <td
                            key={col.id}
                            className={`p-2.5 font-mono text-xs ${col.align} ${col.id === 'total' ? 'font-bold text-primary-700' : ''}`}
                          >
                            {currencySymbol}{' '}
                            {Number(item[col.id as keyof InvoiceItem]).toFixed(
                              2
                            )}
                          </td>
                        );
                      }
                      if (col.id === 'quantity') {
                        return (
                          <td
                            key={col.id}
                            className="p-2.5 text-center font-bold text-gray-900 text-xs"
                          >
                            {item.quantity.toLocaleString()}
                          </td>
                        );
                      }
                      return (
                        <td
                          key={col.id}
                          className={`p-2.5 text-xs ${col.align} text-gray-600`}
                        >
                          {(() => {
                            const value = item[col.id as keyof InvoiceItem];
                            return value === undefined ||
                              value === null ||
                              String(value).trim() === '' ? (
                              <span className="text-gray-400">—</span>
                            ) : (
                              value
                            );
                          })()}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-end gap-2 mb-6">
            <div className="print-summary w-full sm:w-64 flex justify-between items-center bg-gray-50 p-2 rounded-md text-xs">
              <span className="text-gray-500 font-medium">
                {t('invoices.view.subtotal')}
              </span>
              <span className="font-bold font-mono text-gray-900">
                {currencySymbol} {invoiceData.subTotal.toFixed(2)}
              </span>
            </div>
            {invoiceData.discount > 0 && (
              <div className="print-summary w-full sm:w-64 flex justify-between items-center bg-gray-50 p-2 rounded-md text-xs">
                <span className="text-gray-500 font-medium">
                  {t('invoices.view.discount')}
                </span>
                <span className="font-bold font-mono text-gray-900">
                  {currencySymbol} {invoiceData.discount.toFixed(2)}
                </span>
              </div>
            )}
            <div className="print-summary w-full sm:w-64 flex justify-between items-center rounded-lg border border-[#0044AA] bg-[#EFF6FF] p-3 text-[#0044AA]">
              <div className="flex items-center gap-1.5">
                <LuWallet className="w-4 h-4 opacity-80" />
                <span className="text-[10px] font-bold">
                  {t('invoices.view.grand_total')}
                </span>
              </div>
              <span className="text-base font-black font-mono">
                {currencySymbol} {invoiceData.finalTotal.toFixed(2)}
              </span>
            </div>
            {invoiceData.paidAmount > 0 && (
              <>
                <div className="print-summary w-full sm:w-64 flex justify-between items-center rounded-md border border-gray-200 bg-white p-2 text-xs">
                  <span className="font-medium text-gray-600">
                    المبلغ المدفوع
                  </span>
                  <span className="font-bold font-mono text-gray-900">
                    {currencySymbol} {invoiceData.paidAmount.toFixed(2)}
                  </span>
                </div>
                <div className="print-summary w-full sm:w-64 flex justify-between items-center rounded-md border border-[#0044AA]/25 bg-[#F8FAFC] p-2 text-xs">
                  <span className="font-bold text-[#0B1F3A]">
                    الرصيد المتبقي
                  </span>
                  <span className="font-black font-mono text-[#0044AA]">
                    {currencySymbol}{' '}
                    {Math.max(
                      0,
                      invoiceData.finalTotal - invoiceData.paidAmount
                    ).toFixed(2)}
                  </span>
                </div>
              </>
            )}
          </div>
          <div className="invoice-amount-words mb-5 border-t border-slate-300 pt-3 text-right text-xs">
            <span className="block text-slate-500">المبلغ كتابةً</span>
            <strong className="mt-1 block text-sm text-[#0B1F3A]">
              {formatAmountInArabicWords(
                invoiceData.finalTotal,
                currencySymbol
              )}
            </strong>
          </div>
        </PrintLayout>
      </div>

      {isReturnModalOpen && (
        <div className="no-print fixed inset-0 z-100 flex items-end justify-center bg-slate-950/45 p-0 sm:items-center sm:p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoice-return-title"
            className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-xl"
          >
            <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
              <div>
                <h2
                  id="invoice-return-title"
                  className="text-base font-black text-slate-900"
                >
                  {t('invoices.view.return_title')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t('invoices.view.return_hint')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsReturnModalOpen(false)}
                aria-label={t('invoices.view.close_return')}
                className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <LuX className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {invoiceData.items.map((item) => {
                const itemId = String(item.id);
                const alreadyReturned = returnedQuantities[itemId] || 0;
                const available = Math.max(0, item.quantity - alreadyReturned);
                const selectedQuantity = returnSelections[itemId] || 0;
                return (
                  <div
                    key={itemId}
                    className="rounded-lg border border-slate-200 p-3"
                  >
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={selectedQuantity > 0}
                        disabled={available <= 0}
                        onChange={(event) =>
                          setReturnSelections((current) => {
                            const next = { ...current };
                            if (event.target.checked)
                              next[itemId] = Math.min(1, available);
                            else delete next[itemId];
                            return next;
                          })
                        }
                        className="mt-1 h-4 w-4 accent-rose-600"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-slate-900">
                          {item.title}
                        </span>
                        <span className="mt-1 block text-xs text-slate-500">
                          {t('invoices.view.return_available')}: {available} /{' '}
                          {item.quantity}
                          {' · '}
                          {currencySymbol} {item.price.toFixed(2)}{' '}
                          {t('invoices.view.per_item')}
                        </span>
                      </span>
                    </label>
                    {selectedQuantity > 0 && (
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                        <label
                          htmlFor={`return-qty-${itemId}`}
                          className="text-xs font-semibold text-slate-600"
                        >
                          {t('invoices.view.return_quantity')}
                        </label>
                        <input
                          id={`return-qty-${itemId}`}
                          type="number"
                          min="1"
                          max={available}
                          step="1"
                          value={selectedQuantity}
                          onChange={(event) => {
                            const quantity = Math.min(
                              available,
                              Math.max(1, Number(event.target.value) || 1)
                            );
                            setReturnSelections((current) => ({
                              ...current,
                              [itemId]: quantity,
                            }));
                          }}
                          className="h-10 w-24 rounded-md border border-slate-300 px-2 text-center text-sm font-bold outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                        />
                      </div>
                    )}
                  </div>
                );
              })}

              <label
                className="block text-xs font-semibold text-slate-700"
                htmlFor="invoice-return-note"
              >
                {t('invoices.view.return_note')}
                <textarea
                  id="invoice-return-note"
                  value={returnNote}
                  onChange={(event) => setReturnNote(event.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder={t('invoices.view.return_note_placeholder')}
                  className="mt-1.5 w-full resize-y rounded-md border border-slate-300 p-2.5 text-sm font-normal outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                />
              </label>
              {returnError && (
                <p
                  role="alert"
                  className="rounded-md bg-rose-50 p-2.5 text-xs text-rose-700"
                >
                  {returnError}
                </p>
              )}
            </div>

            <footer className="border-t border-slate-100 bg-slate-50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="mb-3 flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-600">
                  {t('invoices.view.return_value')}
                </span>
                <span className="font-black text-rose-700">
                  {currencySymbol}{' '}
                  {(
                    invoiceData.items.reduce((sum, item) => {
                      const quantity = returnSelections[String(item.id)] || 0;
                      return sum + quantity * item.price;
                    }, 0) *
                    (invoiceData.subTotal > 0
                      ? (invoiceData.finalTotal + returnTotal) /
                        invoiceData.subTotal
                      : 0)
                  ).toFixed(2)}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleConfirmReturn()}
                  disabled={
                    isSavingReturn ||
                    Object.values(returnSelections).every(
                      (quantity) => quantity <= 0
                    )
                  }
                  className="h-11 flex-1 rounded-lg bg-rose-600 px-4 text-sm font-bold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSavingReturn
                    ? t('invoices.view.return_saving')
                    : t('invoices.view.confirm_return')}
                </button>
                <button
                  type="button"
                  onClick={() => setIsReturnModalOpen(false)}
                  className="h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700"
                >
                  {t('invoices.view.cancel_return')}
                </button>
              </div>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
};

export default InvoiceViewPage;
