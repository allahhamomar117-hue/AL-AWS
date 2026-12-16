import React, { useState, useEffect } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import PrintLayout from '../../components/print/PrintLayout';
import { LuArrowRight, LuWallet } from 'react-icons/lu';
import PrintButton from '../../components/ui/PrintButton';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/TenantContext';

interface InvoiceItem {
  id: number;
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
  paymentMethod?: string;
  vehicleNumber?: string;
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
  const { t, isArabic } = useLang();
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { company, companyId, appSettings } = useTenant();
  const routerState = location.state as LocationRouterState | null;

  const [invoiceData, setInvoiceData] = useState<FullInvoiceData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [invoiceContact, setInvoiceContact] = useState({
    address: '',
    phone: '',
  });
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [invoicePrefix, setInvoicePrefix] = useState('');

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
      const { data: appSettings } = await supabase
        .from('app_settings')
        .select('currency_symbol')
        .eq('id', 1)
        .eq('company_id', companyId)
        .maybeSingle();
      if (appSettings?.currency_symbol)
        setCurrencySymbol(appSettings.currency_symbol);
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
          paymentMethod: undefined,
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
                    id: item.id || index + 1,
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
              paymentMethod: data.payment_method || undefined,
              vehicleNumber: data.vehicle_number || undefined,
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
          <PrintButton>{t('invoices.view.print')}</PrintButton>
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
        <PrintLayout
          title={t('invoices.view.invoice')}
          companyName={company?.name || t('invoices.view.factory')}
          logoUrl={company?.logo_url}
          address={invoiceContact.address}
          phone={invoiceContact.phone}
          documentNumber={`${invoicePrefix}${invoiceData.invoiceNumber}`}
          date={new Date(invoiceData.date).toLocaleDateString(
            isArabic ? 'ar-SY' : 'en-GB'
          )}
          notes={invoiceData.notes}
          qrCodeData={appSettings.qr_code_data}
          showQr={appSettings.qr_code_enabled}
        >
          <div className="mb-6 rounded-e-lg border border-[#0044AA]/25 border-s-4 bg-[#EFF6FF] p-4 leading-6">
            <span className="text-[10px] text-gray-400 font-medium block mb-0.5">
              {t('invoices.view.bill_to')}
            </span>
            <h3 className="text-base font-bold text-gray-900 mb-0.5">
              {invoiceData.clientName}
            </h3>
            <p className="text-xs text-gray-600">
              {t('invoices.view.address')}: {invoiceData.clientAddress || '—'}
            </p>
            {invoiceData.paymentMethod && (
              <p className="mt-1 text-xs text-gray-600">
                طريقة الدفع: {invoiceData.paymentMethod}
              </p>
            )}
            {invoiceData.vehicleNumber && (
              <p className="mt-1 text-xs text-gray-600 font-bold">
                رقم السيارة: {invoiceData.vehicleNumber}
              </p>
            )}
          </div>

          <div className="mb-5 overflow-x-auto rounded-lg border border-gray-100">
            <table className="print-zebra w-full border-collapse text-xs text-right">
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
        </PrintLayout>
      </div>
    </main>
  );
};

export default InvoiceViewPage;
