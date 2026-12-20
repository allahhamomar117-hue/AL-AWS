import React, { useState, useEffect, useMemo } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { useQueryClient } from '@tanstack/react-query';
import { useLang } from '../../shared/hooks/useLang';
import ElectricityModal from './ElectricityModal';
import MaterialsModal from './MaterialsModal';
import MaintenanceModal from './MaintenanceModal';
import GeneralExpenseModal from './GeneralExpenseModal';
import EditPaymentModal from './EditPaymentModal';
import { supabase } from '../../utils/supabaseClient';
import {
  LuWallet,
  LuZap,
  LuBox,
  LuWrench,
  LuPencil,
  LuTrash2,
  LuHistory,
  LuSearch,
  LuArrowLeft,
} from 'react-icons/lu';
import { useTenant } from '../../shared/contexts/tenantState';
import { recordMaterialPurchaseReceipt } from '../Inventory/useInventory';

// --- Types ---
interface PaymentRow {
  id: string;
  date: string;
  type: string;
  title: string;
  amount: string;
  initial: string;
  color?: string;
}

interface SyncItem {
  name: string;
  qty: number;
  isDye: boolean;
  unit: string;
  color?: string;
  supplierName: string | null;
  purchaseInvoiceNumber: string | null;
  date: string;
  cost: number;
}

interface ExpenseRecord {
  id: string;
  date: string;
  title: string;
  amount: number | string;
  type: string;
  initial: string;
  color?: string | null;
}

interface ExpensePayload {
  title: string;
  amount: string;
  type: string;
  initial: string;
  date?: string;
  color?: string;
  supplier_name?: string;
  purchase_invoice_number?: string;
}

interface InventoryInsertData {
  company_id: string;
  name: string;
  amount: number;
  unit: string;
  color?: string | null;
}

const normalizeInventoryName = (name: string): string =>
  name.trim().replace(/\s+/g, ' ');

type ExpenseSection = 'electricity' | 'materials' | 'maintenance' | 'other';

const parseAmount = (value: string | number): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const cleaned = value.trim().replace(/[^\d,.-]/g, '');
  const lastComma = cleaned.lastIndexOf(',');
  const lastPeriod = cleaned.lastIndexOf('.');
  const normalized =
    lastComma > lastPeriod && lastPeriod >= 0
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : lastComma >= 0 && lastPeriod < 0
        ? cleaned.replace(/,(?=\d{3}(?:$|,))/g, '').replace(',', '.')
        : cleaned.replace(/,/g, '');
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : 0;
};

// --- Helper Functions (خارج المكون لمنع إعادة التعريف) ---
const getTypeIcon = (initial: string) => {
  if (initial === 'Electricity') return <LuZap size={14} />;
  if (initial === 'RawMaterial' || initial === 'Dye')
    return <LuBox size={14} />;
  if (initial === 'Maintenance') return <LuWrench size={14} />;
  return <LuWallet size={14} />;
};

const Expenses: React.FC = () => {
  const queryClient = useQueryClient();
  const { companyId, appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol;
  const [activeSection, setActiveSection] =
    useState<ExpenseSection>('electricity');
  const [showHistory, setShowHistory] = useState(false);

  const { t, lang } = useLang();
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [editingPayment, setEditingPayment] = useState<PaymentRow | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // عناوين الفئات الثابتة مخزّنة بالعربي في قاعدة البيانات، فنترجمها عند العرض فقط
  // (المواد والصبغات عنوانها اسم يكتبه المستخدم، فيُعرض كما هو)
  const getPaymentTitle = (payment: PaymentRow) => {
    if (payment.initial === 'Electricity') return t('expenses.cat_electricity');
    if (payment.initial === 'Maintenance') return t('expenses.cat_maintenance');
    return payment.title;
  };

  // --- 1. جلب المصروفات الحية عند تحميل الصفحة ---
  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .order('date', { ascending: false });

      if (error) throw error;

      if (data) {
        const formatted = data
          .filter((item: ExpenseRecord) => item.initial !== 'Salarie')
          .map((item: ExpenseRecord) => ({
            id: item.id,
            date: item.date,
            title: item.title,
            amount: String(parseAmount(item.amount)),
            type: item.type,
            initial: item.initial,
            color: item.color || undefined,
          }));
        setPayments(formatted);
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error fetching expenses:', message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [companyId]);

  // --- 2. إضافة دفعة ومزامنتها مع السيرفر ---
  const addPayment = async (
    supplierOrPayload: string | ExpensePayload,
    amount?: string,
    method?: string,
    initial?: string,
    date?: string,
    color?: string
  ): Promise<PaymentRow | null> => {
    const payload: ExpensePayload =
      typeof supplierOrPayload === 'string'
        ? {
            title: supplierOrPayload,
            amount: amount ?? '',
            type: method ?? '',
            initial: initial ?? '',
            date,
            color,
          }
        : supplierOrPayload;

    const moldDataForDB = {
      company_id: companyId,
      title: payload.title,
      amount: Number(payload.amount),
      usd_amount: Number(payload.amount),
      type: payload.type,
      initial: payload.initial,
      date: payload.date || new Date().toISOString().split('T')[0],
      color: payload.color || null,
      supplier_name: payload.supplier_name || null,
      purchase_invoice_number: payload.purchase_invoice_number || null,
    };

    const { data, error } = await supabase
      .from('expenses')
      .insert([moldDataForDB])
      .select();

    if (error) {
      console.error('Error inserting expense:', error.message);
      alert(`${t('expenses.err_add')} ${error.message}`);
      return null;
    }

    if (data && data.length > 0) {
      const savedItem = data[0];
      const newPayment: PaymentRow = {
        id: savedItem.id,
        date: savedItem.date,
        title: savedItem.title,
        amount: savedItem.amount.toString(),
        type: savedItem.type,
        initial: savedItem.initial,
        color: savedItem.color || undefined,
      };
      setPayments((prev) => [newPayment, ...prev]);
      return newPayment;
    }
    return null;
  };

  // --- 3. دالة مزامنة المواد والصبغات مع المستودع تلقائياً ---
  const syncWithInventory = async (item: SyncItem) => {
    const tableName = item.isDye ? 'dyes' : 'materials';
    const normalizedName = normalizeInventoryName(item.name);

    const { data: existingItems, error: searchError } = await supabase
      .from(tableName)
      .select('id, name, amount, color')
      .eq('company_id', companyId);

    if (searchError) {
      throw new Error(searchError.message);
    }

    const currentItem = existingItems?.find(
      (candidate) => normalizeInventoryName(candidate.name) === normalizedName
    );
    const receipt = {
      supplierName: item.supplierName,
      purchaseInvoiceNumber: item.purchaseInvoiceNumber,
      transactionDate: item.date,
      purchaseCost: item.cost,
    };

    if (currentItem) {
      await recordMaterialPurchaseReceipt(
        companyId,
        tableName,
        currentItem.id,
        Number(item.qty),
        `شراء مواد من المصروفات: ${currentItem.name}`,
        receipt
      );
      if (item.isDye && item.color) {
        const { error } = await supabase
          .from(tableName)
          .update({ color: item.color })
          .eq('id', currentItem.id)
          .eq('company_id', companyId);
        if (error) throw new Error(error.message);
      }
    } else {
      const insertData: InventoryInsertData = {
        company_id: companyId,
        name: normalizedName,
        amount: 0,
        unit: item.unit.toLowerCase(),
      };

      if (item.isDye) {
        insertData.color = item.color || '#2563eb';
      }

      const { data: createdItem, error } = await supabase
        .from(tableName)
        .insert([insertData])
        .select('id')
        .single();

      if (error) throw new Error(error.message);
      await recordMaterialPurchaseReceipt(
        companyId,
        tableName,
        String(createdItem.id),
        Number(item.qty),
        `شراء مواد من المصروفات: ${normalizedName}`,
        receipt
      );
    }

    await queryClient.invalidateQueries({ queryKey: [tableName] });
  };

  // --- 4. دالة خاصة مجمعة للمواد ---
  const addMaterialPayment = async (
    title: string,
    amount: string,
    type: string,
    initial: string,
    date?: string,
    color?: string,
    quantity?: number,
    supplierName?: string,
    purchaseInvoiceNumber?: string
  ): Promise<boolean> => {
    const savedPayment = await addPayment(
      {
        title,
        amount,
        type,
        initial,
        date,
        color,
        supplier_name: supplierName?.trim() || undefined,
        purchase_invoice_number: purchaseInvoiceNumber?.trim() || undefined,
      }
    );

    if (!savedPayment) {
      return false;
    }

    if (quantity && quantity > 0) {
      const isDye = initial === 'Dye';
      try {
        await syncWithInventory({
          name: title,
          qty: quantity,
          isDye,
          unit: 'KG',
          color,
          supplierName: supplierName?.trim() || null,
          purchaseInvoiceNumber: purchaseInvoiceNumber?.trim() || null,
          date: date || new Date().toISOString().split('T')[0],
          cost: Number(amount),
        });
      } catch (caught: unknown) {
        const message =
          caught instanceof Error ? caught.message : 'تعذر تحديث المستودع.';
        alert(`تم حفظ المصروف، لكن فشل تحديث كمية المستودع: ${message}`);
      }
    }
    return true;
  };

  const addGeneralExpense = async (
    title: string,
    description: string,
    amount: string,
    date: string
  ): Promise<boolean> => {
    const savedPayment = await addPayment(
      title,
      amount,
      description,
      'Other',
      date
    );
    return savedPayment !== null;
  };

  // --- 5. تعديل دفعة محفوظة ---
  const updatePayment = async (updatedPayment: PaymentRow) => {
    const { error } = await supabase
      .from('expenses')
      .update({
        title: updatedPayment.title,
        amount: Number(updatedPayment.amount),
        usd_amount: Number(updatedPayment.amount),
        type: updatedPayment.type,
        date: updatedPayment.date,
        color: updatedPayment.color || null,
      })
      .eq('id', updatedPayment.id);

    if (error) {
      console.error('Error updating payment:', error.message);
      alert(`${t('expenses.err_edit')} ${error.message}`);
    } else {
      setPayments((prev) =>
        prev.map((item) =>
          item.id === updatedPayment.id ? updatedPayment : item
        )
      );
    }
  };

  // --- 6. حذف دفعة نهائياً ---
  const deletePayment = async (id: string) => {
    const { error } = await supabase.from('expenses').delete().eq('id', id);

    if (error) {
      console.error('Error deleting payment:', error.message);
      alert(`${t('expenses.err_delete')} ${error.message}`);
    } else {
      setPayments((prev) => prev.filter((p) => p.id !== id));
    }
  };

  // استخدام useMemo لتحسين الأداء
  const totalPayments = useMemo(() => {
    return payments.reduce((acc, item) => acc + parseAmount(item.amount), 0);
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase(lang);
    return payments.filter((payment) => {
      const matchesSection =
        (activeSection === 'electricity' &&
          payment.initial === 'Electricity') ||
        (activeSection === 'materials' &&
          (payment.initial === 'RawMaterial' || payment.initial === 'Dye')) ||
        (activeSection === 'maintenance' &&
          payment.initial === 'Maintenance') ||
        (activeSection === 'other' && payment.initial === 'Other');
      const matchesQuery =
        !query ||
        [payment.title, payment.type, payment.date, payment.amount]
          .join(' ')
          .toLocaleLowerCase(lang)
          .includes(query);
      return matchesSection && matchesQuery;
    });
  }, [activeSection, lang, payments, searchQuery]);
  if (loading) {
    return <PageSkeleton variant="page" />;
  }

  return (
    <>
      <div className="min-h-screen bg-transparent font-cairo">
        {/* min-w-0 ضروري: بدونها الجدول العريض (min-w-[600px]) بيمدّد الصفحة أفقياً
          بدل ما يمرّر داخل حاوية overflow-x-auto */}
        <main className="mx-auto min-w-0 max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
          {/* Header */}
          <div className="flex flex-col gap-3">
            <header className="flex items-center justify-between gap-3">
              <h1 className="text-xl font-black text-slate-900 sm:text-2xl">
                {t('expenses.title')}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setShowHistory((current) => !current);
                  setSearchQuery('');
                }}
                className="flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-bold text-brand hover:bg-blue-50"
              >
                {showHistory ? (
                  <LuArrowLeft aria-hidden="true" size={17} />
                ) : (
                  <LuHistory aria-hidden="true" size={17} />
                )}
                {showHistory ? 'العودة إلى النموذج' : 'السجل'}
              </button>
            </header>
            <nav
              aria-label="أقسام المصروفات"
              className="grid min-w-0 grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:grid-cols-4"
            >
              <button
                type="button"
                aria-pressed={activeSection === 'electricity'}
                onClick={() => {
                  setActiveSection('electricity');
                  setShowHistory(false);
                }}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 text-xs font-bold transition-colors sm:px-3 sm:text-sm ${activeSection === 'electricity' ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <LuZap aria-hidden="true" />{' '}
                <span className="truncate">
                  {t('expenses.cat_electricity')}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'materials'}
                onClick={() => {
                  setActiveSection('materials');
                  setShowHistory(false);
                }}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 text-xs font-bold transition-colors sm:px-3 sm:text-sm ${activeSection === 'materials' ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <LuBox aria-hidden="true" />{' '}
                <span className="truncate">{t('expenses.cat_materials')}</span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'maintenance'}
                onClick={() => {
                  setActiveSection('maintenance');
                  setShowHistory(false);
                }}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 text-xs font-bold transition-colors sm:px-3 sm:text-sm ${activeSection === 'maintenance' ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <LuWrench aria-hidden="true" />{' '}
                <span className="truncate">
                  {t('expenses.cat_maintenance')}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={activeSection === 'other'}
                onClick={() => {
                  setActiveSection('other');
                  setShowHistory(false);
                }}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 text-xs font-bold transition-colors sm:px-3 sm:text-sm ${activeSection === 'other' ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <LuWallet aria-hidden="true" />{' '}
                <span className="truncate">{t('expenses.cat_other')}</span>
              </button>
            </nav>
          </div>

          <EditPaymentModal
            isOpen={isEditOpen}
            onClose={() => setIsEditOpen(false)}
            payment={editingPayment}
            onSave={updatePayment}
            currencySymbol={currencySymbol}
          />
          <section className="grid gap-3 sm:grid-cols-3">
            <article className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-bold text-slate-500">
                {t('expenses.total')}
              </p>
              <p className="mt-1 text-xl font-black text-slate-900">
                {currencySymbol} {totalPayments.toLocaleString()}
              </p>
            </article>
            <article className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-bold text-slate-500">
                {t('expenses.payments_ops')}
              </p>
              <p className="mt-1 text-xl font-black text-slate-900">
                {payments.length}
              </p>
            </article>
          </section>

          {!showHistory ? (
            <>
              <ElectricityModal
                isOpen={activeSection === 'electricity'}
                onAddPayment={addPayment}
              />
              <MaterialsModal
                isOpen={activeSection === 'materials'}
                onAddPayment={addMaterialPayment}
              />
              <MaintenanceModal
                isOpen={activeSection === 'maintenance'}
                onAddPayment={addPayment}
              />
              <GeneralExpenseModal
                isOpen={activeSection === 'other'}
                onAddPayment={addGeneralExpense}
              />
            </>
          ) : (
            <section>
              <div className="mb-3 flex items-center gap-2 text-slate-800">
                <LuHistory />
                <h2 className="text-lg font-bold">
                  سجل{' '}
                  {activeSection === 'electricity'
                    ? t('expenses.cat_electricity')
                    : activeSection === 'materials'
                      ? t('expenses.cat_materials')
                      : activeSection === 'maintenance'
                        ? t('expenses.cat_maintenance')
                        : t('expenses.cat_other')}
                </h2>
              </div>
              <div className="mb-3">
                <label className="relative block">
                  <LuSearch className="absolute inset-s-3 top-3 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="ابحث في السجل"
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white ps-10 pe-3 text-sm text-slate-800 outline-none focus:border-primary-500"
                  />
                </label>
              </div>
              <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-sm md:block">
                <table className="w-full text-start">
                  <thead>
                    <tr className="bg-slate-50 text-sm text-slate-500">
                      <th className="p-3">{t('expenses.col_date')}</th>
                      <th className="p-3">{t('expenses.col_category')}</th>
                      <th className="p-3 text-center">
                        {t('expenses.col_amount')}
                      </th>
                      <th className="p-3 text-center">
                        {t('expenses.col_desc')}
                      </th>
                      <th className="p-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayments.map((payment) => (
                      <tr
                        key={payment.id}
                        className="border-t border-slate-100 hover:bg-slate-50"
                      >
                        <td className="p-3">{payment.date}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div
                              className="w-8 h-8 flex items-center justify-center rounded-xl bg-secondaryLighter dark:bg-primary"
                              style={{
                                backgroundColor: payment.color
                                  ? payment.color + '33'
                                  : undefined,
                                border: payment.color
                                  ? `2px solid ${payment.color}`
                                  : undefined,
                              }}
                            >
                              {getTypeIcon(payment.initial)}
                            </div>
                            <span>{getPaymentTitle(payment)}</span>
                          </div>
                        </td>
                        <td className="p-3 text-center font-bold text-primary dark:text-surface">
                          {currencySymbol}{' '}
                          {parseAmount(payment.amount).toLocaleString()}
                        </td>
                        <td className="p-3 text-center text-secondary">
                          {payment.type}
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              className="w-9 h-9 flex cursor-pointer items-center justify-center rounded-full text-blue-500 hover:text-white hover:bg-blue-500 transition-all duration-200 hover:scale-110 active:scale-95"
                              title={t('common.edit')}
                              onClick={() => {
                                setEditingPayment(payment);
                                setIsEditOpen(true);
                              }}
                            >
                              <LuPencil className="text-lg" />
                            </button>
                            <button
                              className="w-9 h-9 flex cursor-pointer items-center justify-center rounded-full text-red-500 hover:text-white hover:bg-red-500 transition-all duration-200 hover:scale-110 active:scale-95"
                              title={t('common.delete')}
                              onClick={() => deletePayment(payment.id)}
                            >
                              <LuTrash2 className="text-lg" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-3 md:hidden">
                {filteredPayments.length === 0 ? (
                  <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                    لا توجد دفعات مطابقة.
                  </p>
                ) : (
                  filteredPayments.map((payment) => (
                    <article
                      key={payment.id}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                            {getTypeIcon(payment.initial)}
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate font-bold text-slate-900">
                              {getPaymentTitle(payment)}
                            </h3>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {payment.type}
                            </p>
                          </div>
                        </div>
                        <p className="shrink-0 font-black text-slate-900">
                          {currencySymbol}{' '}
                          {parseAmount(payment.amount).toLocaleString()}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm text-slate-500">
                        <span>{payment.date}</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50"
                            title={t('common.edit')}
                            onClick={() => {
                              setEditingPayment(payment);
                              setIsEditOpen(true);
                            }}
                          >
                            <LuPencil />
                          </button>
                          <button
                            type="button"
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                            title={t('common.delete')}
                            onClick={() => deletePayment(payment.id)}
                          >
                            <LuTrash2 />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </section>
          )}
        </main>
      </div>
    </>
  );
};

export default Expenses;
