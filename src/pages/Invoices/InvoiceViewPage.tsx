import { invalidateProductStock } from '../Inventory/useInventory';
import { normalizeEnglishNumerals, formatNumber } from '../../utils/format';
import React, { useState, useEffect } from 'react';
import PageSkeleton, { LoadError } from '../../shared/components/PageSkeleton';
import { formatAmountInWords } from '../../components/print/amountInWords';
import SalesDocument from '../../components/print/SalesDocument';
import { salesDate, salesMoney } from '../../components/print/salesFormat';
import { LuArrowRight, LuRotateCcw, LuX } from 'react-icons/lu';
import PrintButton from '../../components/ui/PrintButton';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/tenantState';
import type { InvoiceDocumentType } from './invoiceNumber';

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
  partiallySigned?: boolean;
  deliveryUnavailable?: boolean;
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
            if (!mappedItems.length && data.item_title) {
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

            // Single-note invoices can carry a snapshot. Later invoices can link several notes.
            const { data: deliveries, error: deliveryError } =
              data.delivery_note_id || data.delivery_note_reference
                ? await supabase
                    .from('delivery_notes')
                    .select(
                      'document_number, delivery_date, driver_name, vehicle_number, signature_name, signature_signed_at'
                    )
                    .eq('company_id', companyId)
                    .eq(
                      data.delivery_note_id ? 'id' : 'invoice_id',
                      data.delivery_note_id || id
                    )
                    .order('document_number')
                : { data: null, error: null };
            if (!active) return;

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
              vehicleNumber:
                data.vehicle_number ||
                deliveries
                  ?.map((note) => note.vehicle_number)
                  .filter(Boolean)
                  .join('، '),
              deliveryNoteId: data.delivery_note_id || undefined,
              deliveryNoteReference:
                deliveries
                  ?.map(
                    (note) =>
                      '#' +
                      note.document_number +
                      ' · ' +
                      salesDate(note.delivery_date, '.')
                  )
                  .join('، ') ||
                data.delivery_note_reference ||
                undefined,
              deliverySignatureDataUrl:
                data.delivery_signature_data_url || undefined,
              deliverySignerName:
                data.delivery_signer_name ||
                deliveries
                  ?.map((note) => note.signature_name || note.driver_name)
                  .filter(Boolean)
                  .join('، '),
              deliverySignedAt:
                data.delivery_signed_at ||
                (deliveries?.length &&
                deliveries.every((note) => note.signature_signed_at)
                  ? deliveries[0].signature_signed_at
                  : undefined),
              deliveryUnavailable: Boolean(deliveryError),
              partiallySigned:
                deliveries?.some((note) => note.signature_signed_at) &&
                deliveries.some((note) => !note.signature_signed_at),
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

    await invalidateProductStock(companyId);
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

  const itemDetails = [
    ['materialType', t('invoices.cols.material_type')],
    ['materialQty', t('invoices.cols.material_qty')],
    ['itemWeight', t('invoices.cols.weight')],
    ['itemTime', t('invoices.cols.time')],
    ['totalTime', t('invoices.cols.total_time')],
  ] as const;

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

  const money = (value: number) =>
    salesMoney(Number(value.toFixed(2)), currencySymbol);
  const deliveryStatus = invoiceData.partiallySigned
    ? tr(
        'تمّ التوقيع على بعض إشعارات التسليم.',
        'Some delivery notes were signed.'
      )
    : invoiceData.deliverySignatureDataUrl || invoiceData.deliverySignedAt
      ? tr('تمّ التوقيع على إشعار التسليم.', 'Delivery note signed.')
      : invoiceData.deliveryUnavailable
        ? tr(
            'تعذّر التحقق من توقيع التسليم.',
            'Could not verify the delivery signature.'
          )
        : invoiceData.deliveryNoteId || invoiceData.deliveryNoteReference
          ? tr(
              'لم يُسجّل توقيع على إشعار التسليم.',
              'No signature recorded on the delivery note.'
            )
          : tr('لم يُربط إشعار تسليم.', 'No delivery note linked.');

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
        <SalesDocument
          kind="invoice"
          number={invoiceData.invoiceNumber}
          date={salesDate(invoiceData.date)}
          note={
            <>
              <strong>{tr('ملاحظة التسليم', 'Delivery note')}</strong>
              {deliveryStatus}
            </>
          }
        >
          {({ start, end, last }) => (
            <>
              <div className="sales-parties">
                <section>
                  <h2>{tr('فاتورة إلى', 'Invoice to')}</h2>
                  <h3>{normalizeEnglishNumerals(invoiceData.clientName)}</h3>
                  <p className="sales-address">
                    {normalizeEnglishNumerals(invoiceData.clientAddress || '—')}
                  </p>
                </section>
                <section>
                  <h2>{tr('بيانات التسليم', 'Delivery details')}</h2>
                  <p>
                    {tr('إشعار التسليم', 'Delivery note')}
                    <b dir="auto">{invoiceData.deliveryNoteReference || '—'}</b>
                  </p>
                  <p>
                    {tr('المستلم / السائق', 'Recipient / driver')}
                    <b>{invoiceData.deliverySignerName || '—'}</b>
                  </p>
                  <p>
                    {tr('رقم السيارة', 'Vehicle number')}
                    <b dir="auto">{invoiceData.vehicleNumber || '—'}</b>
                  </p>
                </section>
              </div>

              <table
                className="sales-items"
                data-compact={invoiceData.items.length >= 5}
                data-paid={invoiceData.paidAmount > 0}
              >
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{tr('بيان الصنف', 'Item description')}</th>
                    <th>{t('invoices.cols.quantity')}</th>
                    <th>{tr('سعر الوحدة', 'Unit price')}</th>
                    <th>{tr('الإجمالي', 'Total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceData.items.slice(start, end).map((item, index) => (
                    <tr key={item.id} data-print-row>
                      <td>{start + index + 1}</td>
                      <td>
                        <strong>{normalizeEnglishNumerals(item.title)}</strong>
                        {item.subTitle?.trim() && (
                          <p>{normalizeEnglishNumerals(item.subTitle)}</p>
                        )}
                        {itemDetails.map(([field, label]) => {
                          const value = item[field];
                          return Boolean(value) &&
                            String(value).trim() &&
                            Number(value) !== 0 ? (
                            <p key={field}>
                              {label} {normalizeEnglishNumerals(String(value))}
                            </p>
                          ) : null;
                        })}
                      </td>
                      <td>
                        <bdi dir="ltr">{formatNumber(item.quantity)}</bdi>
                      </td>
                      <td>
                        <bdi dir="ltr">{money(item.price)}</bdi>
                      </td>
                      <td>
                        <bdi dir="ltr">{money(item.total)}</bdi>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {last && (
                <div className="invoice-totals" data-last-page>
                  <div className="invoice-amount-words">
                    {tr('المبلغ كتابةً', 'Amount in words')}
                    <strong>
                      {formatAmountInWords(
                        invoiceData.finalTotal,
                        currencySymbol,
                        isArabic
                      )}
                    </strong>
                  </div>
                  <div>
                    <p>
                      {t('invoices.view.subtotal')}
                      <bdi dir="ltr">{money(invoiceData.subTotal)}</bdi>
                    </p>
                    {invoiceData.discount > 0 && (
                      <p>
                        {t('invoices.view.discount')}
                        <bdi dir="ltr">{money(invoiceData.discount)}</bdi>
                      </p>
                    )}
                    <p className="sales-total">
                      {t('invoices.view.grand_total')}
                      <bdi dir="ltr">{money(invoiceData.finalTotal)}</bdi>
                    </p>
                    {invoiceData.paidAmount > 0 && (
                      <>
                        <p>
                          {tr('المبلغ المدفوع', 'Amount paid')}
                          <bdi dir="ltr">{money(invoiceData.paidAmount)}</bdi>
                        </p>
                        <p>
                          <strong>{tr('الرصيد المتبقي', 'Balance due')}</strong>
                          <bdi dir="ltr">
                            {money(
                              Math.max(
                                0,
                                invoiceData.finalTotal - invoiceData.paidAmount
                              )
                            )}
                          </bdi>
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </SalesDocument>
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
