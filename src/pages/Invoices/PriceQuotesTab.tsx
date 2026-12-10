import { useEffect, useState, type FormEvent } from 'react';
import { LuCheck, LuPlus, LuPrinter, LuTrash2 } from 'react-icons/lu';
import { useTenant } from '../../shared/contexts/TenantContext';
import CustomerSelect from '../../shared/components/CustomerSelect';
import { supabase } from '../../utils/supabaseClient';
import type { InvoicePrefill } from './AddInvoiceModal';

interface QuoteMachine {
  id: string;
  name: string;
  tonnage: number;
  default_hourly_rate: number;
}

interface PriceQuote {
  id: string;
  company_id: string;
  title: string;
  intro_text: string;
  customer_name: string;
  quote_date: string;
  created_at: string;
}

interface PriceQuoteItem {
  id: string;
  company_id: string;
  price_quote_id: string;
  item_name: string;
  machine_name: string;
  production_hours: number;
  total_kg: number;
  machine_rent: number;
  note: string | null;
}

interface QuoteItemDraft {
  draftId: string;
  item_name: string;
  machine_name: string;
  production_hours: string;
  total_kg: string;
  machine_rent: string;
  note: string;
}

interface CustomerOption {
  name: string;
}

const TODAY = new Date().toISOString().slice(0, 10);
const DEFAULT_INTRO =
  'نقدّم لكم تفاصيل أجرة التصنيع لكل كيلوغرام وفق العملة المعتمدة.';

const createDraftItem = (): QuoteItemDraft => ({
  draftId: crypto.randomUUID(),
  item_name: '',
  machine_name: '',
  production_hours: '20',
  total_kg: '',
  machine_rent: '',
  note: '',
});

const formatNumber = (value: number): string =>
  Number.isFinite(value)
    ? new Intl.NumberFormat('ar-SY', { maximumFractionDigits: 3 }).format(value)
    : '—';

const getMachineLabel = (machine: QuoteMachine): string =>
  `${machine.name} ${formatNumber(Number(machine.tonnage))} طن`;

const getCalculations = (item: {
  production_hours: number | string;
  total_kg: number | string;
  machine_rent: number | string;
}) => {
  const hours = Number(item.production_hours);
  const totalKg = Number(item.total_kg);
  const rent = Number(item.machine_rent);
  const kgPerHour = hours > 0 && totalKg >= 0 ? totalKg / hours : 0;
  const hourlyRate = hours > 0 && rent >= 0 ? rent / hours : 0;
  const costPerKg = kgPerHour > 0 ? hourlyRate / kgPerHour : 0;

  return {
    kgPerHour,
    hourlyRate,
    costPerKg: Number(costPerKg.toFixed(3)),
  };
};

interface PriceQuotesTabProps {
  onConvertToInvoice: (draft: InvoicePrefill) => void;
}

const PriceQuotesTab = ({ onConvertToInvoice }: PriceQuotesTabProps) => {
  const {
    companyId,
    company,
    appSettings,
    invoiceSettings,
    isDemoGuest,
    notifyDemoBlocked,
  } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [quotes, setQuotes] = useState<PriceQuote[]>([]);
  const [quoteItems, setQuoteItems] = useState<PriceQuoteItem[]>([]);
  const [machines, setMachines] = useState<QuoteMachine[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [title, setTitle] = useState('تكلفة حقن PPR');
  const [introText, setIntroText] = useState(DEFAULT_INTRO);
  const [customerName, setCustomerName] = useState('');
  const [quoteDate, setQuoteDate] = useState(TODAY);
  const [draftItems, setDraftItems] = useState<QuoteItemDraft[]>([
    createDraftItem(),
  ]);
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      const [quoteResult, itemResult, machineResult, customerResult] =
        await Promise.all([
          supabase
            .from('price_quotes')
            .select(
              'id, company_id, title, intro_text, customer_name, quote_date, created_at'
            )
            .eq('company_id', companyId)
            .order('quote_date', { ascending: false }),
          supabase
            .from('price_quote_items')
            .select(
              'id, company_id, price_quote_id, item_name, machine_name, production_hours, total_kg, machine_rent, note'
            )
            .eq('company_id', companyId),
          supabase
            .from('machines')
            .select('id, name, tonnage, default_hourly_rate')
            .eq('company_id', companyId)
            .order('tonnage'),
          supabase
            .from('customers')
            .select('name')
            .eq('company_id', companyId)
            .order('name'),
        ]);

      if (!active) return;
      const failedResult =
        quoteResult.error ??
        itemResult.error ??
        machineResult.error ??
        customerResult.error;
      if (failedResult) setError(failedResult.message);
      setQuotes((quoteResult.data ?? []) as unknown as PriceQuote[]);
      setQuoteItems((itemResult.data ?? []) as unknown as PriceQuoteItem[]);
      setMachines((machineResult.data ?? []) as unknown as QuoteMachine[]);
      setCustomers((customerResult.data ?? []) as unknown as CustomerOption[]);
      setLoading(false);
    };

    void loadData();
    return () => {
      active = false;
    };
  }, [companyId]);

  const selectedQuote = quotes.find((quote) => quote.id === selectedQuoteId);
  const selectedItems = selectedQuote
    ? quoteItems.filter((item) => item.price_quote_id === selectedQuote.id)
    : [];

  const convertQuoteToInvoice = (quote: PriceQuote) => {
    const items = quoteItems
      .filter((item) => item.price_quote_id === quote.id)
      .map((item) => {
        const costPerKg = getCalculations(item).costPerKg;
        return {
          product_id: null,
          item_title: item.item_name,
          item_subtitle: item.machine_name,
          item_reference: '',
          item_material_type: '',
          item_material_qty: `${item.total_kg} كغ`,
          item_weight: `${item.total_kg} كغ`,
          item_time: `${item.production_hours} ساعة`,
          item_total_time: `${item.production_hours} ساعة`,
          item_quantity: Number(item.total_kg),
          item_price: costPerKg,
        };
      });
    if (items.length === 0) {
      setError('لا يحتوي عرض السعر على بنود قابلة للتحويل.');
      return;
    }
    onConvertToInvoice({
      customerName: quote.customer_name,
      items: items.map((item, index) => {
        const quoteItem = quoteItems.filter(
          (entry) => entry.price_quote_id === quote.id
        )[index];
        return {
          ...item,
          item_subtitle: [
            item.item_subtitle,
            quoteItem?.note ? `ملاحظة: ${quoteItem.note}` : '',
          ]
            .filter(Boolean)
            .join(' · '),
        };
      }),
      notes: [quote.title, quote.intro_text].filter(Boolean).join('\n\n'),
    });
  };

  const updateDraftItem = (
    draftId: string,
    patch: Partial<Omit<QuoteItemDraft, 'draftId'>>
  ) => {
    setDraftItems((current) =>
      current.map((item) =>
        item.draftId === draftId ? { ...item, ...patch } : item
      )
    );
  };

  const saveQuote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest) {
      notifyDemoBlocked();
      return;
    }
    if (!customers.some((customer) => customer.name === customerName)) {
      setError('اختر زبوناً مسجلاً من القائمة.');
      return;
    }
    const hasInvalidItem = draftItems.some((item) => {
      const hours = Number(item.production_hours);
      const kg = Number(item.total_kg);
      const rent = Number(item.machine_rent);
      return (
        !item.item_name.trim() ||
        !item.machine_name.trim() ||
        !Number.isFinite(hours) ||
        hours <= 0 ||
        !Number.isFinite(kg) ||
        kg < 0 ||
        !Number.isFinite(rent) ||
        rent < 0
      );
    });
    if (hasInvalidItem) {
      setError('أكمل بيانات كل بند وتأكد من صحة ساعات الإنتاج والكميات.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { data: savedQuote, error: quoteError } = await supabase
        .from('price_quotes')
        .insert({
          company_id: companyId,
          title: title.trim(),
          intro_text: introText.trim(),
          customer_name: customerName.trim(),
          quote_date: quoteDate,
        })
        .select(
          'id, company_id, title, intro_text, customer_name, quote_date, created_at'
        )
        .single();
      if (quoteError) throw new Error(quoteError.message);

      const createdQuote = savedQuote as unknown as PriceQuote;
      const rows = draftItems.map((item) => ({
        company_id: companyId,
        price_quote_id: createdQuote.id,
        item_name: item.item_name.trim(),
        machine_name: item.machine_name.trim(),
        production_hours: Number(item.production_hours),
        total_kg: Number(item.total_kg),
        machine_rent: Number(item.machine_rent),
        note: item.note.trim() || null,
      }));
      const { data: savedItems, error: itemsError } = await supabase
        .from('price_quote_items')
        .insert(rows)
        .select(
          'id, company_id, price_quote_id, item_name, machine_name, production_hours, total_kg, machine_rent, note'
        );
      if (itemsError) throw new Error(itemsError.message);

      setQuotes((current) => [createdQuote, ...current]);
      setQuoteItems((current) => [
        ...((savedItems ?? []) as unknown as PriceQuoteItem[]),
        ...current,
      ]);
      setSelectedQuoteId(createdQuote.id);
      setTitle('تكلفة حقن PPR');
      setIntroText(DEFAULT_INTRO);
      setCustomerName('');
      setQuoteDate(TODAY);
      setDraftItems([createDraftItem()]);
      setNotice('تم حفظ عرض السعر وبنوده.');
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : 'تعذر حفظ عرض السعر.'
      );
    } finally {
      setSaving(false);
    }
  };

  const printQuote = (quote: PriceQuote, items: PriceQuoteItem[]) => (
    <div className="quote-preview-backdrop fixed inset-0 z-100 overflow-y-auto bg-black/60 p-3 sm:p-6">
      <div className="quote-preview-actions mx-auto mb-3 flex max-w-[210mm] justify-end gap-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-4 text-sm font-bold text-white"
        >
          <LuPrinter /> طباعة / حفظ PDF
        </button>
        <button
          type="button"
          onClick={() => setSelectedQuoteId(null)}
          className="h-10 rounded-lg bg-white px-4 text-sm font-bold text-slate-700"
        >
          إغلاق
        </button>
      </div>
      <article
        className="price-quote-print mx-auto min-h-[297mm] w-full max-w-[210mm] bg-white p-6 text-slate-900 shadow-xl sm:p-12"
        dir="rtl"
      >
        <div className="-mx-6 -mt-6 mb-8 h-2 bg-primary-700 sm:-mx-12 sm:-mt-12" />
        <header className="mb-8 flex items-center justify-between gap-5 border-b-2 border-primary-700 pb-5">
          <div className="flex min-w-0 items-center gap-4">
            <img
              src={company?.logo_url || appSettings.logo_url || '/logo.png'}
              alt="شعار الشركة"
              className="h-20 w-24 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <p className="text-xl font-black text-slate-900">
                {company?.name || 'الشركة'}
              </p>
              {invoiceSettings.address && (
                <p className="mt-1 text-xs text-slate-600">
                  {invoiceSettings.address}
                </p>
              )}
              {invoiceSettings.phone && (
                <p className="mt-1 text-xs text-slate-600" dir="ltr">
                  {invoiceSettings.phone}
                </p>
              )}
            </div>
          </div>
          <div className="shrink-0 text-left text-sm text-slate-600" dir="ltr">
            <span className="font-bold">التاريخ</span>
            <p className="mt-1 font-mono text-slate-900">{quote.quote_date}</p>
          </div>
        </header>
        <div className="mb-6 border-b border-slate-200 pb-5 text-center">
          <p className="mb-1 text-xs font-bold text-primary-700">
            عرض سعر قبل الاعتماد
          </p>
          <h1 className="text-3xl font-black leading-tight">{quote.title}</h1>
          <p className="mt-2 text-sm text-slate-600">
            الزبون:{' '}
            <span className="font-bold text-slate-900">
              {quote.customer_name}
            </span>
          </p>
        </div>
        <p className="my-6 whitespace-pre-wrap text-sm leading-7 text-slate-700">
          {quote.intro_text}
        </p>

        <div className="space-y-5">
          {items.map((item, index) => {
            const values = getCalculations(item);
            const hours = Number(item.production_hours);
            const totalKg = Number(item.total_kg);
            const rent = Number(item.machine_rent);
            return (
              <section key={item.id} className="break-inside-avoid">
                <h2 className="mb-3 rounded-lg bg-sky-50 px-4 py-3 text-base font-black text-sky-950">
                  {new Intl.NumberFormat('ar').format(index + 1)}.{' '}
                  {item.item_name}
                </h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-bold text-slate-500">
                      مدة الإنتاج
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      إنتاج {formatNumber(hours)} ساعة → {formatNumber(totalKg)}{' '}
                      كيلوغرام
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-bold text-slate-500">
                      الإنتاج بالكيلوغرام في الساعة
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {formatNumber(totalKg)} ÷ {formatNumber(hours)} ={' '}
                      {formatNumber(values.kgPerHour)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-bold text-slate-500">
                      إيجار الماكينة
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {item.machine_name} لمدة {formatNumber(hours)} ساعة →{' '}
                      {formatNumber(rent)} {currencySymbol}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs font-bold text-slate-500">
                      أجرة الساعة ({currencySymbol})
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {formatNumber(rent)} ÷ {formatNumber(hours)} ={' '}
                      {formatNumber(values.hourlyRate)}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 sm:col-span-2">
                    <p className="text-xs font-bold text-emerald-800">
                      أجرة تصنيع الكيلو ({currencySymbol})
                    </p>
                    <p className="mt-1 text-base font-black text-emerald-950">
                      {formatNumber(values.hourlyRate)} ÷{' '}
                      {formatNumber(values.kgPerHour)} ≈{' '}
                      {formatNumber(values.costPerKg)} {currencySymbol} / كغ
                    </p>
                  </div>
                </div>
                {item.note && (
                  <p className="mt-2 border-r-4 border-sky-400 bg-sky-50/70 px-3 py-2 text-sm leading-6 text-slate-700">
                    <span className="font-bold">ملاحظة:</span> {item.note}
                  </p>
                )}
              </section>
            );
          })}
        </div>
        <footer className="mt-10 border-t border-slate-300 pt-4 text-center text-xs text-slate-500">
          مع التقدير، {company?.name || 'إدارة الشركة'}
        </footer>
      </article>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4">
          <h2 className="text-lg font-black text-slate-900">
            إنشاء عرض سعر جديد
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            أدخل بيانات العرض وبنود الإنتاج، وستظهر تكلفة الكيلو لكل بند مباشرة.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
          >
            {notice}
          </p>
        )}

        <form onSubmit={saveQuote} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-bold text-slate-700 sm:col-span-2">
              العنوان الرئيسي
              <input
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
              />
            </label>
            <label className="text-sm font-bold text-slate-700 sm:col-span-2">
              النص التمهيدي
              <textarea
                value={introText}
                onChange={(event) => setIntroText(event.target.value)}
                rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="text-sm font-bold text-slate-700">
              اسم الزبون
              <CustomerSelect
                required
                value={customerName}
                customers={customers.map((customer) => customer.name)}
                onChange={setCustomerName}
                disabled={customers.length === 0}
              />
            </label>
            <label className="text-sm font-bold text-slate-700">
              تاريخ العرض
              <input
                required
                type="date"
                value={quoteDate}
                onChange={(event) => setQuoteDate(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
              />
            </label>
          </div>

          <datalist id="quote-machines">
            {machines.map((machine) => (
              <option key={machine.id} value={getMachineLabel(machine)} />
            ))}
          </datalist>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-bold text-slate-800">بنود عرض السعر</h3>
              <button
                type="button"
                onClick={() =>
                  setDraftItems((current) => [...current, createDraftItem()])
                }
                className="flex h-9 items-center gap-1.5 rounded-lg border border-primary-200 px-3 text-sm font-bold text-primary-700 hover:bg-primary-50"
              >
                <LuPlus /> إضافة بند
              </button>
            </div>

            {draftItems.map((item, index) => {
              const calculations = getCalculations(item);
              return (
                <article
                  key={item.draftId}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="text-sm font-black text-slate-800">
                      البند {new Intl.NumberFormat('ar').format(index + 1)}
                    </h4>
                    <button
                      type="button"
                      disabled={draftItems.length === 1}
                      onClick={() =>
                        setDraftItems((current) =>
                          current.filter(
                            (entry) => entry.draftId !== item.draftId
                          )
                        )
                      }
                      aria-label={`حذف البند ${index + 1}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                    >
                      <LuTrash2 />
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="text-xs font-bold text-slate-600">
                      اسم القطعة / القالب
                      <input
                        required
                        value={item.item_name}
                        onChange={(event) =>
                          updateDraftItem(item.draftId, {
                            item_name: event.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600">
                      الماكينة أو اكتب اسمها
                      <input
                        required
                        list="quote-machines"
                        value={item.machine_name}
                        onChange={(event) => {
                          const machineName = event.target.value;
                          const machine = machines.find(
                            (entry) => getMachineLabel(entry) === machineName
                          );
                          updateDraftItem(item.draftId, {
                            machine_name: machineName,
                            ...(machine
                              ? {
                                  machine_rent: String(
                                    Number(machine.default_hourly_rate) *
                                      (Number(item.production_hours) || 0)
                                  ),
                                }
                              : {}),
                          });
                        }}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600">
                      ساعات الإنتاج
                      <input
                        required
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={item.production_hours}
                        onChange={(event) =>
                          updateDraftItem(item.draftId, {
                            production_hours: event.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600">
                      إجمالي الإنتاج (كغ)
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.001"
                        value={item.total_kg}
                        onChange={(event) =>
                          updateDraftItem(item.draftId, {
                            total_kg: event.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600">
                      إيجار الماكينة للمدة ({currencySymbol})
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.001"
                        value={item.machine_rent}
                        onChange={(event) =>
                          updateDraftItem(item.draftId, {
                            machine_rent: event.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600 sm:col-span-2 lg:col-span-1">
                      ملاحظة البند
                      <input
                        value={item.note}
                        onChange={(event) =>
                          updateDraftItem(item.draftId, {
                            note: event.target.value,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                  </div>
                  <div className="mt-3 grid gap-2 rounded-lg bg-white p-3 text-xs sm:grid-cols-3">
                    <p className="text-slate-600">
                      الإنتاج / ساعة:{' '}
                      <strong className="text-slate-900">
                        {formatNumber(calculations.kgPerHour)} كغ
                      </strong>
                    </p>
                    <p className="text-slate-600">
                      أجرة الساعة:{' '}
                      <strong className="text-slate-900">
                        {formatNumber(calculations.hourlyRate)} {currencySymbol}
                      </strong>
                    </p>
                    <p className="font-bold text-emerald-800">
                      تكلفة الكيلو: {formatNumber(calculations.costPerKg)}{' '}
                      {currencySymbol}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-lg bg-primary-600 px-5 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {saving ? 'جارٍ حفظ العرض...' : 'حفظ عرض السعر'}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="font-black text-slate-900">عروض الأسعار السابقة</h2>
        </div>
        {loading ? (
          <p className="p-5 text-sm text-slate-500">جارٍ تحميل العروض...</p>
        ) : quotes.length === 0 ? (
          <p className="p-5 text-sm text-slate-500">
            لا توجد عروض أسعار محفوظة بعد.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {quotes.map((quote) => (
              <div
                key={quote.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="font-bold text-slate-800">{quote.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {quote.customer_name} · {quote.quote_date}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedQuoteId(quote.id)}
                    className="flex h-9 items-center gap-2 rounded-lg border border-primary-200 px-3 text-sm font-bold text-primary-700 hover:bg-primary-50"
                  >
                    <LuPrinter /> معاينة / طباعة الورقة
                  </button>
                  <button
                    type="button"
                    onClick={() => convertQuoteToInvoice(quote)}
                    disabled={isDemoGuest}
                    className="flex h-9 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <LuCheck /> تحويل إلى فاتورة معتمدة
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {selectedQuote && printQuote(selectedQuote, selectedItems)}
    </div>
  );
};

export default PriceQuotesTab;
