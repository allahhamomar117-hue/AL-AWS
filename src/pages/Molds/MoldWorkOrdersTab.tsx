import { formatNumber } from '../../utils/format';
import { useEffect, useState, type FormEvent } from 'react';
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import SalesDocument from '../../components/print/SalesDocument';
import { salesDate, salesMoney } from '../../components/print/salesFormat';
import { formatAmountInWords } from '../../components/print/amountInWords';
import PrintButton from '../../components/ui/PrintButton';
import CustomerSelect from '../../shared/components/CustomerSelect';
import { useTenant } from '../../shared/contexts/tenantState';
import { useLang } from '../../shared/hooks/useLang';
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

const WORK_TYPES: ReadonlyArray<{
  value: WorkType;
  arabic: string;
  english: string;
}> = [
  { value: 'manufacturing', arabic: 'تصنيع قالب جديد', english: 'New mold manufacturing' },
  { value: 'maintenance', arabic: 'صيانة قالب', english: 'Mold maintenance' },
  { value: 'modification', arabic: 'تعديل قالب', english: 'Mold modification' },
];

const WORK_SUGGESTIONS = [
  { arabic: 'تفريز', english: 'Milling' },
  { arabic: 'جلخ', english: 'Grinding' },
  { arabic: 'خراطة', english: 'Turning' },
  { arabic: 'إضافة دفاشات', english: 'Add ejector pins' },
  { arabic: 'تلميع', english: 'Polishing' },
  { arabic: 'لحام', english: 'Welding' },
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

const workTypeLabel = (workType: WorkType, arabic: boolean): string => {
  const option = WORK_TYPES.find((item) => item.value === workType);
  return option ? (arabic ? option.arabic : option.english) : workType;
};

const MoldWorkOrdersTab = ({
  maintenanceOnly = false,
}: {
  maintenanceOnly?: boolean;
}) => {
  const { isArabic, tr } = useLang();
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
      setError(tr('اختر عميلاً مسجلاً من القائمة.', 'Choose a registered customer.'));
      return;
    }
    if (!moldName.trim()) {
      setError(tr('أدخل اسم القالب.', 'Enter the mold name.'));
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
      setError(
        tr(
          'أكمل وصف كل بند وأدخل ساعات وأجرة ساعة صحيحتين.',
          'Describe each item and enter valid hours and hourly rates.'
        )
      );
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
      setNotice(tr('تم إصدار الفاتورة وحفظ أمر العمل.', 'Invoice issued and work order saved.'));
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
                  ? tr('تسجيل صيانة قالب', 'Record mold maintenance')
                  : tr('تسجيل عمل تصنيع أو صيانة', 'Record manufacturing or maintenance')}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {tr(
                  'أدخل الساعات وأجرة الساعة لإصدار فاتورة مفصلة.',
                  'Enter hours and hourly rates to issue an itemized invoice.'
                )}
              </p>
            </div>
            <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#0044AA]">
              {tr('فوترة بالساعات', 'Hourly billing')}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-slate-600">
              {tr('نوع العمل', 'Work type')}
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
                    {isArabic ? option.arabic : option.english}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('تاريخ الفاتورة', 'Invoice date')}
              <input
                required
                type="date"
                value={invoiceDate}
                onChange={(event) => setInvoiceDate(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('العميل', 'Customer')}
              <CustomerSelect
                required
                value={customerName}
                customers={customers.map((customer) => customer.name)}
                onChange={setCustomerName}
                disabled={customers.length === 0}
                placeholder={
                  customers.length
                    ? undefined
                    : tr('لا يوجد عملاء مسجلون', 'No customers registered')
                }
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('اسم القالب', 'Mold name')}
              <input
                required
                value={moldName}
                onChange={(event) => setMoldName(event.target.value)}
                placeholder={tr('مثال: قالب غطاء 250 مل', 'e.g. 250 ml lid mold')}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"
              />
            </label>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-800">
                {tr('بنود العمل', 'Work items')}
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraftItems((current) => [...current, createDraftItem()])
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#0044AA]/25 px-3 text-xs font-bold text-[#0044AA] hover:bg-blue-50"
              >
                <LuPlus aria-hidden="true" size={16} /> {tr('إضافة بند', 'Add item')}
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
                      {tr('البند', 'Item')} {index + 1}
                    </legend>
                    <button
                      type="button"
                      disabled={draftItems.length === 1}
                      onClick={() =>
                        setDraftItems((current) =>
                          current.filter((entry) => entry.id !== item.id)
                        )
                      }
                      aria-label={`${tr('حذف البند', 'Delete item')} ${index + 1}`}
                      title={tr('حذف البند', 'Delete item')}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <LuTrash2 aria-hidden="true" size={16} />
                    </button>
                  </div>
                  <label className="block text-xs font-bold text-slate-600">
                    {tr('وصف العمل', 'Work description')}
                    <input
                      required
                      value={item.description}
                      onChange={(event) =>
                        updateDraftItem(item.id, {
                          description: event.target.value,
                        })
                      }
                      placeholder={tr('اكتب وصف البند', 'Describe this item')}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                    />
                  </label>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {WORK_SUGGESTIONS.map((suggestion) => {
                      const label = isArabic
                        ? suggestion.arabic
                        : suggestion.english;
                      return (
                      <button
                        key={suggestion.english}
                        type="button"
                        onClick={() =>
                          updateDraftItem(item.id, { description: label })
                        }
                        className="shrink-0 rounded-full border border-[#0044AA]/20 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0044AA] hover:bg-blue-50"
                      >
                        {label}
                      </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <label className="text-xs font-bold text-slate-600">
                      {tr('عدد الساعات', 'Hours')}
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
                      {tr('أجرة الساعة', 'Hourly rate')} ({currencySymbol})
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
                        {tr('الإجمالي الفرعي', 'Subtotal')}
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
                {tr('إجمالي الفاتورة', 'Invoice total')}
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
              {saving
                ? tr('جارٍ حفظ الفاتورة...', 'Saving invoice...')
                : tr('إصدار فاتورة', 'Issue invoice')}
            </button>
          </div>
        </form>
      )}

      {selectedOrder && (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-900">
                {tr('الفاتورة جاهزة للطباعة', 'Invoice ready to print')}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {selectedOrder.customer_name} · {selectedOrder.mold_name}
              </p>
            </div>
            <PrintButton>{tr('طباعة الفاتورة', 'Print invoice')}</PrintButton>
          </div>
          <SalesDocument
            kind="invoice"
            number={selectedOrder.id}
            date={salesDate(selectedOrder.invoice_date)}
          >
            {({ start, end, last }) => (
              <>
                <div className="sales-parties">
                  <section>
                    <h2>{tr('فاتورة إلى', 'Invoice to')}</h2>
                    <h3>{selectedOrder.customer_name}</h3>
                  </section>
                  <section>
                    <h2>{tr('تصنيع وصيانة قوالب', 'Mold manufacturing and maintenance')}</h2>
                    <p>
                      {tr('اسم القالب', 'Mold')}
                      <b>{selectedOrder.mold_name}</b>
                    </p>
                    <p>
                      {tr('نوع العمل', 'Work type')}
                      <b>{workTypeLabel(selectedOrder.work_type, isArabic)}</b>
                    </p>
                  </section>
                </div>
                <table className="sales-items" data-compact={selectedOrder.items.length >= 5}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{tr('وصف العمل', 'Description')}</th>
                      <th>{tr('الساعات', 'Hours')}</th>
                      <th>{tr('أجرة الساعة', 'Hourly rate')}</th>
                      <th>{tr('الإجمالي', 'Total')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.slice(start, end).map((item, index) => (
                      <tr key={item.id} data-print-row>
                        <td>{start + index + 1}</td>
                        <td>
                          <strong>{item.description}</strong>
                        </td>
                        <td>{formatAmount(item.hours)}</td>
                        <td>
                          <bdi dir="ltr">{salesMoney(item.hourly_rate, currencySymbol)}</bdi>
                        </td>
                        <td>
                          <bdi dir="ltr">{salesMoney(item.subtotal, currencySymbol)}</bdi>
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
                          Number(selectedOrder.total_amount),
                          currencySymbol,
                          isArabic
                        )}
                      </strong>
                    </div>
                    <div>
                      <p className="sales-total">
                        {tr('الإجمالي النهائي', 'Grand total')}
                        <bdi dir="ltr">
                          {salesMoney(Number(selectedOrder.total_amount), currencySymbol)}
                        </bdi>
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </SalesDocument>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-3 py-3 sm:px-4">
          <h2 className="text-sm font-black text-slate-900">
            {maintenanceOnly
              ? tr('سجل أوامر الصيانة', 'Maintenance work orders')
              : tr('سجل أوامر التصنيع والصيانة', 'Manufacturing and maintenance work orders')}
          </h2>
          <span className="text-xs text-slate-500">
            {orders.length} {tr('فاتورة', 'invoices')}
          </span>
        </div>
        {loading ? (
          <p role="status" className="p-4 text-sm text-slate-500">
            {tr('جارٍ تحميل السجل...', 'Loading history...')}
          </p>
        ) : orders.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">
            {tr('لا توجد أوامر عمل مسجلة بعد.', 'No work orders recorded yet.')}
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
                    {workTypeLabel(order.work_type, isArabic)} · {order.invoice_date} ·{' '}
                    {order.items.length} {tr('بنود', 'items')}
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
                    {tr('عرض الفاتورة', 'View invoice')}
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
