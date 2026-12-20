import React, { useState, useEffect, useCallback } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  LuArrowRight,
  LuCirclePlus,
  LuFilePenLine,
  LuFilter,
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
import AddTransactionPopup from './AddTransactionPopup';
import EditCustomerPopup from './EditCustomerPopup';
import EditTransactionPopup from './EditTransactionPopup';
import DeleteTransactionPopup from './DeleteTransactionPopup';
import type { CustomerEditData } from './EditCustomerPopup';
import { useTenant } from '../../shared/contexts/tenantState';
import PrintLayout from '../../components/print/PrintLayout';
import PrintButton from '../../components/ui/PrintButton';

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

const CustomerDetailsPage: React.FC = () => {
  const { companyId, appSettings, company, invoiceSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const { id: customerId, lang } = useParams<{ id: string; lang: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { t, isArabic } = useLang();

  const [customerInfo, setCustomerInfo] = useState<CustomerEditData>({
    name: '...',
    initials: '..',
    location: '',
    phone: '',
    notes: '',
  });

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [mutationError, setMutationError] = useState('');

  // حالات النوافذ المنبثقة
  const [isTransactionPopupOpen, setIsTransactionPopupOpen] = useState(false);
  const [isEditPopupOpen, setIsEditPopupOpen] = useState(false);
  const [selectedTransactionToEdit, setSelectedTransactionToEdit] =
    useState<Transaction | null>(null);
  const [selectedTransactionToDelete, setSelectedTransactionToDelete] =
    useState<Transaction | null>(null);

  // جلب بيانات العميل والعمليات الخاصة به
  const fetchCustomerDetails = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      // 1. جلب معلومات العميل
      const { data: customerData, error: customerError } = await supabase
        .from('customers')
        .select('*')
        .eq('id', customerId)
        .single();

      if (!customerError && customerData) {
        const customerRecord = customerData as CustomerRecord;
        setCustomerInfo({
          name: customerRecord.name,
          initials:
            customerRecord.initials ||
            customerRecord.name.substring(0, 2).toUpperCase(),
          location: customerRecord.location || '',
          phone: customerRecord.phone || '',
          notes: customerRecord.notes || '',
        });
      }

      // 2. جلب سجل العمليات
      const { data: txData, error: txError } = await supabase
        .from('customer_transactions')
        .select('*')
        .eq('customer_id', customerId)
        .order('date', { ascending: false });

      if (!txError && txData) {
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
    } catch (err) {
      console.error('Error fetching customer details:', err);
    }
    setLoading(false);
  }, [customerId]);

  useEffect(() => {
    void fetchCustomerDetails();
  }, [fetchCustomerDetails]);

  // دالة التعامل مع إضافة عملية جديدة
  const handleAddTransaction = async (newTx: {
    type: 'payment' | 'purchase';
    title: string;
    amount: number;
    date: string;
    linked_invoice_id?: string | null;
  }): Promise<boolean> => {
    if (!customerId) return false;
    setMutationError('');
    const finalAmount =
      newTx.type === 'payment'
        ? -Math.abs(newTx.amount)
        : Math.abs(newTx.amount);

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
            date: newTx.date,
            status: 'completed',
            linked_invoice_id: newTx.linked_invoice_id,
            paid_amount: 0,
          },
        ]);

      if (insertError) throw new Error(insertError.message);
      if (newTx.type === 'payment' && newTx.linked_invoice_id) {
        const invoiceToUpdate = transactions.find(
          (t) => t.id === newTx.linked_invoice_id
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
      setIsTransactionPopupOpen(false);
      return true;
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'تعذر حفظ الحركة.');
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
        err instanceof Error ? err.message : 'تعذر تعديل العميل.'
      );
      return false;
    }
  };

  const handleDeleteCustomer = async () => {
    if (
      !customerId ||
      !window.confirm(`هل تريد حذف العميل «${customerInfo.name}» نهائياً؟`)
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
      const customersPath = location.pathname.startsWith('/demo/')
        ? `/demo/${lang || 'ar'}/customers`
        : `/${lang || 'ar'}/customers`;
      navigate(customersPath, { replace: true });
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'تعذر حذف العميل.');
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
        const linkedInv = transactions.find(
          (t) => t.id === tx.linked_invoice_id
        );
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
      setMutationError(err instanceof Error ? err.message : 'تعذر حذف الحركة.');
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
          date: updatedValues.date,
        })
        .eq('id', oldTx.id);
      if (transactionError) throw new Error(transactionError.message);

      if (
        oldTx.type === 'payment' &&
        oldTx.linked_invoice_id &&
        amountDifference !== 0
      ) {
        const linkedInv = transactions.find(
          (t) => t.id === oldTx.linked_invoice_id
        );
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
        err instanceof Error ? err.message : 'تعذر تعديل الحركة.'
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
      id: tx.id,
      title: tx.title,
      amount: tx.amount,
      paid_amount: tx.paid_amount || 0,
    }));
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
                onClick={() =>
                  navigate(
                    location.pathname.startsWith('/demo/')
                      ? `/demo/${lang || 'ar'}/customers`
                      : `/${lang || 'ar'}/customers`
                  )
                }
                className="flex h-10 items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
              >
                <LuArrowRight
                  size={18}
                  className={isArabic ? '' : 'rotate-180'}
                />{' '}
                {t('customers.details.back')}
              </button>
              <PrintButton>طباعة</PrintButton>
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
              className={`wrap-break-word text-base font-semibold tabular-nums text-start sm:text-xl ${Math.abs(totalBalance) < 0.01 ? 'text-secondary dark:text-secondaryLight' : totalBalance < 0 ? 'text-error' : 'text-success'}`}
            >
              {(Math.abs(totalBalance) < 0.01
                ? 0
                : totalBalance
              ).toLocaleString()}{' '}
              {currencySymbol}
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
                    isArabic ? 'ar-SY' : 'en-GB'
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
            onClick={() => setIsTransactionPopupOpen(true)}
            className="col-span-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#003388]"
          >
            <LuCirclePlus size={20} /> {t('customers.details.add_op')}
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
            <LuTrash2 size={18} /> حذف العميل
          </button>
        </div>

        {/* سجل العمليات */}
        <div className="mb-4 flex flex-row-reverse justify-between items-center gap-3">
          <button className="flex items-center gap-1 text-xs text-secondary font-bold border border-secondaryLighter px-3 py-1.5 rounded-lg bg-surface dark:bg-primaryDark cursor-pointer">
            <LuFilter size={14} /> {t('customers.filter')}
          </button>
          <h3 className="text-lg font-semibold text-primary dark:text-surface">
            {t('customers.details.ledger')}
          </h3>
        </div>

        {/* قائمة العمليات السفلية */}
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
                        amount: remainingAmount.toLocaleString(),
                      })}
                    </span>
                  );
                } else {
                  invoiceStatusIndicator = (
                    <span className="flex items-center gap-1 text-[10px] text-error bg-error/10 px-2 py-0.5 rounded-md">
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
                        className={`block text-base font-semibold ${isCredit ? 'text-error' : 'text-primary dark:text-surface'}`}
                      >
                        {isCredit ? '−' : '+'}
                        {Math.abs(tx.amount).toLocaleString()} {currencySymbol}
                      </span>
                      <div className="mt-1 flex">{invoiceStatusIndicator}</div>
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
                            isArabic ? 'ar-SY' : 'en-GB'
                          )}
                        </span>
                      </div>

                      <div
                        className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center border ${
                          isCredit
                            ? 'bg-red-50 text-error border-red-100 dark:bg-red-950/20 dark:border-red-900/30'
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

        {/* بوباب إضافة حركة مالية */}
        <AddTransactionPopup
          isOpen={isTransactionPopupOpen}
          onClose={() => setIsTransactionPopupOpen(false)}
          onAdd={handleAddTransaction}
          openInvoices={openInvoices}
        />

        {/* بوباب تعديل بيانات العميل المستقل */}
        <EditCustomerPopup
          isOpen={isEditPopupOpen}
          onClose={() => setIsEditPopupOpen(false)}
          currentData={customerInfo}
          onSave={handleSaveCustomerInfo}
        />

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
      </div>
      <PrintLayout
        title="كشف حساب عميل"
        companyName={company?.name || 'AL AWS'}
        logoUrl={company?.logo_url || appSettings.logo_url}
        address={invoiceSettings.address}
        phone={invoiceSettings.phone}
        documentNumber={customerInfo.name}
        date={new Date().toLocaleDateString(isArabic ? 'ar-SY' : 'en-GB')}
        notes={customerInfo.notes}
        className="print-only"
      >
        <div className="mb-4 grid grid-cols-2 gap-3 rounded-md border border-[#0044AA]/25 bg-[#F8FAFC] p-3 text-sm">
          <p>
            <strong>العميل:</strong> {customerInfo.name}
          </p>
          <p>
            <strong>الهاتف:</strong> {customerInfo.phone || '—'}
          </p>
          <p>
            <strong>الرصيد الافتتاحي:</strong> 0 {currencySymbol}
          </p>
          <p>
            <strong>الرصيد النهائي المستحق:</strong>{' '}
            {totalBalance.toLocaleString()} {currencySymbol}
          </p>
        </div>
        <table className="print-zebra w-full border-collapse text-right text-xs">
          <thead>
            <tr>
              <th className="border border-slate-300 p-2">التاريخ</th>
              <th className="border border-slate-300 p-2">البيان</th>
              <th className="border border-slate-300 p-2">نوع الحركة</th>
              <th className="border border-slate-300 p-2">المبلغ</th>
              <th className="border border-slate-300 p-2">المدفوع</th>
              <th className="border border-slate-300 p-2">الرصيد</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-200 p-2">—</td>
              <td className="border border-slate-200 p-2">رصيد افتتاحي</td>
              <td className="border border-slate-200 p-2">—</td>
              <td className="border border-slate-200 p-2">—</td>
              <td className="border border-slate-200 p-2">—</td>
              <td className="border border-slate-200 p-2 font-bold">
                0 {currencySymbol}
              </td>
            </tr>
            {statementRows.map((transaction) => (
              <tr key={transaction.id}>
                <td className="border border-slate-200 p-2 whitespace-nowrap">
                  {new Date(transaction.date).toLocaleDateString(
                    isArabic ? 'ar-SY' : 'en-GB'
                  )}
                </td>
                <td className="border border-slate-200 p-2">
                  {transaction.title}
                </td>
                <td className="border border-slate-200 p-2">
                  {transaction.type === 'payment' ? 'دفعة' : 'فاتورة / مشتريات'}
                </td>
                <td className="border border-slate-200 p-2 font-mono">
                  {Math.abs(transaction.amount).toLocaleString()}{' '}
                  {currencySymbol}
                </td>
                <td className="border border-slate-200 p-2 font-mono">
                  {(transaction.paid_amount || 0).toLocaleString()}{' '}
                  {currencySymbol}
                </td>
                <td className="border border-slate-200 p-2 font-mono font-bold">
                  {transaction.runningBalance.toLocaleString()} {currencySymbol}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="print-summary mt-4 flex justify-between rounded-md border border-[#0044AA]/25 bg-[#F8FAFC] p-3 text-sm font-black">
          <span>الرصيد النهائي المستحق</span>
          <span>
            {totalBalance.toLocaleString()} {currencySymbol}
          </span>
        </div>
      </PrintLayout>
    </>
  );
};

export default CustomerDetailsPage;
