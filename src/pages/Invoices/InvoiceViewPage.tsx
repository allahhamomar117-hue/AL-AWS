import React, { useState, useEffect } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { LuPrinter, LuArrowRight, LuWallet } from 'react-icons/lu';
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
    return invoiceData.items.some(
      (item) =>
        item[key] !== undefined &&
        item[key] !== null &&
        String(item[key]).trim() !== ''
    );
  };

  const columns = [
    {
      id: 'title',
      label: t('invoices.cols.description'),
      align: 'text-right',
      isAlwaysVisible: true,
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
      isAlwaysVisible: true,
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
      isAlwaysVisible: true,
    },
    {
      id: 'total',
      label: t('invoices.cols.total'),
      align: 'text-left',
      isAlwaysVisible: true,
    },
  ];

  const visibleColumns = columns;

  if (loading) {
    return <PageSkeleton variant="document" />;
  }

  if (!invoiceData) {
    return (
      <div className="min-h-screen bg-[#f3f4f6] flex flex-col items-center justify-center font-cairo gap-4">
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
    <div className="min-h-screen bg-[#f3f4f6] p-4 font-cairo flex flex-col items-center select-none print:bg-white print:p-0">
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-invoice, #printable-invoice * {
            visibility: visible;
          }
          #printable-invoice {
            position: absolute !important;
            inset-inline-start: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 10mm !important;
            box-shadow: none !important;
            border: none !important;
            background-color: white !important;
          }
        }
      `}</style>

      <div className="w-full max-w-2xl flex justify-between items-center mb-4 print:hidden">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 transition active:scale-95 shadow-sm cursor-pointer"
        >
          <LuArrowRight className="w-3.5 h-3.5" />
          <span>{t('invoices.view.back_list')}</span>
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center gap-1.5 bg-primary-600 px-3 py-1.5 rounded-lg text-white text-xs font-bold hover:bg-primary-700 transition active:scale-95 shadow-sm cursor-pointer"
        >
          <LuPrinter className="w-3.5 h-3.5" />
          <span>{t('invoices.view.print')}</span>
        </button>
      </div>

      <div
        id="printable-invoice"
        className="w-full max-w-2xl bg-white rounded-xl border border-gray-100 shadow-md p-5 md:p-8 text-start text-gray-800 print:shadow-none print:border-none print:w-full"
      >
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-gray-100 pb-4 mb-4">
          <div className="text-start w-full sm:w-auto flex flex-col gap-0.5">
            <h2 className="text-3xl md:text-4xl font-black text-primary-700 mb-1 leading-none">
              {t('invoices.view.invoice')}
            </h2>
            <p className="font-bold text-sm text-gray-900">
              {company?.name || t('invoices.view.factory')}
            </p>
            <p className="text-[10px] text-gray-500">
              {t('invoices.view.address')}: {invoiceContact.address || '—'}
            </p>
            <p className="text-[10px] text-gray-500">
              {t('invoices.view.phone')}{' '}
              <span className="font-mono text-gray-900 font-bold">
                {invoiceContact.phone || '—'}
              </span>
            </p>
          </div>

          <div className="w-full sm:w-auto flex flex-col items-start sm:items-end gap-1.5">
            <div className="mb-2">
              <img
                src={company?.logo_url || '/logo.png'}
                onError={(event) => {
                  event.currentTarget.src = '/logo.png';
                }}
                alt={t('invoices.view.logo_alt')}
                className="h-12 md:h-16 w-auto object-contain"
              />
            </div>{' '}
            <div className="space-y-0.5 text-[10px] text-gray-500 mt-0.5">
              <p>
                {t('invoices.view.invoice_no')}{' '}
                <span className="font-mono text-gray-900 font-bold">
                  #{invoicePrefix}
                  {invoiceData.invoiceNumber}
                </span>
              </p>
              <p>
                {t('invoices.view.date')}{' '}
                <span
                  className="text-gray-900 font-bold font-mono"
                  style={{ direction: 'ltr', display: 'inline-block' }}
                >
                  {new Date(invoiceData.date).toLocaleDateString(
                    isArabic ? 'ar-SY' : 'en-GB'
                  )}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="border-s-4 border-primary-600 bg-gray-50/80 rounded-e-lg p-4 mb-5">
          <span className="text-[10px] text-gray-400 font-medium block mb-0.5">
            {t('invoices.view.bill_to')}
          </span>
          <h3 className="text-base font-bold text-gray-900 mb-0.5">
            {invoiceData.clientName}
          </h3>
          <p className="text-xs text-gray-600">
            {t('invoices.view.address')}: {invoiceData.clientAddress || '—'}
          </p>
          <p className="mt-1 text-xs text-gray-600">
            طريقة الدفع: {invoiceData.paymentMethod || '—'}
          </p>
          <p className="mt-1 text-xs text-gray-600 font-bold">
            رقم السيارة: {invoiceData.vehicleNumber || '—'}
          </p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-gray-100 mb-5">
          <table className="w-full border-collapse text-xs text-right">
            <thead>
              <tr className="bg-primary-800 text-white text-[11px]">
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
                          {item.subTitle ? (
                            <div className="text-gray-400 text-[10px] mt-0.5">
                              الوصف الإضافي: {item.subTitle}
                            </div>
                          ) : (
                            <div className="text-gray-400 text-[10px] mt-0.5">
                              الوصف الإضافي: —
                            </div>
                          )}
                          {item.reference ? (
                            <div className="text-gray-400 text-[9px] font-mono">
                              المرجع: {item.reference}
                            </div>
                          ) : (
                            <div className="text-gray-400 text-[9px] font-mono">
                              المرجع: —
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
                          {Number(item[col.id as keyof InvoiceItem]).toFixed(2)}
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
          <div className="w-full sm:w-64 flex justify-between items-center bg-gray-50 p-2 rounded-md text-xs">
            <span className="text-gray-500 font-medium">
              {t('invoices.view.subtotal')}
            </span>
            <span className="font-bold font-mono text-gray-900">
              {currencySymbol} {invoiceData.subTotal.toFixed(2)}
            </span>
          </div>
          <div className="w-full sm:w-64 flex justify-between items-center bg-gray-50 p-2 rounded-md text-xs">
            <span className="text-gray-500 font-medium">
              {t('invoices.view.discount')}
            </span>
            <span className="font-bold font-mono text-gray-900">
              {currencySymbol} {invoiceData.discount.toFixed(2)}
            </span>
          </div>
          <div className="w-full sm:w-64 flex justify-between items-center bg-primary-800 p-3 rounded-lg text-white shadow-sm">
            <div className="flex items-center gap-1.5">
              <LuWallet className="w-4 h-4 opacity-80" />
              <span className="text-[10px] font-bold opacity-90">
                {t('invoices.view.grand_total')}
              </span>
            </div>
            <span className="text-base font-black font-mono">
              {currencySymbol} {invoiceData.finalTotal.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="text-right border-t border-gray-100 pt-3 mt-3 text-xs text-gray-500">
          <span className="font-bold block text-gray-700 mb-1">
            {t('invoices.view.notes')}
          </span>
          <p>{invoiceData.notes || '—'}</p>
        </div>

        <div className="text-center mt-6 pt-4 border-t border-gray-50 text-[10px] text-gray-400 font-medium">
          {t('invoices.view.footer')}
        </div>
      </div>
    </div>
  );
};

export default InvoiceViewPage;
