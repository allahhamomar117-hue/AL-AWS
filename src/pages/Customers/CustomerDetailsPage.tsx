import { displayLocale, normalizeEnglishNumerals, formatNumber } from '../../utils/format';
import React, { useState, useEffect, useCallback } from 'react';
import PageSkeleton, { LoadError } from '../../shared/components/PageSkeleton';
import { useNavigate, useParams } from 'react-router-dom';
import {
  LuArrowRight,
  LuCirclePlus,
  LuFilePenLine,
  LuShoppingBag,
  LuCalendar,
  LuPhone,
  LuMapPin,
  LuArrowUpRight,
  LuArrowDownLeft,
  LuClipboardList,
  LuCheck,
  LuClock,
  LuPencil,
  LuTrash2,
} from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient'; // تأكد من مسار الاستدعاء بحسب مشروعك
import { useLang } from '../../shared/hooks/useLang';
import EditCustomerPopup from './EditCustomerPopup';
import EditTransactionPopup from './EditTransactionPopup';
import DeleteTransactionPopup from './DeleteTransactionPopup';
import type { CustomerEditData } from './EditCustomerPopup';
import { useTenant } from '../../shared/contexts/tenantState';
import PrintLayout from '../../components/print/PrintLayout';
import PrintButton from '../../components/ui/PrintButton';
import FinancialAmountInput from '../../shared/components/FinancialAmountInput';
import {
  useFinancialAmount,
  type FinancialCurrency,
} from '../../shared/components/financialAmountUtils';
import { formatDocumentNumber } from '../Invoices/invoiceNumber';

// --- Types ---
interface Transaction {
  id: string;
  type: 'payment' | 'purchase';
  title: string;
  date: string;
  amount: number;
  status: 'completed' | 'pending';
  linked_invoice_id?: string | null;
  paid_amount?: number;
}

interface CustomerRecord {
  id: string;
  name: string;
  initials?: string;
  location?: string;
  phone?: string;
  notes?: string;
}

interface CustomerTransactionRecord {
  id: string;
  type: string;
  title: string;
  date: string;
  amount: number;
  status: string;
  linked_invoice_id?: string | null;
  paid_amount?: number | null;
}

interface CustomerMaterialMovement {
  id: string;
  material_name: string;
  movement_type: 'received' | 'consumed' | 'returned';
  quantity_kg: number;
}

interface CustomerMoldRecord {
  id: string;
  title: string;
  status: string;
  code: string | null;
}

interface CustomerDeliveryRecord {
  id: string;
  document_number: number;
  product_name: string;
  production_run_id: string | null;
  batch_number: number;
  quantity_kg: number;
  quantity_pieces: number;
  driver_name: string;
  vehicle_number: string;
  delivery_date: string;
  signature_data_url: string | null;
  signature_name: string | null;
  signature_signed_at: string | null;
}

interface CustomerProductionRun {
  id: string;
  product_name: string;
}

interface CustomerQuoteRecord {
  id: string;
  document_number: number;
  title: string;
  quote_date: string;
}

interface CustomerInvoiceRecord {
  id: string;
  invoice_number: number | null;
  invoice_type: 'customer' | 'products';
  date: string;
  amount: number;
}

interface CustomerReturnRecord {
  id: string;
  invoice_id: string;
  quantity: number;
  amount: number;
  note: string | null;
  created_at: string;
}

type CustomerAssetTab = 'materials' | 'molds' | 'documents' | 'ledger';

const normalizeInvoiceReference = (value: string): string =>
  normalizeEnglishNumerals(value).trim()
    .toLocaleLowerCase();

const CustomerDetailsPage: React.FC = () => {
  const { companyId, appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const defaultCurrency: FinancialCurrency =
    currencySymbol === 'ل.س' ? 'ل.س' : '$';
  const financialAmount = useFinancialAmount(defaultCurrency);
  const { id: customerId } = useParams();
  const navigate = useNavigate();
  const { t, isArabic, routePrefix, tr } = useLang();
  const displayCurrencySymbol =
    currencySymbol === 'ل.س' && !isArabic ? 'SYP' : currencySymbol;

  const [customerInfo, setCustomerInfo] = useState<CustomerEditData>({
    name: '...',
    initials: '..',
    location: '',
    phone: '',
    notes: '',
  });

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [materialMovements, setMaterialMovements] = useState<
    CustomerMaterialMovement[]
  >([]);
  const [customerMolds, setCustomerMolds] = useState<CustomerMoldRecord[]>([]);
  const [customerDeliveries, setCustomerDeliveries] = useState<
    CustomerDeliveryRecord[]
  >([]);
  const [customerRuns, setCustomerRuns] = useState<CustomerProductionRun[]>([]);
  const [customerQuotes, setCustomerQuotes] = useState<CustomerQuoteRecord[]>(
    []
  );
  const [customerInvoices, setCustomerInvoices] = useState<
    CustomerInvoiceRecord[]
  >([]);
  const [customerReturns, setCustomerReturns] = useState<
    CustomerReturnRecord[]
  >([]);
  const [assetsLoading, setAssetsLoading] = useState(true);
  const [assetTab, setAssetTab] = useState<CustomerAssetTab>('materials');
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [mutationError, setMutationError] = useState('');

  const [isPaymentFormOpen, setIsPaymentFormOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'general' | 'invoice'>(
    'general'
  );
  const [invoiceReference, setInvoiceReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [isEditPopupOpen, setIsEditPopupOpen] = useState(false);
  const [selectedTransactionToEdit, setSelectedTransactionToEdit] =
    useState<Transaction | null>(null);
  const [selectedTransactionToDelete, setSelectedTransactionToDelete] =
    useState<Transaction | null>(null);

  // جلب بيانات العميل والعمليات الخاصة به
  const fetchCustomerDetails = useCallback(
    async (signal?: AbortSignal) => {
      if (!customerId) return;
      setLoading(true);
      setAssetsLoading(true);
      try {
        // 1. جلب معلومات العميل
        const { data: customerData, error: customerError } = await supabase
          .from('customers')
          .select('*')
          .eq('id', customerId)
          .eq('company_id', companyId)
          .single();
        if (signal?.aborted) return;
        if (customerError || !customerData) throw customerError;

        const customerRecord = customerData as CustomerRecord;
        setCustomerInfo({
          name: customerRecord.name,
          initials:
            customerRecord.initials ||
            (customerRecord.name ?? '').substring(0, 2).toUpperCase(),
          location: customerRecord.location || '',
          phone: customerRecord.phone || '',
          notes: customerRecord.notes || '',
        });
        const resolvedCustomerName = customerRecord.name;

        // 2. جلب سجل العمليات
        const { data: txData, error: txError } = await supabase
          .from('customer_transactions')
          .select('*')
          .eq('company_id', companyId)
          .eq('customer_id', customerId)
          .order('date', { ascending: false });

        if (signal?.aborted) return;
        if (txError) throw txError;
        if (txData) {
          const mappedTx: Transaction[] = txData.map(
            (t: CustomerTransactionRecord) => ({
              id: t.id,
              type: t.type as 'payment' | 'purchase',
              title: t.title,
              date: t.date,
              amount: Number(t.amount),
              status: t.status as 'completed' | 'pending',
              linked_invoice_id: t.linked_invoice_id,
              paid_amount: Number(t.paid_amount || 0),
            })
          );
          setTransactions(mappedTx);
        }

        const [
          materialsResult,
          moldsResult,
          deliveriesResult,
          runsResult,
          quotesResult,
          invoicesResult,
        ] = await Promise.all([
          supabase
            .from('customer_material_deposits')
            .select('id, material_name, movement_type, quantity_kg')
            .eq('company_id', companyId)
            .eq('customer_name', resolvedCustomerName),
          supabase
            .from('molds')
            .select('id, title, status, code')
            .eq('company_id', companyId)
            .eq('customer_name', resolvedCustomerName)
            .order('title'),
          supabase
            .from('delivery_notes')
            .select(
              'id, document_number, product_name, production_run_id, batch_number, quantity_kg, quantity_pieces, driver_name, vehicle_number, delivery_date, signature_data_url, signature_name, signature_signed_at'
            )
            .eq('company_id', companyId)
            .eq('customer_name', resolvedCustomerName)
            .order('delivery_date', { ascending: false }),
          supabase
            .from('production_runs')
            .select('id, product_name')
            .eq('company_id', companyId)
            .eq('customer_name', resolvedCustomerName),
          supabase
            .from('price_quotes')
            .select('id, document_number, title, quote_date')
            .eq('company_id', companyId)
            .eq('customer_name', resolvedCustomerName)
            .order('quote_date', { ascending: false }),
          supabase
            .from('invoices')
            .select('id, invoice_number, invoice_type, date, amount')
            .eq('company_id', companyId)
            .eq('client_name', resolvedCustomerName)
            .order('date', { ascending: false }),
        ]);
        if (signal?.aborted) return;
        const failure = [
          materialsResult,
          moldsResult,
          deliveriesResult,
          runsResult,
          quotesResult,
          invoicesResult,
        ].find((result) => result.error);
        if (failure) throw failure.error;
        const invoices = (invoicesResult.data ??
          []) as unknown as CustomerInvoiceRecord[];
        setMaterialMovements(
          (materialsResult.data ?? []) as unknown as CustomerMaterialMovement[]
        );
        setCustomerMolds((moldsResult.data ?? []) as CustomerMoldRecord[]);
        setCustomerDeliveries(
          (deliveriesResult.data ?? []) as unknown as CustomerDeliveryRecord[]
        );
        setCustomerRuns(
          (runsResult.data ?? []) as unknown as CustomerProductionRun[]
        );
        setCustomerQuotes((quotesResult.data ?? []) as CustomerQuoteRecord[]);
        setCustomerInvoices(invoices);
        const invoiceIds = invoices.map((invoice) => invoice.id);
        if (invoiceIds.length > 0) {
          const { data: returnData, error: returnError } = await supabase
            .from('invoice_item_returns')
            .select('id, invoice_id, quantity, amount, note, created_at')
            .eq('company_id', companyId)
            .in('invoice_id', invoiceIds)
            .order('created_at', { ascending: false });
          if (signal?.aborted) return;
          if (returnError) throw returnError;
          setCustomerReturns(
            (returnData ?? []) as unknown as CustomerReturnRecord[]
          );
        } else {
          setCustomerReturns([]);
        }
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(true);
        console.error('Error fetching customer details:', err);
      }
      setLoading(false);
      setAssetsLoading(false);
    },
    [companyId, customerId]
  );

  useEffect(() => {
    const request = new AbortController();
    void fetchCustomerDetails(request.signal);
    return () => request.abort();
  }, [fetchCustomerDetails]);

  const findLinkedInvoiceTransaction = (
    linkedInvoiceId: string
  ): Transaction | undefined =>
    transactions.find(
      (transaction) =>
        transaction.id === linkedInvoiceId ||
        transaction.linked_invoice_id === linkedInvoiceId
    );

  // دالة التعامل مع إضافة عملية جديدة
  const handleAddTransaction = async (newTx: {
    type: 'payment';
    title: string;
    amount: number;
    date: string;
    linked_invoice_id?: string | null;
  }): Promise<boolean> => {
    if (!customerId) return false;
    setMutationError('');
    const finalAmount = -Math.abs(newTx.amount);

    try {
      const { error: insertError } = await supabase
        .from('customer_transactions')
        .insert([
          {
            company_id: companyId,
            customer_id: customerId,
            type: newTx.type,
            title: newTx.title,
            amount: finalAmount,
            usd_amount: finalAmount,
            date: newTx.date,
            status: 'completed',
            linked_invoice_id: newTx.linked_invoice_id,
            paid_amount: 0,
          },
        ]);

      if (insertError) throw new Error(insertError.message);
      if (newTx.type === 'payment' && newTx.linked_invoice_id) {
        const invoiceToUpdate = findLinkedInvoiceTransaction(
          newTx.linked_invoice_id
        );
        if (invoiceToUpdate) {
          const newPaidAmount =
            (invoiceToUpdate.paid_amount || 0) + Math.abs(finalAmount);
          const { error: invoiceUpdateError } = await supabase
            .from('customer_transactions')
            .update({ paid_amount: newPaidAmount })
            .eq('id', newTx.linked_invoice_id);
          if (invoiceUpdateError) throw new Error(invoiceUpdateError.message);
        }
      }

      const newCalculatedBalance = totalBalance + finalAmount;
      const { error: balanceError } = await supabase
        .from('customers')
        .update({ balance: newCalculatedBalance, last_payment: newTx.date })
        .eq('id', customerId);
      if (balanceError) throw new Error(balanceError.message);

      await fetchCustomerDetails();
      return true;
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : tr('تعذر حفظ الحركة.', 'Unable to save transaction.')
      );
      await fetchCustomerDetails();
      return false;
    }
  };

  // دالة تعديل معلومات العميل
  const handleSaveCustomerInfo = async (
    updatedData: CustomerEditData
  ): Promise<boolean> => {
    if (!customerId) return false;
    setMutationError('');
    try {
      const { error } = await supabase
        .from('customers')
        .update({
          name: updatedData.name,
          initials: updatedData.initials,
          location: updatedData.location,
          phone: updatedData.phone,
          notes: updatedData.notes,
        })
        .eq('id', customerId);

      if (error) throw new Error(error.message);
      setCustomerInfo(updatedData);
      setIsEditPopupOpen(false);
      return true;
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : tr('تعذر تعديل العميل.', 'Unable to update customer.')
      );
      return false;
    }
  };

  const handleDeleteCustomer = async () => {
    if (
      !customerId ||
      !window.confirm(
        tr(
          `هل تريد حذف العميل «${customerInfo.name}» نهائياً؟`,
          `Permanently delete customer "${customerInfo.name}"?`
        )
      )
    )
      return;
    setMutationError('');
    try {
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', customerId)
        .eq('company_id', companyId);
      if (error) throw new Error(error.message);
      const customersPath = routePrefix + '/customers';
      navigate(customersPath, { replace: true });
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : tr('تعذر حذف العميل.', 'Unable to delete customer.')
      );
    }
  };

  // دالة حذف عملية
  const handleDeleteTransaction = async (): Promise<boolean> => {
    if (!selectedTransactionToDelete || !customerId) return false;
    setMutationError('');
    const tx = selectedTransactionToDelete;

    try {
      const { error: deleteError } = await supabase
        .from('customer_transactions')
        .delete()
        .eq('id', tx.id);
      if (deleteError) throw new Error(deleteError.message);

      if (tx.type === 'payment' && tx.linked_invoice_id) {
        const linkedInv = findLinkedInvoiceTransaction(tx.linked_invoice_id);
        if (linkedInv) {
          const newPaidAmount = Math.max(
            0,
            (linkedInv.paid_amount || 0) - Math.abs(tx.amount)
          );
          const { error: invoiceUpdateError } = await supabase
            .from('customer_transactions')
            .update({ paid_amount: newPaidAmount })
            .eq('id', linkedInv.id);
          if (invoiceUpdateError) throw new Error(invoiceUpdateError.message);
        }
      }

      const newBalance = totalBalance - tx.amount;
      const { error: balanceError } = await supabase
        .from('customers')
        .update({ balance: newBalance })
        .eq('id', customerId);
      if (balanceError) throw new Error(balanceError.message);

      await fetchCustomerDetails();
      setSelectedTransactionToDelete(null);
      return true;
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : tr('تعذر حذف الحركة.', 'Unable to delete transaction.')
      );
      await fetchCustomerDetails();
      return false;
    }
  };

  // دالة حفظ التعديل على عملية موجودة
  const handleEditTransactionSave = async (updatedValues: {
    title: string;
    amount: number;
    date: string;
  }): Promise<boolean> => {
    if (!selectedTransactionToEdit || !customerId) return false;
    setMutationError('');
    const oldTx = selectedTransactionToEdit;

    const newFinalAmount =
      oldTx.type === 'payment'
        ? -Math.abs(updatedValues.amount)
        : Math.abs(updatedValues.amount);
    const amountDifference = newFinalAmount - oldTx.amount;

    try {
      const { error: transactionError } = await supabase
        .from('customer_transactions')
        .update({
          title: updatedValues.title,
          amount: newFinalAmount,
          usd_amount: newFinalAmount,
          date: updatedValues.date,
        })
        .eq('id', oldTx.id);
      if (transactionError) throw new Error(transactionError.message);

      if (
        oldTx.type === 'payment' &&
        oldTx.linked_invoice_id &&
        amountDifference !== 0
      ) {
        const linkedInv = findLinkedInvoiceTransaction(oldTx.linked_invoice_id);
        if (linkedInv) {
          const newPaidAmount = Math.max(
            0,
            (linkedInv.paid_amount || 0) -
              Math.abs(oldTx.amount) +
              Math.abs(newFinalAmount)
          );
          const { error: invoiceUpdateError } = await supabase
            .from('customer_transactions')
            .update({ paid_amount: newPaidAmount })
            .eq('id', linkedInv.id);
          if (invoiceUpdateError) throw new Error(invoiceUpdateError.message);
        }
      }

      const newBalance = totalBalance + amountDifference;
      const { error: balanceError } = await supabase
        .from('customers')
        .update({ balance: newBalance })
        .eq('id', customerId);
      if (balanceError) throw new Error(balanceError.message);

      await fetchCustomerDetails();
      setSelectedTransactionToEdit(null);
      return true;
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : tr('تعذر تعديل الحركة.', 'Unable to update transaction.')
      );
      await fetchCustomerDetails();
      return false;
    }
  };

  // الحسابات المالية الديناميكية
  const totalBalance = transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const lastTransactionDate =
    transactions.length > 0 ? transactions[0].date : null;

  // استخراج الفواتير المفتوحة لتمريرها لنافذة الدفع
  const openInvoices = transactions
    .filter((tx) => tx.type === 'purchase' && (tx.paid_amount || 0) < tx.amount)
    .map((tx) => ({
      id: tx.linked_invoice_id ?? tx.id,
      title: tx.title,
      amount: tx.amount,
      paid_amount: tx.paid_amount || 0,
    }));
  const closePaymentForm = () => {
    setIsPaymentFormOpen(false);
    setPaymentMode('general');
    setInvoiceReference('');
    setPaymentDate(new Date().toISOString().slice(0, 10));
    financialAmount.setAmount('');
    setMutationError('');
  };
  const handlePaymentSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    const usdAmount = financialAmount.usdAmount;
    if (usdAmount === null) {
      setMutationError(
        tr('أدخل مبلغاً صالحاً وسعر صرف صحيحاً.', 'Enter a valid amount and exchange rate.')
      );
      return;
    }

    const normalizedReference = normalizeInvoiceReference(invoiceReference);
    const linkedInvoice =
      paymentMode === 'invoice'
        ? openInvoices.find((invoice) => {
            const normalizedTitle = normalizeInvoiceReference(invoice.title);
            const titleNumbers = normalizedTitle.match(/\d+/g) ?? [];
            const invoiceNumber = titleNumbers[titleNumbers.length - 1];
            return (
              invoice.id === invoiceReference.trim() ||
              normalizedTitle === normalizedReference ||
              (normalizedReference.length > 0 &&
                invoiceNumber === normalizedReference)
            );
          })
        : undefined;
    if (paymentMode === 'invoice' && !linkedInvoice) {
      setMutationError(
        tr(
          'اختر فاتورة مفتوحة أو أدخل رقمها كما يظهر في السجل.',
          'Choose an open invoice or enter its number as shown in the ledger.'
        )
      );
      return;
    }

    setIsSavingPayment(true);
    try {
      const saved = await handleAddTransaction({
        type: 'payment',
        title:
          paymentMode === 'invoice'
            ? tr(
                `دفعة مالية على الفاتورة ${invoiceReference.trim()}`,
                `Payment for invoice ${invoiceReference.trim()}`
              )
            : tr('دفعة مالية عامة من العميل', 'General customer payment'),
        amount: usdAmount,
        date: paymentDate,
        linked_invoice_id: linkedInvoice?.id ?? null,
      });
      if (saved) closePaymentForm();
    } finally {
      setIsSavingPayment(false);
    }
  };
  const statementRows = [...transactions]
    .sort((left, right) => left.date.localeCompare(right.date))
    .reduce<Array<Transaction & { runningBalance: number }>>(
      (rows, transaction) => {
        const openingBalance =
          rows.length > 0 ? rows[rows.length - 1].runningBalance : 0;
        rows.push({
          ...transaction,
          runningBalance: openingBalance + transaction.amount,
        });
        return rows;
      },
      []
    );
  const materialBalances = materialMovements.reduce<
    Array<{
      name: string;
      received: number;
      consumed: number;
      returned: number;
    }>
  >((balances, movement) => {
    const balance = balances.find(
      (item) => item.name === movement.material_name
    );
    const current = balance ?? {
      name: movement.material_name,
      received: 0,
      consumed: 0,
      returned: 0,
    };
    current[movement.movement_type] += Number(movement.quantity_kg) || 0;
    if (!balance) balances.push(current);
    return balances;
  }, []);
  const openDeliveryInvoice = (delivery: CustomerDeliveryRecord) => {
    const run = delivery.production_run_id
      ? customerRuns.find((entry) => entry.id === delivery.production_run_id)
      : undefined;
    const reference = tr(
      `سند تسليم بضائع ${formatDocumentNumber('D', delivery.document_number)}`,
      `Delivery note ${formatDocumentNumber('D', delivery.document_number)}`
    );
    const signer = delivery.signature_name || delivery.driver_name;
    const signedDetails = delivery.signature_signed_at
      ? tr(
          `توقيع ${signer} · ${new Date(delivery.signature_signed_at).toLocaleString(displayLocale(isArabic))}`,
          `Signed by ${signer} · ${new Date(delivery.signature_signed_at).toLocaleString(displayLocale(isArabic))}`
        )
      : tr(`السائق: ${delivery.driver_name}`, `Driver: ${delivery.driver_name}`);
    navigate(`${routePrefix}/invoices`, {
      state: {
        openInvoiceModal: true,
        invoicePrefill: {
          customerName: customerInfo.name,
          vehicleNumber: delivery.vehicle_number,
          deliveryNoteId: delivery.id,
          deliveryNoteReference: reference,
          deliverySignatureDataUrl: delivery.signature_data_url ?? undefined,
          deliverySignerName: delivery.signature_name || delivery.driver_name,
          deliverySignedAt: delivery.signature_signed_at ?? undefined,
          notes: `${reference} · ${delivery.delivery_date}\n${signedDetails}`,
          items: [
            {
              product_id: null,
              item_title:
                delivery.product_name || run?.product_name || tr('صنف', 'Item'),
              item_subtitle: `${delivery.quantity_pieces} ${tr('قطعة', 'pieces')} · ${delivery.quantity_kg} ${tr('كغ', 'kg')}`,
              item_reference: reference,
              item_material_type: '',
              item_material_qty: `${delivery.quantity_kg} ${tr('كغ', 'kg')}`,
              item_weight: `${delivery.quantity_kg} ${tr('كغ', 'kg')}`,
              item_time: '',
              item_total_time: '',
              item_quantity: delivery.quantity_kg,
              item_price: 0,
            },
          ],
        },
      },
    });
  };
  const openInvoiceTab = (tab: 'quotes' | 'deliveries') => {
    navigate(`${routePrefix}/invoices`, {
      state: { activeInvoiceTab: tab },
    });
  };

  if (loadError) return <LoadError />;
  if (loading) {
    return <PageSkeleton variant="detail" />;
  }

  return (
    <>
      <div className="no-print min-h-screen bg-transparent p-4 font-cairo text-start sm:p-6 dark:bg-transparent">
        {/* العلوية / الهيدر ومعلومات العميل الأساسية */}
        <div className="flex flex-col gap-4 mb-8 bg-surface dark:bg-primaryDark p-4 sm:p-6 rounded-2xl shadow-sm">
          <div className="flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-4 border-b border-secondaryLighter dark:border-primary pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => navigate(routePrefix + '/customers')}
                className="flex h-10 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <LuArrowRight
                  size={18}
                  className={isArabic ? '' : 'rotate-180'}
                />{' '}
                {t('customers.details.back')}
              </button>
              <PrintButton>{tr('طباعة', 'Print')}</PrintButton>
            </div>

            <div className="flex items-center gap-4 min-w-0">
              <div className="text-start min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-success/10 text-success text-[10px] font-bold px-2 py-0.5 rounded-full">
                    VIP
                  </span>
                  <h1 className="truncate text-lg font-semibold text-primary dark:text-surface sm:text-xl">
                    {customerInfo.name}
                  </h1>
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs text-secondary dark:text-secondaryLight flex-wrap">
                  <span className="flex items-center gap-1">
                    <LuMapPin size={14} /> {customerInfo.location}
                  </span>
                  <span className="flex items-center gap-1" dir="ltr">
                    {customerInfo.phone} <LuPhone size={14} />
                  </span>
                </div>
              </div>
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-linear-to-br from-primaryDark to-primary/80 flex items-center justify-center text-surface shadow-md font-bold text-xl border border-secondaryLighter/20 shrink-0">
                {customerInfo.initials}
              </div>
            </div>
          </div>

          {/* صندوق عرض الملاحظات */}
          {customerInfo.notes && (
            <div className="bg-secondaryLighter/20 dark:bg-primary/40 p-3 rounded-xl border border-secondaryLighter/30 flex items-start gap-2.5">
              <div className="text-primaryLight dark:text-secondaryLight mt-0.5">
                <LuClipboardList size={16} />
              </div>
              <div className="text-xs text-secondary dark:text-secondaryLight leading-relaxed">
                <span className="font-bold text-primary dark:text-surface me-1">
                  {t('customers.details.notes_label')}
                </span>
                {customerInfo.notes}
              </div>
            </div>
          )}
        </div>

        {/* كروت الإحصائيات */}
        <div className="mb-6 grid grid-cols-3 gap-2">
          <div className="flex min-h-24 flex-col justify-between rounded-xl border border-secondaryLighter/30 bg-surface p-3 shadow-sm dark:bg-primaryDark">
            <span className="text-[11px] leading-tight text-secondary font-medium">
              {t('customers.details.current_balance')}
            </span>
            <h2
              dir="ltr"
              className={`wrap-break-word text-base font-semibold tabular-nums text-start sm:text-xl ${Math.abs(totalBalance) < 0.01 ? 'text-secondary dark:text-secondaryLight' : totalBalance < 0 ? 'text-secondary dark:text-secondaryLight' : 'text-success'}`}
            >
              {formatNumber(Math.abs(totalBalance) < 0.01 ? 0 : totalBalance)}{' '}
              {displayCurrencySymbol}
            </h2>
          </div>

          <div className="flex min-h-24 flex-col justify-between rounded-xl border border-secondaryLighter/30 bg-surface p-3 shadow-sm dark:bg-primaryDark">
            <span className="flex items-center gap-1 text-[11px] leading-tight text-secondary font-medium">
              {t('customers.details.total_ops')} <LuShoppingBag size={14} />
            </span>
            <h2 className="text-base font-semibold tabular-nums text-primary dark:text-surface sm:text-xl">
              {transactions.length}{' '}
              <span className="text-sm font-normal text-secondary">
                {t('customers.details.op_unit')}
              </span>
            </h2>
          </div>

          <div className="flex min-h-24 flex-col justify-between rounded-xl border border-secondaryLighter/30 bg-surface p-3 shadow-sm dark:bg-primaryDark">
            <span className="flex items-center gap-1 text-[11px] leading-tight text-secondary font-medium">
              {t('customers.details.last_activity')} <LuCalendar size={14} />
            </span>
            <h2 className="wrap-break-word text-xs font-semibold text-primary dark:text-surface sm:text-sm">
              {lastTransactionDate
                ? new Date(lastTransactionDate).toLocaleDateString(
                    displayLocale(isArabic)
                  )
                : t('common.none')}
            </h2>
          </div>
        </div>

        {/* أزرار الإجراءات */}
        {mutationError && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
          >
            {mutationError}
          </p>
        )}
        <div className="mt-6 mb-8 grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setMutationError('');
              setIsPaymentFormOpen((isOpen) => !isOpen);
            }}
            className="col-span-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#003388]"
          >
            <LuCirclePlus size={20} /> {tr('تسجيل دفعة مالية', 'Record payment')}
          </button>

          <button
            onClick={() => setIsEditPopupOpen(true)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:px-3 sm:text-sm"
          >
            <LuFilePenLine size={18} /> {t('customers.details.edit_customer')}
          </button>
          <button
            onClick={() => void handleDeleteCustomer()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 sm:px-3 sm:text-sm"
          >
            <LuTrash2 size={18} /> {tr('حذف العميل', 'Delete customer')}
          </button>
        </div>

        {isPaymentFormOpen && (
          <form
            onSubmit={(event) => void handlePaymentSubmit(event)}
            className="mb-6 space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                {tr('تسجيل دفعة مالية', 'Record payment')}
              </h3>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  aria-pressed={paymentMode === 'general'}
                  onClick={() => {
                    setPaymentMode('general');
                    setInvoiceReference('');
                    setMutationError('');
                  }}
                  className={`min-h-9 rounded-md px-3 text-xs font-semibold sm:text-sm ${paymentMode === 'general' ? 'bg-brand text-white' : 'text-slate-700'}`}
                >
                  {tr('دفعة عامة من الحساب', 'General account payment')}
                </button>
                <button
                  type="button"
                  aria-pressed={paymentMode === 'invoice'}
                  onClick={() => {
                    setPaymentMode('invoice');
                    setMutationError('');
                  }}
                  className={`min-h-9 rounded-md px-3 text-xs font-semibold sm:text-sm ${paymentMode === 'invoice' ? 'bg-brand text-white' : 'text-slate-700'}`}
                >
                  {tr('تسكير حساب فاتورة', 'Pay invoice balance')}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {paymentMode === 'invoice' && (
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">
                  {tr('الفاتورة المرتبطة', 'Linked invoice')}
                  <input
                    required
                    list="customer-open-invoices"
                    value={invoiceReference}
                    onChange={(event) =>
                      setInvoiceReference(event.target.value)
                    }
                    placeholder={tr(
                      'اختر فاتورة مفتوحة أو اكتب رقمها',
                      'Choose an open invoice or enter its number'
                    )}
                    className="mt-1 h-11 w-full min-w-0 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900 focus:border-[#0044AA] focus:outline-none"
                  />
                  <datalist id="customer-open-invoices">
                    {openInvoices.map((invoice) => (
                      <option key={invoice.id} value={invoice.title} />
                    ))}
                  </datalist>
                </label>
              )}
              <FinancialAmountInput
                label={tr('المبلغ', 'Amount')}
                amount={financialAmount.amount}
                onAmountChange={financialAmount.setAmount}
                currency={financialAmount.currency}
                exchangeRate={financialAmount.exchangeRate}
                onCurrencyChange={financialAmount.setCurrency}
                onExchangeRateChange={financialAmount.setExchangeRate}
              />
              <label className="text-sm font-semibold text-slate-700">
                {tr('تاريخ الدفعة', 'Payment date')}
                <input
                  required
                  type="date"
                  value={paymentDate}
                  onChange={(event) => setPaymentDate(event.target.value)}
                  className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 focus:border-[#0044AA] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={isSavingPayment}
                onClick={closePaymentForm}
                className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700"
              >
                {tr('إلغاء', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={isSavingPayment}
                className="flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-[#003388] disabled:opacity-50"
              >
                <LuCheck size={17} />
                {isSavingPayment
                  ? tr('جارٍ الحفظ...', 'Saving...')
                  : tr('حفظ الدفعة', 'Save payment')}
              </button>
            </div>
          </form>
        )}

        <nav
          aria-label={tr('ممتلكات العميل ومستنداته', 'Customer assets and documents')}
          className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:grid-cols-4"
        >
          {(
            [
              ['materials', tr('مواد وأمانات', 'Materials & custody')],
              ['molds', tr('القوالب', 'Molds')],
              ['documents', tr('المستندات', 'Documents')],
              ['ledger', tr('الرصيد والحركات', 'Balance & transactions')],
            ] as const
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              aria-pressed={assetTab === tab}
              onClick={() => setAssetTab(tab)}
              className={`min-h-10 rounded-lg px-2 text-xs font-semibold transition sm:text-sm ${
                assetTab === tab
                  ? 'bg-brand text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {assetTab === 'materials' && (
          <section className="space-y-2">
            {assetsLoading ? (
              <PageSkeleton variant="table" />
            ) : materialBalances.length === 0 ? (
              <p className="rounded-xl bg-surface p-4 text-sm text-secondary dark:bg-primaryDark">
                {tr('لا توجد مواد أو أمانات مسجلة لهذا العميل.', 'No materials or custody records for this customer.')}
              </p>
            ) : (
              materialBalances.map((balance) => {
                const remaining =
                  balance.received - balance.consumed - balance.returned;
                return (
                  <article
                    key={balance.name}
                    className="rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-slate-900">
                        {balance.name}
                      </h3>
                      <span className="text-sm font-bold tabular-nums text-[#0044AA]">
                        {tr('المتبقي', 'Remaining')} {formatNumber(remaining)} {tr('كغ', 'kg')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {tr('وارد', 'Received')} {formatNumber(balance.received)} {tr('كغ', 'kg')} · {tr('مستهلك', 'Consumed')}{' '}
                      {formatNumber(balance.consumed)} {tr('كغ', 'kg')} · {tr('معاد', 'Returned')}{' '}
                      {formatNumber(balance.returned)} {tr('كغ', 'kg')}
                    </p>
                  </article>
                );
              })
            )}
          </section>
        )}

        {assetTab === 'molds' && (
          <section className="space-y-2">
            {assetsLoading ? (
              <PageSkeleton variant="cards" />
            ) : customerMolds.length === 0 ? (
              <p className="rounded-xl bg-surface p-4 text-sm text-secondary dark:bg-primaryDark">
                {tr('لا توجد قوالب مسجلة باسم هذا العميل.', 'No molds are registered to this customer.')}
              </p>
            ) : (
              customerMolds.map((mold) => (
                <article
                  key={mold.id}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
                >
                  <div className="min-w-0">
                    <h3 className="wrap-break-word text-sm font-semibold text-slate-900">
                      {mold.title}
                    </h3>
                    {mold.code && (
                      <p className="mt-1 text-xs text-slate-500">{mold.code}</p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                    {mold.status === 'ready'
                      ? tr('جاهز', 'Ready')
                      : mold.status === 'maintenance'
                        ? tr('صيانة', 'Maintenance')
                        : mold.status === 'waiting'
                          ? tr('بانتظار العمل', 'Waiting')
                          : mold.status}
                  </span>
                </article>
              ))
            )}
          </section>
        )}

        {assetTab === 'documents' && (
          <section className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">
                  {tr('إشعارات التسليم', 'Delivery notes')}
                </h3>
                <button
                  type="button"
                  onClick={() => openInvoiceTab('deliveries')}
                  className="text-xs font-semibold text-[#0044AA]"
                >
                  {tr('فتح سجل الطباعة', 'Open print history')}
                </button>
              </div>
              {customerDeliveries.length === 0 ? (
                <p className="text-sm text-slate-500">{tr('لا توجد إشعارات تسليم.', 'No delivery notes.')}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {customerDeliveries.map((delivery) => {
                    const run = customerRuns.find(
                      (entry) => entry.id === delivery.production_run_id
                    );
                    return (
                      <li
                        key={delivery.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800">
                            {formatDocumentNumber(
                              'D',
                              delivery.document_number
                            )}{' '}
                            ·{' '}
                            {delivery.product_name ||
                              run?.product_name ||
                              tr('صنف', 'Item')} · {tr('الدفعة', 'Batch')} {delivery.batch_number}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {delivery.quantity_kg} {tr('كغ', 'kg')} ·{' '}
                            {delivery.quantity_pieces} {tr('قطعة', 'pieces')} ·{' '}
                            {delivery.delivery_date}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {delivery.signature_data_url
                              ? tr(
                                  `موقّع: ${delivery.signature_name || delivery.driver_name}`,
                                  `Signed: ${delivery.signature_name || delivery.driver_name}`
                                )
                              : tr('بانتظار التوقيع', 'Awaiting signature')}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={() => openInvoiceTab('deliveries')}
                            className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700"
                          >
                            {tr('طباعة', 'Print')}
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeliveryInvoice(delivery)}
                            className="h-9 rounded-lg bg-brand px-3 text-xs font-semibold text-white"
                          >
                            {tr('تحويل إلى فاتورة', 'Convert to invoice')}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <h3 className="mb-2 font-semibold text-slate-900">{tr('الفواتير', 'Invoices')}</h3>
              {customerInvoices.length === 0 ? (
                <p className="text-sm text-slate-500">{tr('لا توجد فواتير مسجلة.', 'No invoices recorded.')}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {customerInvoices.map((invoice) => (
                    <li
                      key={invoice.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <span className="text-sm text-slate-700">
                        {formatDocumentNumber(
                          invoice.invoice_type === 'products' ? 'P' : 'C',
                          invoice.invoice_number
                        )}{' '}
                        ·{' '}
                        {new Date(invoice.date).toLocaleDateString(
                          displayLocale(isArabic)
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`${routePrefix}/invoices/${invoice.id}`)
                        }
                        className="h-9 rounded-lg border border-[#0044AA]/30 px-3 text-xs font-semibold text-[#0044AA]"
                      >
                        {tr('عرض وطباعة', 'View & print')} · {formatNumber(Number(invoice.amount))}{' '}
                        {displayCurrencySymbol}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">{tr('عروض الأسعار', 'Quotes')}</h3>
                <button
                  type="button"
                  onClick={() => openInvoiceTab('quotes')}
                  className="text-xs font-semibold text-[#0044AA]"
                >
                  {tr('فتح سجل العروض والطباعة', 'Open quote history')}
                </button>
              </div>
              {customerQuotes.length === 0 ? (
                <p className="text-sm text-slate-500">{tr('لا توجد عروض أسعار.', 'No quotes.')}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {customerQuotes.map((quote) => (
                    <li
                      key={quote.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                    >
                      <span className="min-w-0 wrap-break-word text-slate-700">
                        {formatDocumentNumber('Q', quote.document_number)} ·{' '}
                        {quote.title} · {quote.quote_date}
                      </span>
                      <button
                        type="button"
                        onClick={() => openInvoiceTab('quotes')}
                        className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700"
                      >
                        {tr('عرض وطباعة', 'View & print')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {assetTab === 'ledger' && (
          <>
            {/* سجل العمليات */}
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold text-primary dark:text-surface">
                {t('customers.details.ledger')}
              </h3>
            </div>

            <div className="space-y-3">
              {transactions.length === 0 ? (
                <div className="p-8 text-center text-secondary text-sm bg-surface dark:bg-primaryDark rounded-2xl">
                  {t('customers.details.empty_ledger')}
                </div>
              ) : (
                transactions.map((tx) => {
                  const isPayment = tx.type === 'payment';
                  const isCredit = tx.amount < 0;
                  const paidAmount = tx.paid_amount || 0;
                  const remainingAmount = tx.amount - paidAmount;

                  let invoiceStatusIndicator = null;
                  if (!isPayment && !isCredit) {
                    if (paidAmount >= tx.amount) {
                      invoiceStatusIndicator = (
                        <span className="flex items-center gap-1 text-[10px] text-success bg-success/10 px-2 py-0.5 rounded-md">
                          <LuCheck size={12} /> {t('customers.details.closed')}
                        </span>
                      );
                    } else if (paidAmount > 0) {
                      invoiceStatusIndicator = (
                        <span className="flex items-center gap-1 text-[10px] text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-md">
                          <LuClock size={12} />{' '}
                          {t('customers.details.partially_paid', {
                            amount: formatNumber(remainingAmount),
                          })}
                        </span>
                      );
                    } else {
                      invoiceStatusIndicator = (
                        <span className="flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                          <LuFilePenLine size={12} />{' '}
                          {t('customers.details.unpaid')}
                        </span>
                      );
                    }
                  }

                  return (
                    <div
                      key={tx.id}
                      className="bg-surface dark:bg-primaryDark p-4 rounded-2xl border border-secondaryLighter/20 shadow-sm flex flex-col hover:bg-secondaryLighter/10 transition-colors group"
                    >
                      <div className="flex flex-row-reverse justify-between items-center gap-3">
                        <div className="text-start shrink-0">
                          <span
                            dir="ltr"
                            className={`block text-base font-semibold ${isCredit ? 'text-secondary dark:text-secondaryLight' : 'text-success'}`}
                          >
                            {isCredit ? '−' : '+'}
                            {formatNumber(Math.abs(tx.amount))}{' '}
                            {displayCurrencySymbol}
                          </span>
                          <div className="mt-1 flex">
                            {invoiceStatusIndicator}
                          </div>
                        </div>

                        <div className="flex flex-row-reverse items-center gap-3 min-w-0">
                          <div className="text-start min-w-0">
                            <h4 className="font-bold text-primary dark:text-surface text-sm flex flex-row-reverse items-center gap-2 flex-wrap">
                              {isPayment && tx.linked_invoice_id && (
                                <span className="text-[10px] bg-secondaryLighter/30 px-1.5 py-0.5 rounded text-secondary">
                                  {t('customers.details.payment_for_invoice')}
                                </span>
                              )}
                              {tx.title}
                            </h4>
                            <span className="text-[11px] text-secondary block mt-0.5">
                              {new Date(tx.date).toLocaleDateString(
                                displayLocale(isArabic)
                              )}
                            </span>
                          </div>

                          <div
                            className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center border ${
                              isCredit
                                ? 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:border-slate-700'
                                : 'bg-emerald-50 text-success border-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-900/30'
                            }`}
                          >
                            {isCredit ? (
                              <LuArrowDownLeft size={20} />
                            ) : tx.status === 'pending' ? (
                              <LuCalendar size={20} />
                            ) : (
                              <LuArrowUpRight size={20} />
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 mt-3 pt-3 border-t border-secondaryLighter/20 opacity-40 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => setSelectedTransactionToEdit(tx)}
                          className="flex items-center gap-1.5 text-[11px] font-bold text-secondary hover:text-primary bg-secondaryLighter/20 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <LuPencil size={12} /> {t('common.edit')}
                        </button>
                        <button
                          onClick={() => setSelectedTransactionToDelete(tx)}
                          className="flex items-center gap-1.5 text-[11px] font-bold text-error/70 hover:text-error bg-error/10 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <LuTrash2 size={12} /> {t('common.delete')}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {customerReturns.length > 0 && (
              <section className="mt-5 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                <h3 className="mb-2 text-sm font-semibold text-slate-800">
                  {tr('مرتجعات الفواتير', 'Invoice returns')}
                </h3>
                <ul className="divide-y divide-amber-100">
                  {customerReturns.map((itemReturn) => (
                    <li
                      key={itemReturn.id}
                      className="flex flex-wrap justify-between gap-2 py-2 text-xs"
                    >
                      <span>{itemReturn.note || tr('مرتجع فاتورة', 'Invoice return')}</span>
                      <span className="font-semibold tabular-nums">
                        {itemReturn.quantity} {tr('قطعة', 'pieces')} ·{' '}
                        {formatNumber(Number(itemReturn.amount))}{' '}
                        {displayCurrencySymbol}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* بوباب حذف عملية */}
            <DeleteTransactionPopup
              isOpen={!!selectedTransactionToDelete}
              onClose={() => setSelectedTransactionToDelete(null)}
              onConfirm={handleDeleteTransaction}
              title={selectedTransactionToDelete?.title || ''}
            />

            {/* بوباب تعديل عملية */}
            <EditTransactionPopup
              isOpen={!!selectedTransactionToEdit}
              onClose={() => setSelectedTransactionToEdit(null)}
              transaction={selectedTransactionToEdit}
              onSave={handleEditTransactionSave}
            />
          </>
        )}
      </div>
      <div className="no-print">
        <EditCustomerPopup
          isOpen={isEditPopupOpen}
          onClose={() => setIsEditPopupOpen(false)}
          currentData={customerInfo}
          onSave={handleSaveCustomerInfo}
        />
      </div>
      <PrintLayout
        title={tr('كشف حساب عميل', 'Customer account statement')}
        englishTitle="STATEMENT"
        date={new Date().toLocaleDateString(displayLocale(isArabic))}
        dateLabel={tr('تاريخ الكشف', 'Statement date')}
        notes={customerInfo.notes}
        showSignatures={false}
        className="print-only statement-print-document"
        footerContent={
          <div className="statement-signature mt-8 min-h-20 text-xs font-bold">
            <p>{tr('ختم وتوقيع إدارة المعمل', 'Company stamp and signature')}</p>
            <div className="mt-12 w-1/2 border-t border-slate-400" />
          </div>
        }
      >
        <div className="statement-summary mb-4 grid grid-cols-2 gap-3 border-b border-slate-300 pb-3 text-xs">
          <p>
            <strong>{tr('العميل:', 'Customer:')}</strong> {customerInfo.name}
          </p>
          <p>
            <strong>{tr('الهاتف:', 'Phone:')}</strong> {customerInfo.phone || '—'}
          </p>
          <p>
            <strong>{tr('الرصيد الافتتاحي:', 'Opening balance:')}</strong> 0 {displayCurrencySymbol}
          </p>
          <p>
            <strong>{tr('الرصيد النهائي المستحق:', 'Final balance due:')}</strong>{' '}
            {formatNumber(totalBalance)} {displayCurrencySymbol}
          </p>
        </div>
        <div className="overflow-x-auto print:overflow-visible">
          <table className="print-zebra w-full border-collapse text-right text-xs">
            <thead>
              <tr>
                <th className="border border-slate-300 p-2">{tr('التاريخ', 'Date')}</th>
                <th className="border border-slate-300 p-2">{tr('البيان', 'Description')}</th>
                <th className="border border-slate-300 p-2">{tr('نوع الحركة', 'Transaction type')}</th>
                <th className="border border-slate-300 p-2">{tr('المبلغ', 'Amount')}</th>
                <th className="border border-slate-300 p-2">{tr('المدفوع', 'Paid')}</th>
                <th className="border border-slate-300 p-2">{tr('الرصيد', 'Balance')}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-200 p-2">—</td>
                <td className="border border-slate-200 p-2">{tr('رصيد افتتاحي', 'Opening balance')}</td>
                <td className="border border-slate-200 p-2">—</td>
                <td className="border border-slate-200 p-2">—</td>
                <td className="border border-slate-200 p-2">—</td>
                <td className="border border-slate-200 p-2 font-bold">
                  0 {displayCurrencySymbol}
                </td>
              </tr>
              {statementRows.map((transaction) => (
                <tr key={transaction.id}>
                  <td className="border border-slate-200 p-2 whitespace-nowrap">
                    {new Date(transaction.date).toLocaleDateString(
                      displayLocale(isArabic)
                    )}
                  </td>
                  <td className="border border-slate-200 p-2">
                    {transaction.title}
                  </td>
                  <td className="border border-slate-200 p-2">
                    {transaction.type === 'payment'
                      ? tr('دفعة', 'Payment')
                      : tr('فاتورة / مشتريات', 'Invoice / purchase')}
                  </td>
                  <td className="border border-slate-200 p-2 font-mono">
                    {formatNumber(Math.abs(transaction.amount))}{' '}
                    {displayCurrencySymbol}
                  </td>
                  <td className="border border-slate-200 p-2 font-mono">
                    {formatNumber(transaction.paid_amount || 0)}{' '}
                    {displayCurrencySymbol}
                  </td>
                  <td className="border border-slate-200 p-2 font-mono font-bold">
                    {formatNumber(transaction.runningBalance)}{' '}
                    {displayCurrencySymbol}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="statement-final-balance mt-4 flex justify-between bg-[#0754b8] p-3 text-sm font-black text-white">
          <span>{tr('الرصيد النهائي المستحق', 'Final balance due')}</span>
          <span>
            {formatNumber(totalBalance)} {displayCurrencySymbol}
          </span>
        </div>
      </PrintLayout>
    </>
  );
};

export default CustomerDetailsPage;
