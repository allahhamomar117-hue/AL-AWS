import { formatNumber } from '../../utils/format';
import { useEffect, useState, type FormEvent } from 'react';
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import PrintLayout from '../../components/print/PrintLayout';
import PrintButton from '../../components/ui/PrintButton';
import CustomerSelect from '../../shared/components/CustomerSelect';
import { useTenant } from '../../shared/contexts/tenantState';
import { supabase } from '../../utils/supabaseClient';

type WorkType = 'manufacturing' | 'maintenance' | 'modification';

interface WorkItem {
  id: string;
  description: string;
  hours: number;
  hourly_rate: number;
  subtotal: number;
}

interface WorkItemDraft {
  id: string;
  description: string;
  hours: string;
  hourlyRate: string;
}

interface MoldWorkOrder {
  id: string;
  company_id: string;
  work_type: WorkType;
  customer_name: string;
  mold_name: string;
  invoice_date: string;
  items: WorkItem[];
  total_amount: number;
  created_at: string;
}

interface CustomerOption {
  name: string;
}

const WORK_TYPES: ReadonlyArray<{ value: WorkType; label: string }> = [
  { value: 'manufacturing', label: 'تصنيع قالب جديد' },
  { value: 'maintenance', label: 'صيانة قالب' },
  { value: 'modification', label: 'تعديل قالب' },
];

const WORK_SUGGESTIONS = [
  'تفريز',
  'جلخ',
  'خراطة',
  'إضافة دفاشات',
  'تلميع',
  'لحام',
] as const;

const TODAY = new Date().toISOString().slice(0, 10);
const ORDER_COLUMNS =
  'id, company_id, work_type, customer_name, mold_name, invoice_date, items, total_amount, created_at';

const createDraftItem = (): WorkItemDraft => ({
  id: crypto.randomUUID(),
  description: '',
  hours: '',
  hourlyRate: '',
});

const formatAmount = (value: number): string =>
  formatNumber(value, 2);

const workTypeLabel = (workType: WorkType): string =>
  WORK_TYPES.find((option) => option.value === workType)?.label ?? workType;

const MoldWorkOrdersTab = ({
  maintenanceOnly = false,
}: {
  maintenanceOnly?: boolean;
}) => {
  const {
    companyId,
    appSettings,
    isDemoGuest,
    isDemoInteractive,
    notifyDemoBlocked,
  } =
    useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [orders, setOrders] = useState<MoldWorkOrder[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [workType, setWorkType] = useState<WorkType>(
    maintenanceOnly ? 'maintenance' : 'manufacturing'
  );
  const [customerName, setCustomerName] = useState('');
  const [moldName, setMoldName] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(TODAY);
  const [draftItems, setDraftItems] = useState<WorkItemDraft[]>([
    createDraftItem(),
  ]);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      const orderQuery = supabase
        .from('mold_work_orders')
        .select(ORDER_COLUMNS)
        .eq('company_id', companyId);
      if (maintenanceOnly) orderQuery.eq('work_type', 'maintenance');
      const [orderResult, customerResult] = await Promise.all([
        orderQuery
          .order('invoice_date', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase
          .from('customers')
          .select('name')
          .eq('company_id', companyId)
          .order('name'),
      ]);

      if (!active) return;
      const failedResult = orderResult.error ?? customerResult.error;
      if (failedResult) setError(failedResult.message);
      setOrders((orderResult.data ?? []) as unknown as MoldWorkOrder[]);
      setCustomers((customerResult.data ?? []) as unknown as CustomerOption[]);
      setLoading(false);
    };

    void loadData();
    return () => {
      active = false;
    };
  }, [companyId, maintenanceOnly]);

  const selectedOrder = orders.find((order) => order.id === selectedOrderId);
  const invoiceItems = draftItems.map((item) => {
    const hours = Number(item.hours) || 0;
    const hourlyRate = Number(item.hourlyRate) || 0;
    return { ...item, hours, hourlyRate, subtotal: hours * hourlyRate };
  });
  const invoiceTotal = invoiceItems.reduce(
    (total, item) => total + item.subtotal,
    0
  );

  const updateDraftItem = (
    id: string,
    patch: Partial<Omit<WorkItemDraft, 'id'>>
  ) => {
    setDraftItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const issueInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest && !isDemoInteractive) {
      notifyDemoBlocked();
      return;
    }
    if (!customers.some((customer) => customer.name === customerName)) {
      setError('اختر عميلاً مسجلاً من القائمة.');
      return;
    }
    if (!moldName.trim()) {
      setError('أدخل اسم القالب.');
      return;
    }
    const hasInvalidItem = invoiceItems.some(
      (item) =>
        !item.description.trim() ||
        !Number.isFinite(item.hours) ||
        item.hours <= 0 ||
        !Number.isFinite(item.hourlyRate) ||
        item.hourlyRate < 0
    );
    if (hasInvalidItem) {
      setError('أكمل وصف كل بند وأدخل ساعات وأجرة ساعة صحيحتين.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    const savedItems: WorkItem[] = invoiceItems.map((item) => ({
      id: item.id,
      description: item.description.trim(),
      hours: item.hours,
      hourly_rate: item.hourlyRate,
      subtotal: item.subtotal,
    }));
    const { data, error: insertError } = await supabase
      .from('mold_work_orders')
      .insert({
        company_id: companyId,
        work_type: workType,
        customer_name: customerName.trim(),
        mold_name: moldName.trim(),
        invoice_date: invoiceDate,
        items: savedItems,
        total_amount: invoiceTotal,
      })
      .select(ORDER_COLUMNS)
      .single();

    if (insertError) {
      setError(insertError.message);
    } else if (data) {
      const savedOrder = data as unknown as MoldWorkOrder;
      setOrders((current) => [savedOrder, ...current]);
      setSelectedOrderId(savedOrder.id);
      setCustomerName('');
      setMoldName('');
      setInvoiceDate(TODAY);
      setDraftItems([createDraftItem()]);
      setNotice('تم إصدار الفاتورة وحفظ أمر العمل.');
    }
    setSaving(false);
  };

  return (
    <section className="mx-auto max-w-5xl space-y-5">
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {notice}
        </p>
      )}

      {(!isDemoGuest || isDemoInteractive) && (
        <form
          onSubmit={issueInvoice}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                {maintenanceOnly
                  ? 'تسجيل صيانة قالب'
                  : 'تسجيل عمل تصنيع أو صيانة'}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                أدخل الساعات وأجرة الساعة لإصدار فاتورة مفصلة.
              </p>
            </div>
            <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#0044AA]">
              فوترة بالساعات
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-slate-600">
              نوع العمل
              <select
                disabled={maintenanceOnly}
                value={workType}
                onChange={(event) =>
                  setWorkType(event.target.value as WorkType)
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"
              >
                {WORK_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-slate-600">
              تاريخ الفاتورة
              <input
                required
                type="date"
                value={invoiceDate}
                onChange={(event) => setInvoiceDate(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              العميل
              <CustomerSelect
                required
                value={customerName}
                customers={customers.map((customer) => customer.name)}
                onChange={setCustomerName}
                disabled={customers.length === 0}
                placeholder={
                  customers.length ? undefined : 'لا يوجد عملاء مسجلون'
                }
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              اسم القالب
              <input
                required
                value={moldName}
                onChange={(event) => setMoldName(event.target.value)}
                placeholder="مثال: قالب غطاء 250 مل"
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"
              />
            </label>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-800">بنود العمل</h3>
              <button
                type="button"
                onClick={() =>
                  setDraftItems((current) => [...current, createDraftItem()])
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#0044AA]/25 px-3 text-xs font-bold text-[#0044AA] hover:bg-blue-50"
              >
                <LuPlus aria-hidden="true" size={16} /> إضافة بند
              </button>
            </div>

            {draftItems.map((item, index) => {
              const calculatedItem = invoiceItems[index];
              return (
                <fieldset
                  key={item.id}
                  className="min-w-0 space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center justify-between">
                    <legend className="px-1 text-xs font-bold text-slate-500">
                      البند {index + 1}
                    </legend>
                    <button
                      type="button"
                      disabled={draftItems.length === 1}
                      onClick={() =>
                        setDraftItems((current) =>
                          current.filter((entry) => entry.id !== item.id)
                        )
                      }
                      aria-label={`حذف البند ${index + 1}`}
                      title="حذف البند"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <LuTrash2 aria-hidden="true" size={16} />
                    </button>
                  </div>
                  <label className="block text-xs font-bold text-slate-600">
                    وصف العمل
                    <input
                      required
                      value={item.description}
                      onChange={(event) =>
                        updateDraftItem(item.id, {
                          description: event.target.value,
                        })
                      }
                      placeholder="اكتب وصف البند"
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                    />
                  </label>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {WORK_SUGGESTIONS.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() =>
                          updateDraftItem(item.id, { description: suggestion })
                        }
                        className="shrink-0 rounded-full border border-[#0044AA]/20 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0044AA] hover:bg-blue-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <label className="text-xs font-bold text-slate-600">
                      عدد الساعات
                      <input
                        required
                        type="number"
                        min="0.01"
                        step="0.25"
                        inputMode="decimal"
                        value={item.hours}
                        onChange={(event) =>
                          updateDraftItem(item.id, {
                            hours: event.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600">
                      أجرة الساعة ({currencySymbol})
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={item.hourlyRate}
                        onChange={(event) =>
                          updateDraftItem(item.id, {
                            hourlyRate: event.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal"
                      />
                    </label>
                    <div className="col-span-2 flex items-center justify-between rounded-lg border border-blue-100 bg-white px-3 sm:col-span-2">
                      <span className="text-xs font-bold text-slate-500">
                        الإجمالي الفرعي
                      </span>
                      <span className="text-sm font-black text-[#0044AA]">
                        {formatAmount(calculatedItem.subtotal)} {currencySymbol}
                      </span>
                    </div>
                  </div>
                </fieldset>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div>
              <p className="text-xs font-bold text-slate-500">
                إجمالي الفاتورة
              </p>
              <p className="text-2xl font-black text-[#0044AA]">
                {formatAmount(invoiceTotal)} {currencySymbol}
              </p>
            </div>
            <button
              type="submit"
              disabled={saving || customers.length === 0}
              className="h-11 w-full rounded-lg bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-[#003788] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {saving ? 'جارٍ حفظ الفاتورة...' : 'إصدار فاتورة'}
            </button>
          </div>
        </form>
      )}

      {selectedOrder && (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-900">
                الفاتورة جاهزة للطباعة
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {selectedOrder.customer_name} · {selectedOrder.mold_name}
              </p>
            </div>
            <PrintButton>طباعة الفاتورة</PrintButton>
          </div>
          <PrintLayout
            title="فاتورة تصنيع وصيانة قوالب"
            documentNumber={selectedOrder.id}
            date={selectedOrder.invoice_date}
            className="mx-auto w-full max-w-[210mm] border border-slate-200 shadow-sm sm:p-10"
          >
            <div className="mb-5 grid gap-2 border-b border-slate-200 pb-4 sm:grid-cols-2">
              <p className="text-sm text-slate-600">
                العميل:{' '}
                <strong className="text-slate-900">
                  {selectedOrder.customer_name}
                </strong>
              </p>
              <p className="text-sm text-slate-600">
                اسم القالب:{' '}
                <strong className="text-slate-900">
                  {selectedOrder.mold_name}
                </strong>
              </p>
              <p className="text-sm text-slate-600">
                نوع العمل:{' '}
                <strong className="text-slate-900">
                  {workTypeLabel(selectedOrder.work_type)}
                </strong>
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-140 border-collapse text-start text-sm">
                <thead>
                  <tr className="bg-blue-50 text-[#0044AA]">
                    <th className="border border-slate-200 p-2">وصف العمل</th>
                    <th className="border border-slate-200 p-2">الساعات</th>
                    <th className="border border-slate-200 p-2">أجرة الساعة</th>
                    <th className="border border-slate-200 p-2">الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((item) => (
                    <tr key={item.id}>
                      <td className="border border-slate-200 p-2 font-semibold">
                        {item.description}
                      </td>
                      <td className="border border-slate-200 p-2">
                        {formatAmount(item.hours)}
                      </td>
                      <td className="border border-slate-200 p-2">
                        {formatAmount(item.hourly_rate)} {currencySymbol}
                      </td>
                      <td className="border border-slate-200 p-2 font-bold">
                        {formatAmount(item.subtotal)} {currencySymbol}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-black">
                    <td
                      colSpan={3}
                      className="border border-slate-200 p-3 text-end"
                    >
                      الإجمالي النهائي
                    </td>
                    <td className="border border-slate-200 p-3 text-[#0044AA]">
                      {formatAmount(Number(selectedOrder.total_amount))}{' '}
                      {currencySymbol}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </PrintLayout>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-3 py-3 sm:px-4">
          <h2 className="text-sm font-black text-slate-900">
            {maintenanceOnly
              ? 'سجل أوامر الصيانة'
              : 'سجل أوامر التصنيع والصيانة'}
          </h2>
          <span className="text-xs text-slate-500">{orders.length} فاتورة</span>
        </div>
        {loading ? (
          <p role="status" className="p-4 text-sm text-slate-500">
            جارٍ تحميل السجل...
          </p>
        ) : orders.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">
            لا توجد أوامر عمل مسجلة بعد.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {order.customer_name}{' '}
                    <span className="font-normal text-slate-400">·</span>{' '}
                    {order.mold_name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {workTypeLabel(order.work_type)} · {order.invoice_date} ·{' '}
                    {order.items.length} بنود
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <p className="whitespace-nowrap text-sm font-black text-[#0044AA]">
                    {formatAmount(Number(order.total_amount))} {currencySymbol}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(order.id)}
                    className="h-9 rounded-lg border border-[#0044AA]/25 px-3 text-xs font-bold text-[#0044AA] hover:bg-blue-50"
                  >
                    عرض الفاتورة
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
};

export default MoldWorkOrdersTab;
