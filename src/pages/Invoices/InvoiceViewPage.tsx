import { normalizeEnglishNumerals, formatNumber } from '../../utils/format';
import React, { useState, useEffect } from 'react';
import PageSkeleton, { LoadError } from '../../shared/components/PageSkeleton';
import PrintLayout from '../../components/print/PrintLayout';
import { LuArrowRight, LuWallet, LuRotateCcw, LuX } from 'react-icons/lu';
import PrintButton from '../../components/ui/PrintButton';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/tenantState';
import {
  formatDocumentNumber,
  type InvoiceDocumentType,
} from './invoiceNumber';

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
  invoiceType: InvoiceDocumentType;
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

const integerToEnglishWords = (value: number): string => {
  const ones = [
    'zero',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
    'thirteen',
    'fourteen',
    'fifteen',
    'sixteen',
    'seventeen',
    'eighteen',
    'nineteen',
  ];
  const tens = [
    '',
    '',
    'twenty',
    'thirty',
    'forty',
    'fifty',
    'sixty',
    'seventy',
    'eighty',
    'ninety',
  ];
  const scales = ['', 'thousand', 'million', 'billion'];
  const underThousand = (number: number): string => {
    const words: string[] = [];
    const hundreds = Math.floor(number / 100);
    const remainder = number % 100;
    if (hundreds > 0) words.push(`${ones[hundreds]} hundred`);
    if (remainder > 0) {
      words.push(
        remainder < 20
          ? ones[remainder]
          : `${tens[Math.floor(remainder / 10)]}${
              remainder % 10 ? `-${ones[remainder % 10]}` : ''
            }`
      );
    }
    return words.join(' ');
  };
  const integer = Math.floor(Math.abs(value));
  if (integer === 0) return ones[0];
  const parts: string[] = [];
  let remainder = integer;
  let scaleIndex = 0;
  while (remainder > 0 && scaleIndex < scales.length) {
    const group = remainder % 1000;
    if (group > 0) {
      parts.unshift(
        `${underThousand(group)}${scales[scaleIndex] ? ` ${scales[scaleIndex]}` : ''}`
      );
    }
    remainder = Math.floor(remainder / 1000);
    scaleIndex += 1;
  }
  return parts.join(' ');
};

const formatAmountInWords = (
  amount: number,
  currencySymbol: string,
  arabic: boolean
) => {
  const fixedAmount = Math.abs(amount).toFixed(2).split('.');
  const wholeAmount = Number(fixedAmount[0]);
  const minorAmount = Number(fixedAmount[1]);
  if (!arabic) {
    const currencyName =
      currencySymbol === '$' ? 'US dollar(s)' : 'Syrian pound(s)';
    const minorName = currencySymbol === '$' ? 'cent(s)' : 'piaster(s)';
    const minorText =
      minorAmount > 0
        ? ` and ${integerToEnglishWords(minorAmount)} ${minorName}`
        : '';
    return `${integerToEnglishWords(wholeAmount)} ${currencyName}${minorText} only`;
  }
  const currencyName = currencySymbol === '$' ? 'دولار أمريكي' : 'ليرة سورية';
  const minorName = currencySymbol === '$' ? 'سنت' : 'قرش';
  const minorText =
    minorAmount > 0
      ? ` و ${integerToArabicWords(minorAmount)} ${minorName}`
      : '';
  return `${integerToArabicWords(wholeAmount)} ${currencyName}${minorText} فقط لا غير`;
};

const printMoney = (value: number, currency: string) => {
  // Keep the invoice's existing rounding before grouping the integer digits.
  const amount = value.toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',');
  return <bdi dir="ltr">{amount} {currency}</bdi>;
};

const formatInvoiceDate = (value: string) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');

  return `${date.getUTCFullYear()}-${month}-${day}`;
};

const InvoiceViewPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, isArabic, tr } = useLang();
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { companyId, isDemoGuest, isDemoInteractive } = useTenant();
  const routerState = location.state as LocationRouterState | null;

  const [invoiceData, setInvoiceData] = useState<FullInvoiceData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const currencySymbol = '$';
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
  const [returnsUnavailable, setReturnsUnavailable] = useState(false);
  const [returnError, setReturnError] = useState('');

  useEffect(() => {
    let active = true;
    const fetchInvoiceDetails = async () => {
      if (routerState && (routerState.isNewInvoice || routerState.itemTitle)) {
        const qty = Number(routerState.itemQuantity) || 1;
        const price = Number(routerState.itemPrice) || 0;
        const itemTotalValue = qty * price;
        const discountValue = Number(routerState.initialDiscount || 0);
        const finalTotalValue = itemTotalValue - discountValue;

        setInvoiceData({
          invoiceNumber: id || t('invoices.view.generating'),
          invoiceType: 'customer',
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
            .eq('company_id', companyId)
            .maybeSingle();
          if (!active) return;
          if (error) throw error;

          if (data) {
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
            if (!active) return;
            setReturnsUnavailable(Boolean(returnRowsError));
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
              invoiceNumber: data.invoice_number ?? '',
              invoiceType:
                data.invoice_type === 'products' ||
                (data.invoice_type !== 'customer' &&
                  data.invoice_items?.some(
                    (item: { product_id?: number | null }) =>
                      item.product_id !== null && item.product_id !== undefined
                  ))
                  ? 'products'
                  : 'customer',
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
          }
        } catch (err) {
          if (!active) return;
          setLoadError(true);
          console.error('حدث خطأ غير متوقع:', err);
        }
      }
      setLoading(false);
    };

    void fetchInvoiceDetails();
    return () => {
      active = false;
    };
  }, [id, routerState, t, companyId]);

  const handleConfirmReturn = async () => {
    if (
      (isDemoGuest && !isDemoInteractive) ||
      !id ||
      !invoiceData ||
      isSavingReturn
    )
      return;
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

  if (loadError) return <LoadError />;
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
    <main className="print-page-shell min-h-screen bg-transparent sm:p-4 font-cairo flex flex-col items-center select-none print:bg-white print:p-0">
      <div className="no-print mb-4 w-full max-w-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-base font-black text-slate-800">
            {t('invoices.view.invoice')}
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsReturnModalOpen(true)}
              disabled={
                (isDemoGuest && !isDemoInteractive) ||
                returnsUnavailable ||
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
          <LuArrowRight className="w-3.5 h-3.5 ltr:rotate-180" />
          <span>{t('invoices.view.back_list')}</span>
        </button>
      </div>

      <div className="w-full max-w-2xl">
        {returnsUnavailable && (
          <p
            role="alert"
            className="no-print mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900"
          >
            {tr(
              'تعذر تحميل المرتجعات. أعد تحميل الفاتورة قبل تسجيل مرتجع جديد.',
              'Unable to load returns. Reload the invoice before recording a return.'
            )}
          </p>
        )}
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
          salesDocument
          title={
            invoiceData.invoiceType === 'products'
              ? tr('فاتورة منتجات', 'Product invoice')
              : tr('فاتورة عميل', 'Customer invoice')
          }
          englishTitle="INVOICE"
          documentNumber={normalizeEnglishNumerals(
            formatDocumentNumber(
              invoiceData.invoiceType === 'products' ? 'P' : 'C',
              invoiceData.invoiceNumber
            )
          )}
          documentNumberLabel={tr('رقم الفاتورة', 'Invoice number')}
          date={formatInvoiceDate(invoiceData.date)}
          dateLabel={tr('تاريخ الإصدار', 'Issue date')}
          className="invoice-print-document"
        >
          {({ start, end, last }) => (
            <>
              <div className="invoice-parties mb-4 grid grid-cols-1 gap-3 border-b border-slate-300 pb-3 text-xs">
                <section className="min-w-0">
                  <h2 className="mb-1 text-[20px] font-bold text-[#0044AA]">
                    {tr('فاتورة إلى', 'Invoice to')}
                  </h2>
                  <p className="invoice-client-name text-[20px] font-bold text-[#0B1F3A]">
                    {normalizeEnglishNumerals(invoiceData.clientName)}
                  </p>
                  <p className="mt-1 text-[15px] leading-5 text-slate-600">
                    {normalizeEnglishNumerals(invoiceData.clientAddress || '—')}
                  </p>
                </section>
              </div>

              <div
                className="invoice-items-table mb-5 rounded-lg border border-gray-100"
                data-compact={invoiceData.items.length >= 5}
              >
                <table className="print-zebra w-full table-fixed border-collapse text-[17px] text-right min-w-0">
                  <thead>
                    <tr className="bg-[#0F2C59] text-[17px] font-bold text-white">
                      {visibleColumns.map((col, index) => (
                        <th
                          key={col.id}
                          className={`px-1.5 py-3 align-middle ${col.id === 'title' ? 'w-[34%]' : ''} ${col.align} ${index === 0 ? 'rounded-r-lg' : ''} ${index === visibleColumns.length - 1 ? 'rounded-l-lg' : ''}`}
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-medium text-gray-700">
                    {invoiceData.items.slice(start, end).map((item) => (
                      <tr key={item.id} data-print-row>
                        {visibleColumns.map((col) => {
                          if (col.id === 'title') {
                            return (
                              <td
                                key={col.id}
                                className="w-[34%] px-1.5 py-3 align-middle text-right"
                              >
                                <div className="font-bold text-gray-900 text-[17px]">
                                  {normalizeEnglishNumerals(item.title)}
                                </div>
                                {item.subTitle?.trim() && (
                                  <div className="invoice-item-subtitle mt-0.5 wrap-anywhere text-[15px] text-gray-500">
                                    {normalizeEnglishNumerals(item.subTitle)}
                                  </div>
                                )}
                              </td>
                            );
                          }
                          if (col.id === 'price' || col.id === 'total') {
                            return (
                              <td
                                key={col.id}
                                className={`px-1.5 py-3 align-middle font-mono text-[17px] ${col.align} ${col.id === 'total' ? 'font-bold text-primary-700' : ''}`}
                              >
                                {printMoney(Number(item[col.id]), currencySymbol)}
                              </td>
                            );
                          }
                          if (col.id === 'quantity') {
                            return (
                              <td
                                key={col.id}
                                className="px-1.5 py-3 align-middle text-center font-bold text-gray-900 text-[17px]"
                              >
                                {formatNumber(item.quantity)}
                              </td>
                            );
                          }
                          return (
                            <td
                              key={col.id}
                              className={`px-1.5 py-3 align-middle text-[17px] ${col.align} text-gray-600`}
                            >
                              {(() => {
                                const value = item[col.id as keyof InvoiceItem];
                                return value === undefined ||
                                  value === null ||
                                  String(value).trim() === '' ? (
                                  <span className="text-gray-400">—</span>
                                ) : (
                                  normalizeEnglishNumerals(String(value))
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

              {last && (
                <div className="invoice-totals mt-4 border-t border-slate-300 pt-4 mb-6">
                  <div
                    className="invoice-totals-row grid w-full grid-cols-2 gap-3"
                    dir="ltr"
                  >
                    <div
                      className="invoice-total-boxes flex min-w-0 flex-col items-start gap-2"
                      dir={isArabic ? 'rtl' : 'ltr'}
                    >
                      <div className="print-summary w-full max-w-[300px] flex justify-between items-center bg-gray-50 p-2 rounded-md text-xs">
                        <span className="invoice-subtotal-label text-[18px] font-semibold text-gray-500">
                          {t('invoices.view.subtotal')}
                        </span>
                        <span className="invoice-subtotal-value font-semibold font-mono text-[18px] text-gray-900">
                          {printMoney(invoiceData.subTotal, currencySymbol)}
                        </span>
                      </div>
                      {invoiceData.discount > 0 && (
                        <div className="print-summary w-full max-w-[300px] flex justify-between items-center bg-gray-50 p-2 rounded-md text-xs">
                          <span className="text-gray-500 font-medium text-[15px]">
                            {t('invoices.view.discount')}
                          </span>
                          <span className="font-bold font-mono text-gray-900 text-[15px]">
                            {printMoney(invoiceData.discount, currencySymbol)}
                          </span>
                        </div>
                      )}
                      <div className="print-summary invoice-final w-full max-w-[300px] flex justify-between items-center rounded-lg border border-[#0044AA] bg-[#EFF6FF] p-3 text-[#0044AA]">
                        <div className="flex items-center gap-1.5">
                          <LuWallet className="w-4 h-4 opacity-80" />
                          <span className="text-[16px] font-bold">
                            {t('invoices.view.grand_total')}
                          </span>
                        </div>
                        <span className="invoice-grand-total-value text-[28px] font-extrabold font-mono">
                          {printMoney(invoiceData.finalTotal, currencySymbol)}
                        </span>
                      </div>
                      {invoiceData.paidAmount > 0 && (
                        <>
                          <div className="print-summary w-full max-w-[300px] flex justify-between items-center rounded-md border border-gray-200 bg-white p-2 text-xs">
                            <span className="font-medium text-gray-600">
                              {tr('المبلغ المدفوع', 'Amount paid')}
                            </span>
                            <span className="font-bold font-mono text-gray-900">
                              {printMoney(invoiceData.paidAmount, currencySymbol)}
                            </span>
                          </div>
                          <div className="print-summary w-full max-w-[300px] flex justify-between items-center rounded-md border border-[#0044AA]/25 bg-[#F8FAFC] p-2 text-xs">
                            <span className="font-bold text-[#0B1F3A]">
                              {tr('الرصيد المتبقي', 'Balance due')}
                            </span>
                            <span className="font-black font-mono text-[#0044AA]">
                              {printMoney(
                                Math.max(
                                  0,
                                  invoiceData.finalTotal - invoiceData.paidAmount
                                ),
                                currencySymbol
                              )}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                    <div
                      className="invoice-amount-words min-w-0 text-right"
                      dir="rtl"
                    >
                      <span className="print-amount-words-label block text-xs text-slate-500">
                        {isArabic ? 'المبلغ كتابةً' : 'Amount in words'}
                      </span>
                      <strong
                        className="print-amount-words mt-1 block font-bold text-[#0B1F3A]"
                      >
                        {normalizeEnglishNumerals(
                          formatAmountInWords(
                            invoiceData.finalTotal,
                            currencySymbol,
                            isArabic
                          )
                        )}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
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
