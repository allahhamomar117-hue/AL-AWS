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
import { useLang } from '../../shared/hooks/useLang';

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
  const { isArabic, tr } = useLang();
  const {
    companyId,
    appSettings,
    isDemoGuest,
    isDemoInteractive,
    notifyDemoBlocked,
  } = useTenant();
  const currencySymbol =
    appSettings.currency_symbol === 'ل.س' && !isArabic
      ? 'SYP'
      : appSettings.currency_symbol || '$';
  const defaultCurrency: FinancialCurrency =
    currencySymbol === 'ل.س' ? 'ل.س' : '$';
  const financialAmount = useFinancialAmount(defaultCurrency);
  const [quotes, setQuotes] = useState<PriceQuote[]>([]);
  const [quoteItems, setQuoteItems] = useState<PriceQuoteItem[]>([]);
  const [machines, setMachines] = useState<QuoteMachine[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [title, setTitle] = useState(() =>
    tr('تكلفة حقن PPR', 'PPR injection cost')
  );
  const [introText, setIntroText] = useState(() =>
    tr(
      'نقدّم لكم تفاصيل أجرة التصنيع لكل كيلوغرام وفق العملة المعتمدة.',
      'This quotation details the manufacturing cost per kilogram in the selected currency.'
    )
  );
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
    `${normalizeEnglishNumerals(machine.name)} · ${formatNumber(machine.default_hourly_rate)} ${currencySymbol}/${tr('ساعة', 'hour')}`;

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
          item_material_qty: `${item.total_kg} ${tr('كغ', 'kg')}`,
          item_weight: `${item.total_kg} ${tr('كغ', 'kg')}`,
          item_time: `${item.production_hours} ${tr('ساعة', 'hours')}`,
          item_total_time: `${item.production_hours} ${tr('ساعة', 'hours')}`,
          item_quantity: Number(item.total_kg),
          item_price: costPerKg,
        };
      });
    if (items.length === 0) {
      setError(tr('لا يحتوي عرض السعر على بنود قابلة للتحويل.', 'This quote has no items to convert.'));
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
            quoteItem?.note
              ? `${tr('ملاحظة:', 'Note:')} ${quoteItem.note}`
              : '',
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
      setError(tr('اختر زبوناً مسجلاً من القائمة.', 'Choose a registered customer.'));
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
      setError(
        tr(
          'أكمل بيانات كل بند وتأكد من صحة ساعات الإنتاج والكميات.',
          'Complete each item and check that production hours and quantities are valid.'
        )
      );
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
      setError(
        tr(
          'أدخل سعر صرف صحيحاً لتحويل مبالغ العرض إلى الدولار.',
          'Enter a valid exchange rate to convert quote amounts to USD.'
        )
      );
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
      setTitle(tr('تكلفة حقن PPR', 'PPR injection cost'));
      setIntroText(
        tr(
          'نقدّم لكم تفاصيل أجرة التصنيع لكل كيلوغرام وفق العملة المعتمدة.',
          'This quotation details the manufacturing cost per kilogram in the selected currency.'
        )
      );
      setCustomerName('');
      setQuoteDate(TODAY);
      setDraftItems([createDraftItem()]);
      setNotice(tr('تم حفظ عرض السعر وبنوده.', 'Quote and items saved.'));
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر حفظ عرض السعر.', 'Unable to save quote.')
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
    if (
      !window.confirm(
        tr(
          `هل تريد حذف عرض السعر «${quote.title}»؟`,
          `Delete the quote "${quote.title}"?`
        )
      )
    )
      return;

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
      setNotice(tr('تم حذف عرض السعر.', 'Quote deleted.'));
    }
    setSaving(false);
  };

  const cancelQuoteEdit = () => {
    setEditingQuoteId(null);
    setTitle(tr('تكلفة حقن PPR', 'PPR injection cost'));
    setIntroText(
      tr(
        'نقدّم لكم تفاصيل أجرة التصنيع لكل كيلوغرام وفق العملة المعتمدة.',
        'This quotation details the manufacturing cost per kilogram in the selected currency.'
      )
    );
    setCustomerName('');
    setQuoteDate(TODAY);
    setDraftItems([createDraftItem()]);
  };

  const printQuote = (quote: PriceQuote, items: PriceQuoteItem[]) => (
    <PrintLayout
      salesDocument
      title={tr('عرض سعر', 'Quotation')}
      englishTitle="QUOTATION"
      documentNumber={formatDocumentNumber('Q', quote.document_number)}
      documentNumberLabel={tr('رقم العرض', 'Quote number')}
      date={quote.quote_date}
      dateLabel={tr('تاريخ العرض', 'Quote date')}
      recipientSignatureLabel={tr('توقيع العميل', 'Customer signature')}
      className="quote-print-document"
    >
      {({ start, end }) => (
        <>
          <div className="quote-parties mb-4 grid grid-cols-2 gap-3 border-b border-slate-300 pb-3">
            <div>
              <p className="text-xs font-bold text-[#0044AA]">{tr('موضوع العرض', 'Quote subject')}</p>
              <h2 className="mt-1 text-base font-black text-[#0B1F3A]">
                {quote.title}
              </h2>
            </div>
            <div className="border-s border-slate-300 ps-3">
              <p className="text-xs font-bold text-[#0044AA]">{tr('مقدم إلى', 'Prepared for')}</p>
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
              const quoteCurrency =
                quote.currency === 'ل.س' && !isArabic
                  ? 'SYP'
                  : quote.currency ?? currencySymbol;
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
                          <th className="p-2">{tr('البيان', 'Description')}</th>
                          <th className="p-2">{tr('أساس الاحتساب', 'Calculation basis')}</th>
                          <th className="p-2">{tr('القيمة', 'Value')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border-b border-slate-200 p-2">
                            {tr('كمية الإنتاج', 'Production quantity')}
                          </td>
                          <td className="border-b border-slate-200 p-2">
                            {tr('خلال', 'over')} {formatNumber(hours)} {tr('ساعة', 'hours')}
                          </td>
                          <td className="border-b border-slate-200 p-2 font-bold">
                            {formatNumber(totalKg)} {tr('كغ', 'kg')}
                          </td>
                        </tr>
                        <tr>
                          <td className="border-b border-slate-200 p-2">
                            {tr('إنتاج الساعة', 'Hourly production')}
                          </td>
                          <td className="border-b border-slate-200 p-2">
                            {formatNumber(totalKg)} ÷ {formatNumber(hours)}
                          </td>
                          <td className="border-b border-slate-200 p-2 font-bold">
                            {formatNumber(values.kgPerHour)} {tr('كغ / ساعة', 'kg / hour')}
                          </td>
                        </tr>
                        <tr>
                          <td className="border-b border-slate-200 p-2">
                            {tr('إيجار الماكينة', 'Machine rental')}
                          </td>
                          <td className="border-b border-slate-200 p-2">
                            {machineDisplayName(item.machine_name)} {tr('لمدة', 'for')}{' '}
                            {formatNumber(hours)} {tr('ساعة', 'hours')}
                          </td>
                          <td className="border-b border-slate-200 p-2 font-bold">
                            <bdi dir="ltr">{formatNumber(rent)} {quoteCurrency}</bdi>
                          </td>
                        </tr>
                        <tr>
                          <td className="p-2">{tr('أجرة الساعة', 'Hourly rate')}</td>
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
                    <strong className="text-xs">{tr('أجرة تصنيع الكيلوغرام', 'Manufacturing cost per kilogram')}</strong>
                    <strong className="quote-item-total text-base">
                      <bdi dir="ltr">{formatNumber(values.costPerKg)} {quoteCurrency}</bdi> / {tr('كغ', 'kg')}
                    </strong>
                  </div>
                  {item.note && (
                    <p className="mt-2 border-r-2 border-slate-400 px-2 py-1 text-[10px] leading-5 text-slate-700">
                      <span className="font-bold">{tr('ملاحظة:', 'Note:')}</span> {item.note}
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
              {editingQuoteId
                ? tr('تعديل عرض السعر', 'Edit quote')
                : tr('إنشاء عرض سعر جديد', 'Create a new quote')}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {tr(
                'أدخل بيانات العرض وبنود الإنتاج، وستظهر تكلفة الكيلو لكل بند مباشرة.',
                'Enter quote and production details to calculate the per-kilogram cost for each item.'
              )}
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
                {tr('العنوان الرئيسي', 'Title')}
                <input
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                />
              </label>
              <label className="text-sm font-bold text-slate-700 sm:col-span-2">
                {tr('النص التمهيدي', 'Introduction')}
                <textarea
                  value={introText}
                  onChange={(event) => setIntroText(event.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="text-sm font-bold text-slate-700">
                {tr('اسم الزبون', 'Customer')}
                <CustomerSelect
                  required
                  value={customerName}
                  customers={customers.map((customer) => customer.name)}
                  onChange={setCustomerName}
                  disabled={customers.length === 0}
                />
              </label>
              <label className="text-sm font-bold text-slate-700">
                {tr('تاريخ العرض', 'Quote date')}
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
                <h3 className="font-bold text-slate-800">
                  {tr('بنود عرض السعر', 'Quote items')}
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setDraftItems((current) => [...current, createDraftItem()])
                  }
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-primary-200 px-3 text-sm font-bold text-primary-700 hover:bg-primary-50"
                >
                  <LuPlus /> {tr('إضافة بند', 'Add item')}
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
                        {tr('البند', 'Item')} {index + 1}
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
                        aria-label={`${tr('حذف البند', 'Delete item')} ${index + 1}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                      >
                        <LuTrash2 />
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <label className="text-xs font-bold text-slate-600">
                        {tr('اسم القطعة / القالب', 'Part / mold name')}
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
                        {tr('الماكينة أو اكتب اسمها', 'Machine or enter its name')}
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
                        {tr('ساعات الإنتاج', 'Production hours')}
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
                        {tr('إجمالي الإنتاج خلال', 'Total production over')}{' '}
                        {formatNumber(Number(item.production_hours) || 0)} {tr('ساعة', 'hours')} (
                        {tr('كغ', 'kg')})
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
                        label={tr('إيجار الماكينة', 'Machine rental')}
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
                        {tr('ملاحظة البند', 'Item note')}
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
                        {tr('إجمالي الإنتاج خلال', 'Total production over')}{' '}
                        {formatNumber(Number(item.production_hours) || 0)} {tr('ساعة', 'hours')} (
                        {tr('كغ', 'kg')}):{' '}
                        <strong className="text-slate-900">
                          {formatNumber(Number(item.total_kg) || 0)} {tr('كغ', 'kg')}
                        </strong>
                      </p>
                      <p className="text-slate-600">
                        {tr('أجرة الساعة:', 'Hourly rate:')}{' '}
                        <strong className="text-slate-900">
                          {formatNumber(calculations.hourlyRate)}{' '}
                          {financialAmount.currency === 'ل.س' && !isArabic
                            ? 'SYP'
                            : financialAmount.currency}
                        </strong>
                      </p>
                      <p className="font-bold text-emerald-800">
                        {tr('تكلفة الكيلو:', 'Cost per kilogram:')}{' '}
                        {formatNumber(calculations.costPerKg)}{' '}
                        {financialAmount.currency === 'ل.س' && !isArabic
                          ? 'SYP'
                          : financialAmount.currency}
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
                  {tr('إلغاء التعديل', 'Cancel edit')}
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="h-10 rounded-lg bg-primary-600 px-5 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
              >
                {saving
                  ? tr('جارٍ حفظ العرض...', 'Saving quote...')
                  : editingQuoteId
                    ? tr('حفظ التعديلات', 'Save changes')
                    : tr('حفظ عرض السعر', 'Save quote')}
              </button>
            </div>
          </form>
        </section>
      )}

      {historyOnly && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="font-black text-slate-900">
              {historyOnly
                ? tr('سجل عروض الأسعار', 'Quote history')
                : tr('عروض الأسعار السابقة', 'Previous quotes')}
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
              {tr('لا توجد عروض أسعار محفوظة بعد.', 'No saved quotes yet.')}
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
                      <LuEye aria-hidden="true" /> {tr('معاينة العرض', 'Preview quote')}
                    </button>
                    <button
                      type="button"
                      onClick={() => convertQuoteToInvoice(quote)}
                      disabled={isDemoGuest && !isDemoInteractive}
                      className="flex h-9 items-center gap-2 rounded-lg bg-brand px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#003388] disabled:opacity-50"
                    >
                      <LuCheck /> {tr('تحويل إلى فاتورة معتمدة', 'Convert to invoice')}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditQuote(quote)}
                      disabled={(isDemoGuest && !isDemoInteractive) || saving}
                      aria-label={`${tr('تعديل عرض السعر', 'Edit quote')} ${quote.title}`}
                      title={tr('تعديل عرض السعر', 'Edit quote')}
                      className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <LuPencil aria-hidden="true" /> {tr('تعديل', 'Edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteQuote(quote)}
                      disabled={(isDemoGuest && !isDemoInteractive) || saving}
                      aria-label={`${tr('حذف عرض السعر', 'Delete quote')} ${quote.title}`}
                      title={tr('حذف عرض السعر', 'Delete quote')}
                      className="flex h-9 items-center gap-2 rounded-lg border border-rose-200 px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      <LuTrash2 aria-hidden="true" /> {tr('حذف', 'Delete')}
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
            aria-label={tr('معاينة عرض السعر', 'Quote preview')}
          >
            <div className="my-auto flex max-h-full min-h-0 w-full max-w-5xl flex-col self-center overflow-hidden rounded-xl bg-white shadow-xl">
              <div className="no-print z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white p-3 sm:p-4 print:hidden">
                <h2 className="min-w-0 w-full wrap-anywhere sm:flex-1 text-base font-semibold text-slate-800">
                  {formatDocumentNumber('Q', selectedQuote.document_number)} ·{' '}
                  {selectedQuote.title}
                </h2>
                <div className="flex shrink-0 items-center gap-2">
                  <PrintButton>{tr('طباعة عرض السعر', 'Print quote')}</PrintButton>
                  <button
                    type="button"
                    onClick={() => setSelectedQuoteId(null)}
                    aria-label={tr('إغلاق المعاينة', 'Close preview')}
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
