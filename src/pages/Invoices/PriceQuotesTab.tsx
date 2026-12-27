import { normalizeEnglishNumerals, formatNumber } from '../../utils/format';
import { machineDisplayName } from '../../utils/machineName';
import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  LuCheck,
  LuEye,
  LuPencil,
  LuPlus,
  LuTrash2,
  LuX,
} from 'react-icons/lu';
import PrintLayout from '../../components/print/PrintLayout';
import PrintButton from '../../components/ui/PrintButton';
import { SkeletonShimmer } from '../../shared/components/PageSkeleton';
import { useTenant } from '../../shared/contexts/tenantState';
import CustomerSelect from '../../shared/components/CustomerSelect';
import FinancialAmountInput, {
  FinancialCurrencyControls,
} from '../../shared/components/FinancialAmountInput';
import {
  convertFinancialAmountToUsd,
  useFinancialAmount,
  type FinancialCurrency,
} from '../../shared/components/financialAmountUtils';
import { supabase } from '../../utils/supabaseClient';
import type { InvoicePrefill } from './AddInvoiceModal';
import { formatDocumentNumber } from './invoiceNumber';

interface QuoteMachine {
  id: string;
  name: string;
  default_hourly_rate: number;
}

interface PriceQuote {
  id: string;
  company_id: string;
  document_number: number;
  title: string;
  intro_text: string;
  customer_name: string;
  quote_date: string;
  currency: FinancialCurrency | null;
  exchange_rate: number | null;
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
  usd_amount: number | null;
  note: string | null;
}

interface QuoteItemDraft {
  draftId: string;
  sourceId?: string;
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
  onEditQuote: () => void;
  historyOnly: boolean;
  searchTerm: string;
}

const PriceQuotesTab = ({
  onConvertToInvoice,
  onEditQuote,
  historyOnly,
  searchTerm,
}: PriceQuotesTabProps) => {
  const {
    companyId,
    appSettings,
    isDemoGuest,
    isDemoInteractive,
    notifyDemoBlocked,
  } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const defaultCurrency: FinancialCurrency =
    currencySymbol === 'ل.س' ? 'ل.س' : '$';
  const financialAmount = useFinancialAmount(defaultCurrency);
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
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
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
              'id, company_id, document_number, title, intro_text, customer_name, quote_date, currency, exchange_rate, created_at'
            )
            .eq('company_id', companyId)
            .order('quote_date', { ascending: false }),
          supabase
            .from('price_quote_items')
            .select(
              'id, company_id, price_quote_id, item_name, machine_name, production_hours, total_kg, machine_rent, usd_amount, note'
            )
            .eq('company_id', companyId),
          supabase
            .from('machines')
            .select('id, name, default_hourly_rate')
            .eq('company_id', companyId)
            .order('name'),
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

  const machineOption = (machine: QuoteMachine) =>
    `${normalizeEnglishNumerals(machine.name)} · ${formatNumber(machine.default_hourly_rate)} ${currencySymbol}/ساعة`;

  const selectedQuote = quotes.find((quote) => quote.id === selectedQuoteId);
  const selectedItems = selectedQuote
    ? quoteItems.filter((item) => item.price_quote_id === selectedQuote.id)
    : [];
  const filteredQuotes = quotes.filter((quote) =>
    `${quote.title} ${quote.customer_name} ${quote.quote_date} ${formatDocumentNumber(
      'Q',
      quote.document_number
    )} ${quote.document_number}`
      .toLocaleLowerCase()
      .includes((historyOnly ? searchTerm : '').trim().toLocaleLowerCase())
  );

  const convertQuoteToInvoice = (quote: PriceQuote) => {
    const items = quoteItems
      .filter((item) => item.price_quote_id === quote.id)
      .map((item) => {
        const costPerKg = getCalculations(item).costPerKg;
        return {
          product_id: null,
          item_title: item.item_name,
          item_subtitle: machineDisplayName(item.machine_name),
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
    if (isDemoGuest && !isDemoInteractive) {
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
    if (
      draftItems.some(
        (item) =>
          convertFinancialAmountToUsd(
            item.machine_rent,
            financialAmount.currency,
            financialAmount.exchangeRate
          ) === null
      )
    ) {
      setError('أدخل سعر صرف صحيحاً لتحويل مبالغ العرض إلى الدولار.');
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const quotePayload = {
        title: title.trim(),
        intro_text: introText.trim(),
        customer_name: customerName.trim(),
        quote_date: quoteDate,
        currency: financialAmount.currency,
        exchange_rate:
          financialAmount.currency === 'ل.س'
            ? Number(financialAmount.exchangeRate)
            : null,
      };
      const quoteResult = editingQuoteId
        ? await supabase
            .from('price_quotes')
            .update(quotePayload)
            .eq('id', editingQuoteId)
            .eq('company_id', companyId)
            .select(
              'id, company_id, document_number, title, intro_text, customer_name, quote_date, currency, exchange_rate, created_at'
            )
            .single()
        : await supabase
            .from('price_quotes')
            .insert({
              company_id: companyId,
              ...quotePayload,
            })
            .select(
              'id, company_id, document_number, title, intro_text, customer_name, quote_date, currency, exchange_rate, created_at'
            )
            .single();
      if (quoteResult.error) throw new Error(quoteResult.error.message);

      const createdQuote = quoteResult.data as unknown as PriceQuote;
      const rows = draftItems.map((item) => ({
        ...(item.sourceId ? { id: item.sourceId } : {}),
        company_id: companyId,
        price_quote_id: createdQuote.id,
        item_name: item.item_name.trim(),
        machine_name: item.machine_name.trim(),
        production_hours: Number(item.production_hours),
        total_kg: Number(item.total_kg),
        machine_rent: Number(item.machine_rent),
        usd_amount:
          convertFinancialAmountToUsd(
            item.machine_rent,
            financialAmount.currency,
            financialAmount.exchangeRate
          ) ?? 0,
        note: item.note.trim() || null,
      }));
      const { data: savedItems, error: itemsError } = await supabase
        .from('price_quote_items')
        .upsert(rows, { onConflict: 'id' })
        .select(
          'id, company_id, price_quote_id, item_name, machine_name, production_hours, total_kg, machine_rent, usd_amount, note'
        );
      if (itemsError) throw new Error(itemsError.message);

      const retainedItemIds = new Set(
        draftItems.flatMap((item) => (item.sourceId ? [item.sourceId] : []))
      );
      const removedItemIds = editingQuoteId
        ? quoteItems
            .filter((item) => item.price_quote_id === editingQuoteId)
            .filter((item) => !retainedItemIds.has(item.id))
            .map((item) => item.id)
        : [];
      if (removedItemIds.length > 0) {
        const { error: deleteItemsError } = await supabase
          .from('price_quote_items')
          .delete()
          .in('id', removedItemIds)
          .eq('company_id', companyId);
        if (deleteItemsError) throw new Error(deleteItemsError.message);
      }

      const savedQuoteItems = (savedItems ?? []) as unknown as PriceQuoteItem[];
      setQuotes((current) => [
        createdQuote,
        ...current.filter((quote) => quote.id !== createdQuote.id),
      ]);
      setQuoteItems((current) => [
        ...savedQuoteItems,
        ...current.filter((item) => item.price_quote_id !== createdQuote.id),
      ]);
      setSelectedQuoteId(createdQuote.id);
      setEditingQuoteId(null);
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

  const startEditQuote = (quote: PriceQuote) => {
    setEditingQuoteId(quote.id);
    setTitle(quote.title);
    setIntroText(quote.intro_text);
    setCustomerName(quote.customer_name);
    setQuoteDate(quote.quote_date);
    financialAmount.setCurrency(quote.currency ?? defaultCurrency);
    if (quote.exchange_rate !== null) {
      financialAmount.setExchangeRate(String(quote.exchange_rate));
    }
    const items = quoteItems.filter((item) => item.price_quote_id === quote.id);
    setDraftItems(
      items.length > 0
        ? items.map((item) => ({
            draftId: crypto.randomUUID(),
            sourceId: item.id,
            item_name: item.item_name,
            machine_name: machineDisplayName(item.machine_name),
            production_hours: String(item.production_hours),
            total_kg: String(item.total_kg),
            machine_rent: String(item.machine_rent),
            note: item.note ?? '',
          }))
        : [createDraftItem()]
    );
    setSelectedQuoteId(null);
    onEditQuote();
  };

  const deleteQuote = async (quote: PriceQuote) => {
    if (isDemoGuest && !isDemoInteractive) {
      notifyDemoBlocked();
      return;
    }
    if (!window.confirm(`هل تريد حذف عرض السعر «${quote.title}»؟`)) return;

    setSaving(true);
    setError('');
    setNotice('');
    const { error: deleteError } = await supabase
      .from('price_quotes')
      .delete()
      .eq('id', quote.id)
      .eq('company_id', companyId);
    if (deleteError) {
      setError(deleteError.message);
    } else {
      setQuotes((current) => current.filter((entry) => entry.id !== quote.id));
      setQuoteItems((current) =>
        current.filter((item) => item.price_quote_id !== quote.id)
      );
      if (selectedQuoteId === quote.id) setSelectedQuoteId(null);
      setNotice('تم حذف عرض السعر.');
    }
    setSaving(false);
  };

  const cancelQuoteEdit = () => {
    setEditingQuoteId(null);
    setTitle('تكلفة حقن PPR');
    setIntroText(DEFAULT_INTRO);
    setCustomerName('');
    setQuoteDate(TODAY);
    setDraftItems([createDraftItem()]);
  };

  const printQuote = (quote: PriceQuote, items: PriceQuoteItem[]) => (
    <PrintLayout
      salesDocument
      title="عرض سعر"
      englishTitle="QUOTATION"
      documentNumber={formatDocumentNumber('Q', quote.document_number)}
      documentNumberLabel="رقم العرض"
      date={quote.quote_date}
      dateLabel="تاريخ العرض"
      recipientSignatureLabel="توقيع العميل"
      className="quote-print-document"
    >
      {({ start, end }) => (
        <>
          <div className="quote-parties mb-4 grid grid-cols-2 gap-3 border-b border-slate-300 pb-3">
            <div>
              <p className="text-xs font-bold text-[#0044AA]">موضوع العرض</p>
              <h2 className="mt-1 text-base font-black text-[#0B1F3A]">
                {quote.title}
              </h2>
            </div>
            <div className="border-s border-slate-300 ps-3">
              <p className="text-xs font-bold text-[#0044AA]">مقدم إلى</p>
              <p className="mt-1 text-base font-black text-[#0B1F3A]">
                {quote.customer_name}
              </p>
            </div>
          </div>
          <p className="mb-4 whitespace-pre-wrap text-xs leading-6 text-slate-700">
            {quote.intro_text}
          </p>

          <div className="quote-items-table">
            {items.slice(start, end).map((item) => {
              const values = getCalculations(item);
              const quoteCurrency = quote.currency ?? currencySymbol;
              const hours = Number(item.production_hours);
              const totalKg = Number(item.total_kg);
              const rent = Number(item.machine_rent);
              return (
                <section
                  key={item.id}
                  data-print-row
                  className="quote-item break-inside-avoid mb-4"
                >
                  <h3 className="bg-[#0F2C59] px-3 py-2 text-sm font-black text-white">
                    {item.item_name}
                  </h3>
                  <div>
                    <table className="w-full border-collapse text-right text-[10px]">
                      <thead>
                        <tr className="bg-[#eaf1f8] text-[#0B2B4B]">
                          <th className="p-2">البيان</th>
                          <th className="p-2">أساس الاحتساب</th>
                          <th className="p-2">القيمة</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border-b border-slate-200 p-2">
                            كمية الإنتاج
                          </td>
                          <td className="border-b border-slate-200 p-2">
                            خلال {formatNumber(hours)} ساعة
                          </td>
                          <td className="border-b border-slate-200 p-2 font-bold">
                            {formatNumber(totalKg)} كغ
                          </td>
                        </tr>
                        <tr>
                          <td className="border-b border-slate-200 p-2">
                            إنتاج الساعة
                          </td>
                          <td className="border-b border-slate-200 p-2">
                            {formatNumber(totalKg)} ÷ {formatNumber(hours)}
                          </td>
                          <td className="border-b border-slate-200 p-2 font-bold">
                            {formatNumber(values.kgPerHour)} كغ / ساعة
                          </td>
                        </tr>
                        <tr>
                          <td className="border-b border-slate-200 p-2">
                            إيجار الماكينة
                          </td>
                          <td className="border-b border-slate-200 p-2">
                            {machineDisplayName(item.machine_name)} لمدة{' '}
                            {formatNumber(hours)} ساعة
                          </td>
                          <td className="border-b border-slate-200 p-2 font-bold">
                            <bdi dir="ltr">{formatNumber(rent)} {quoteCurrency}</bdi>
                          </td>
                        </tr>
                        <tr>
                          <td className="p-2">أجرة الساعة</td>
                          <td className="p-2">
                            {formatNumber(rent)} ÷ {formatNumber(hours)}
                          </td>
                          <td className="p-2 font-bold">
                            <bdi dir="ltr">{formatNumber(values.hourlyRate)} {quoteCurrency}</bdi>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <div className="quote-final mt-2 flex items-center justify-between bg-[#0754b8] px-3 py-2 text-white">
                    <strong className="text-xs">أجرة تصنيع الكيلوغرام</strong>
                    <strong className="quote-item-total text-base">
                      <bdi dir="ltr">{formatNumber(values.costPerKg)} {quoteCurrency}</bdi> / كغ
                    </strong>
                  </div>
                  {item.note && (
                    <p className="mt-2 border-r-2 border-slate-400 px-2 py-1 text-[10px] leading-5 text-slate-700">
                      <span className="font-bold">ملاحظة:</span> {item.note}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </PrintLayout>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {!historyOnly && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4">
            <h2 className="text-lg font-black text-slate-900">
              {editingQuoteId ? 'تعديل عرض السعر' : 'إنشاء عرض سعر جديد'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              أدخل بيانات العرض وبنود الإنتاج، وستظهر تكلفة الكيلو لكل بند
              مباشرة.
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
              <div className="sm:col-span-2">
                <FinancialCurrencyControls
                  currency={financialAmount.currency}
                  exchangeRate={financialAmount.exchangeRate}
                  onCurrencyChange={financialAmount.setCurrency}
                  onExchangeRateChange={financialAmount.setExchangeRate}
                />
              </div>
            </div>

            <datalist id="quote-machines">
              {machines.map((machine) => (
                <option key={machine.id} value={machineOption(machine)} />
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
                        البند {index + 1}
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
                            const machine =
                              machines.find(
                                (entry) => machineOption(entry) === machineName
                              ) ??
                              machines.find(
                                (entry) => entry.name === machineName
                              );
                            updateDraftItem(item.draftId, {
                              machine_name: machine?.name ?? machineName,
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
                        إجمالي الإنتاج خلال{' '}
                        {formatNumber(Number(item.production_hours) || 0)} ساعة{' '}
                        (كغ)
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
                      <FinancialAmountInput
                        label="إيجار الماكينة"
                        amount={item.machine_rent}
                        onAmountChange={(amount) =>
                          updateDraftItem(item.draftId, {
                            machine_rent: amount,
                          })
                        }
                        currency={financialAmount.currency}
                        exchangeRate={financialAmount.exchangeRate}
                        onCurrencyChange={financialAmount.setCurrency}
                        onExchangeRateChange={financialAmount.setExchangeRate}
                        showCurrencyControls={false}
                        min="0"
                        amountClassName="h-10"
                      />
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
                        إجمالي الإنتاج خلال{' '}
                        {formatNumber(Number(item.production_hours) || 0)} ساعة{' '}
                        (كغ):{' '}
                        <strong className="text-slate-900">
                          {formatNumber(Number(item.total_kg) || 0)} كغ
                        </strong>
                      </p>
                      <p className="text-slate-600">
                        أجرة الساعة:{' '}
                        <strong className="text-slate-900">
                          {formatNumber(calculations.hourlyRate)}{' '}
                          {financialAmount.currency}
                        </strong>
                      </p>
                      <p className="font-bold text-emerald-800">
                        تكلفة الكيلو: {formatNumber(calculations.costPerKg)}{' '}
                        {financialAmount.currency}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex justify-end">
              {editingQuoteId && (
                <button
                  type="button"
                  onClick={cancelQuoteEdit}
                  disabled={saving}
                  className="me-2 h-10 rounded-lg border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  إلغاء التعديل
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="h-10 rounded-lg bg-primary-600 px-5 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
              >
                {saving
                  ? 'جارٍ حفظ العرض...'
                  : editingQuoteId
                    ? 'حفظ التعديلات'
                    : 'حفظ عرض السعر'}
              </button>
            </div>
          </form>
        </section>
      )}

      {historyOnly && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="font-black text-slate-900">
              {historyOnly ? 'سجل عروض الأسعار' : 'عروض الأسعار السابقة'}
            </h2>
          </div>
          {loading ? (
            <div role="status" aria-busy="true" className="space-y-4 p-5">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="space-y-2">
                  <SkeletonShimmer className="h-4 w-1/3" />
                  <SkeletonShimmer className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : filteredQuotes.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">
              لا توجد عروض أسعار محفوظة بعد.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredQuotes.map((quote) => (
                <div
                  key={quote.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="font-bold text-slate-800">
                      {formatDocumentNumber('Q', quote.document_number)} ·{' '}
                      {quote.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {quote.customer_name} · {quote.quote_date}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedQuoteId(quote.id)}
                      className="flex h-9 items-center gap-2 rounded-lg border border-[#0044AA]/25 bg-white px-3 text-sm font-semibold text-[#0044AA] hover:bg-blue-50"
                    >
                      <LuEye aria-hidden="true" /> معاينة العرض
                    </button>
                    <button
                      type="button"
                      onClick={() => convertQuoteToInvoice(quote)}
                      disabled={isDemoGuest && !isDemoInteractive}
                      className="flex h-9 items-center gap-2 rounded-lg bg-brand px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#003388] disabled:opacity-50"
                    >
                      <LuCheck /> تحويل إلى فاتورة معتمدة
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditQuote(quote)}
                      disabled={(isDemoGuest && !isDemoInteractive) || saving}
                      aria-label={`تعديل عرض السعر ${quote.title}`}
                      title="تعديل عرض السعر"
                      className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <LuPencil aria-hidden="true" /> تعديل
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteQuote(quote)}
                      disabled={(isDemoGuest && !isDemoInteractive) || saving}
                      aria-label={`حذف عرض السعر ${quote.title}`}
                      title="حذف عرض السعر"
                      className="flex h-9 items-center gap-2 rounded-lg border border-rose-200 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <LuTrash2 aria-hidden="true" /> حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {selectedQuote &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex flex-col overflow-hidden bg-slate-950/50 p-2 sm:p-4 print:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="معاينة عرض السعر"
          >
            <div className="my-auto flex max-h-full min-h-0 w-full max-w-5xl flex-col self-center overflow-hidden rounded-xl bg-white shadow-xl">
              <div className="no-print z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white p-3 sm:p-4 print:hidden">
                <h2 className="min-w-0 w-full wrap-anywhere sm:flex-1 text-base font-semibold text-slate-800">
                  {formatDocumentNumber('Q', selectedQuote.document_number)} ·{' '}
                  {selectedQuote.title}
                </h2>
                <div className="flex shrink-0 items-center gap-2">
                  <PrintButton>طباعة عرض السعر</PrintButton>
                  <button
                    type="button"
                    onClick={() => setSelectedQuoteId(null)}
                    aria-label="إغلاق المعاينة"
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    <LuX aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
                {printQuote(selectedQuote, selectedItems)}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default PriceQuotesTab;
