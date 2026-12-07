import React, { useState, useEffect, useMemo } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../../shared/hooks/useLang';
import ElectricityModal from './ElectricityModal';
import MaterialsModal from './MaterialsModal';
import MaintenanceModal from './MaintenanceModal';
import SalaryModal from './SalaryModal';
import type { SalaryEmployee } from './SalaryModal';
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
} from 'react-icons/lu';
import { FaMoneyBillWave } from 'react-icons/fa';
import { useTenant } from '../../shared/contexts/TenantContext';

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

interface CategoryCardProps {
  title: string;
  icon: React.ElementType;
  onClick?: () => void;
}

interface SyncItem {
  name: string;
  qty: number;
  isDye: boolean;
  unit: string;
  color?: string;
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
}

interface InventoryUpdateData {
  amount: number;
  color?: string | null;
}

interface InventoryInsertData {
  company_id: string;
  name: string;
  amount: number;
  unit: string;
  color?: string | null;
}

// --- Helper Functions (خارج المكون لمنع إعادة التعريف) ---
const getTypeIcon = (initial: string) => {
  if (initial === 'Electricity') return <LuZap size={14} />;
  if (initial === 'Salarie') return <FaMoneyBillWave size={14} />;
  if (initial === 'RawMaterial' || initial === 'Dye')
    return <LuBox size={14} />;
  if (initial === 'Maintenance') return <LuWrench size={14} />;
  return <LuWallet size={14} />;
};

// --- Category Card Component ---
const CategoryCard: React.FC<CategoryCardProps> = ({
  title,
  icon: Icon,
  onClick,
}) => (
  <div
    onClick={onClick}
    className="bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-primary/40 p-4 sm:p-6 rounded-2xl flex flex-col items-center justify-center gap-2 sm:gap-3 cursor-pointer group transition-all duration-300 hover:bg-primaryLight/10 dark:hover:bg-primary/40 hover:shadow-lg hover:-translate-y-1 active:scale-95"
  >
    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center bg-primaryLight/20 dark:bg-primary/40 text-primary dark:text-primaryLight group-hover:scale-110 transition-transform duration-300">
      <Icon size={22} />
    </div>
    <span className="font-bold text-primary dark:text-surface text-xs sm:text-sm">
      {title}
    </span>
  </div>
);

const Expenses: React.FC = () => {
  const { companyId } = useTenant();
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState(false);
  const [isElectricityModalOpen, setIsElectricityModalOpen] = useState(false);
  const [isMaterialsModalOpen, setIsMaterialsModalOpen] = useState(false);
  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);

  const { t, lang, isArabic } = useLang();
  const navigate = useNavigate();
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [salaryEmployees, setSalaryEmployees] = useState<SalaryEmployee[]>([]);
  const [editingPayment, setEditingPayment] = useState<PaymentRow | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [expenseCategories, setExpenseCategories] = useState<string[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);
  const [selectedExpenseType, setSelectedExpenseType] = useState('');

  // عناوين الفئات الثابتة مخزّنة بالعربي في قاعدة البيانات، فنترجمها عند العرض فقط
  // (المواد والصبغات عنوانها اسم يكتبه المستخدم، فيُعرض كما هو)
  const getPaymentTitle = (payment: PaymentRow) => {
    if (payment.initial === 'Salarie') return t('expenses.cat_salaries');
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
        const formatted = data.map((item: ExpenseRecord) => ({
          id: item.id,
          date: item.date,
          title: item.title,
          amount: String(item.amount),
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
    const fetchLists = async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('expense_categories, payment_methods')
        .eq('id', 1)
        .eq('company_id', companyId)
        .maybeSingle();
      if (Array.isArray(data?.expense_categories)) {
        setExpenseCategories(
          data.expense_categories.filter(
            (item): item is string => typeof item === 'string'
          )
        );
      }
      if (Array.isArray(data?.payment_methods)) {
        setPaymentMethods(
          data.payment_methods.filter(
            (item): item is string => typeof item === 'string'
          )
        );
      }
    };
    void fetchLists();
  }, [companyId]);

  useEffect(() => {
    let active = true;
    const fetchEmployees = async () => {
      const { data, error } = await supabase
        .from('employees')
        .select('id, full_name')
        .eq('company_id', companyId)
        .eq('is_active', true)
        .order('full_name');

      if (!active) return;
      if (error) {
        console.error('Error fetching active employees:', error.message);
        setSalaryEmployees([]);
        return;
      }
      setSalaryEmployees((data ?? []) as unknown as SalaryEmployee[]);
    };

    void fetchEmployees();
    return () => {
      active = false;
    };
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
      type: payload.type,
      initial: payload.initial,
      date: payload.date || new Date().toISOString().split('T')[0],
      color: payload.color || null,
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

  const addEmployeePayment = async (
    employeeId: string,
    amount: string,
    transactionType: 'salary' | 'advance',
    date: string
  ): Promise<boolean> => {
    const employee = salaryEmployees.find((item) => item.id === employeeId);
    if (!employee) return false;

    const savedExpense = await addPayment(
      'راتب',
      amount,
      employee.full_name,
      'Salarie',
      date
    );
    if (!savedExpense) return false;

    const { error } = await supabase.from('employee_transactions').insert({
      company_id: companyId,
      employee_id: employee.id,
      type: transactionType,
      amount: Number(amount),
      transaction_date: date,
      note:
        transactionType === 'salary'
          ? 'دفعة راتب من صفحة المصاريف'
          : 'سلفة موظف من صفحة المصاريف',
    });

    if (error) {
      const { error: rollbackError } = await supabase
        .from('expenses')
        .delete()
        .eq('id', savedExpense.id)
        .eq('company_id', companyId);
      if (!rollbackError) {
        setPayments((current) =>
          current.filter((payment) => payment.id !== savedExpense.id)
        );
        alert(`تعذر تسجيل حركة الموظف؛ تم إلغاء المصروف. ${error.message}`);
      } else {
        alert(
          `تعذر تسجيل حركة الموظف وإلغاء المصروف. ${error.message} ${rollbackError.message}`
        );
      }
      return false;
    }

    return true;
  };

  // --- 3. دالة مزامنة المواد والصبغات مع المستودع تلقائياً ---
  const syncWithInventory = async (item: SyncItem) => {
    const tableName = item.isDye ? 'dyes' : 'materials';

    const { data: existingItems, error: searchError } = await supabase
      .from(tableName)
      .select('*')
      .eq('name', item.name);

    if (searchError) {
      console.error(`Error searching in ${tableName}:`, searchError.message);
      return;
    }

    if (existingItems && existingItems.length > 0) {
      const currentItem = existingItems[0];
      const updateData: InventoryUpdateData = {
        amount: Number(currentItem.amount) + Number(item.qty),
      };

      if (item.isDye) {
        updateData.color = item.color || currentItem.color;
      }

      const { error } = await supabase
        .from(tableName)
        .update(updateData)
        .eq('id', currentItem.id);

      if (error) console.error('Error updating inventory:', error.message);
    } else {
      const insertData: InventoryInsertData = {
        company_id: companyId,
        name: item.name,
        amount: Number(item.qty),
        unit: item.unit.toLowerCase(),
      };

      if (item.isDye) {
        insertData.color = item.color || null;
      }

      const { error } = await supabase.from(tableName).insert([insertData]);

      if (error) console.error('Error inserting to inventory:', error.message);
    }
  };

  // --- 4. دالة خاصة مجمعة للمواد ---
  const addMaterialPayment = async (
    title: string,
    amount: string,
    type: string,
    initial: string,
    date?: string,
    color?: string,
    quantity?: number
  ) => {
    const savedPayment = await addPayment(
      title,
      amount,
      type,
      initial,
      date,
      color
    );

    if (!savedPayment) {
      console.warn('تم إيقاف تحديث المستودع بسبب فشل تسجيل المصروف المالي.');
      return;
    }

    if (quantity && quantity > 0) {
      const isDye = initial === 'Dye';
      await syncWithInventory({
        name: title,
        qty: quantity,
        isDye: isDye,
        unit: 'KG',
        color: color,
      });
    }
  };

  // --- 5. تعديل دفعة محفوظة ---
  const updatePayment = async (updatedPayment: PaymentRow) => {
    const { error } = await supabase
      .from('expenses')
      .update({
        title: updatedPayment.title,
        amount: Number(updatedPayment.amount),
        type: updatedPayment.type,
        date: updatedPayment.date,
        color: updatedPayment.color || null,
      })
      .eq('id', updatedPayment.id);

    if (error) {
      console.error('Error updating payment:', error.message);
      alert(t('expenses.err_edit'));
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
      alert(t('expenses.err_delete'));
    } else {
      setPayments((prev) => prev.filter((p) => p.id !== id));
    }
  };

  // استخدام useMemo لتحسين الأداء
  const totalPayments = useMemo(() => {
    return payments.reduce((acc, item) => acc + Number(item.amount), 0);
  }, [payments]);

  if (loading) {
    return <PageSkeleton variant="page" />;
  }

  return (
    <div className="min-h-screen bg-background dark:bg-primary font-cairo flex">
      {/* min-w-0 ضروري: بدونها الجدول العريض (min-w-[600px]) بيمدّد الصفحة أفقياً
          بدل ما يمرّر داخل حاوية overflow-x-auto */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-xl sm:text-2xl font-black text-primary dark:text-surface">
            {t('expenses.title')}
          </h1>
          <p className="text-xs sm:text-sm text-secondary dark:text-secondaryLight mt-1">
            {t('expenses.subtitle')}
          </p>
        </div>

        {/* Categories */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-8">
          <CategoryCard
            title={t('expenses.cat_salaries')}
            icon={LuWallet}
            onClick={() => setIsSalaryModalOpen(true)}
          />
          <CategoryCard
            title={t('expenses.cat_electricity')}
            icon={LuZap}
            onClick={() => setIsElectricityModalOpen(true)}
          />
          <CategoryCard
            title={t('expenses.cat_materials')}
            icon={LuBox}
            onClick={() => setIsMaterialsModalOpen(true)}
          />
          <CategoryCard
            title={t('expenses.cat_maintenance')}
            icon={LuWrench}
            onClick={() => setIsMaintenanceModalOpen(true)}
          />
        </div>

        {/* Modals */}
        <SalaryModal
          isOpen={isSalaryModalOpen}
          onClose={() => setIsSalaryModalOpen(false)}
          employees={salaryEmployees}
          onAddPayment={addEmployeePayment}
        />
        <ElectricityModal
          isOpen={isElectricityModalOpen}
          onClose={() => setIsElectricityModalOpen(false)}
          onAddPayment={addPayment}
        />
        <MaterialsModal
          isOpen={isMaterialsModalOpen}
          onClose={() => setIsMaterialsModalOpen(false)}
          onAddPayment={addMaterialPayment}
        />
        <MaintenanceModal
          isOpen={isMaintenanceModalOpen}
          onClose={() => setIsMaintenanceModalOpen(false)}
          onAddPayment={addPayment}
        />
        <EditPaymentModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          payment={editingPayment}
          onSave={updatePayment}
        />
        {/* Statistics Card */}
        <div
          // كان: window.location.href = '/ar/statistics'
          // مشكلتين: لغة مثبتة على العربي + إعادة تحميل كاملة للصفحة
          onClick={() => navigate(`/${lang}/statistics`)}
          role="link"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate(`/${lang}/statistics`);
            }
          }}
          className="relative overflow-hidden mb-8 cursor-pointer rounded-[2rem] bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-primary/40 p-6 sm:p-7 shadow-sm hover:shadow-2xl transition-all duration-500 hover:-translate-y-1 group"
        >
          <div className="absolute top-0 left-0 w-40 h-40 bg-primary/10 rounded-full blur-3xl group-hover:scale-150 transition-all duration-700"></div>
          <div className="absolute bottom-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl group-hover:scale-125 transition-all duration-700"></div>

          <div className="relative z-10">
            <div className="flex items-start justify-between mb-6">
              <div>
                <p className="text-secondary text-sm font-medium mb-2">
                  {t('expenses.stats_center')}
                </p>
                <h2 className="text-2xl sm:text-3xl font-black text-primary dark:text-surface leading-tight">
                  {t('expenses.full_analysis')}
                </h2>
                <p className="text-secondary text-sm mt-2 max-w-md leading-6">
                  {t('expenses.full_analysis_desc')}
                </p>
              </div>
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-primary/10 dark:bg-primary/30 flex items-center justify-center text-primary dark:text-primaryLight group-hover:rotate-6 group-hover:scale-110 transition-all duration-500 shadow-lg">
                <FaMoneyBillWave size={34} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
              <div className="rounded-2xl bg-background dark:bg-primary/40 p-4 border border-secondaryLighter dark:border-primary/30">
                <p className="text-xs text-secondary mb-1">
                  {t('expenses.total')}
                </p>
                <h3 className="text-xl font-black text-primary dark:text-surface">
                  {totalPayments.toLocaleString()}
                </h3>
                <span className="text-xs text-secondary">
                  {t('expenses.currency')}
                </span>
              </div>

              <div className="rounded-2xl bg-background dark:bg-primary/40 p-4 border border-secondaryLighter dark:border-primary/30">
                <p className="text-xs text-secondary mb-1">
                  {t('expenses.payments_ops')}
                </p>
                <h3 className="text-xl font-black text-primary dark:text-surface">
                  {payments.length}
                </h3>
                <span className="text-xs text-secondary">
                  {t('expenses.ops_recorded')}
                </span>
              </div>

              <div className="rounded-2xl bg-background dark:bg-primary/40 p-4 border border-secondaryLighter dark:border-primary/30 col-span-2 sm:col-span-1">
                <p className="text-xs text-secondary mb-1">
                  {t('expenses.types')}
                </p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="px-2 py-1 rounded-lg bg-blue-500/10 text-blue-500 text-xs font-bold">
                    {t('expenses.cat_electricity')}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-orange-500/10 text-orange-500 text-xs font-bold">
                    {t('expenses.cat_materials')}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-green-500/10 text-green-500 text-xs font-bold">
                    {t('expenses.cat_salaries')}
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-red-500/10 text-red-500 text-xs font-bold">
                    {t('expenses.cat_maintenance')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-5 border-t border-secondaryLighter dark:border-primary/30">
              <div>
                <p className="text-sm font-bold text-primary dark:text-surface">
                  {t('expenses.tap_view_stats')}
                </p>
                <p className="text-xs text-secondary mt-1">
                  {t('expenses.charts_desc')}
                </p>
              </div>
              {/* السهم يتبع اتجاه اللغة: لليسار بالعربي ولليمين بالإنجليزي */}
              <div
                aria-hidden="true"
                className={`w-12 h-12 shrink-0 rounded-2xl bg-primary text-white flex items-center justify-center transition-transform duration-300 ${
                  isArabic
                    ? 'group-hover:-translate-x-1.5'
                    : 'group-hover:translate-x-1.5'
                }`}
              >
                {isArabic ? '←' : '→'}
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        <section>
          <div className="flex items-center gap-2 mb-4 text-primary dark:text-surface">
            <LuHistory />
            <h2 className="font-bold text-lg ">{t('expenses.ledger')}</h2>
          </div>

          <label className="mb-3 block max-w-sm text-sm font-bold text-secondary">
            تصفية حسب التصنيف أو طريقة الدفع
            <select
              value={selectedExpenseType}
              onChange={(event) => setSelectedExpenseType(event.target.value)}
              className="mt-1 w-full rounded-lg border border-secondaryLighter bg-surface px-3 py-2 text-primary"
            >
              <option value="">كل الحركات</option>
              {expenseCategories.length > 0 && (
                <optgroup label="تصنيفات المصاريف">
                  {expenseCategories.map((item) => (
                    <option key={`category-${item}`} value={item}>
                      {item}
                    </option>
                  ))}
                </optgroup>
              )}
              {paymentMethods.length > 0 && (
                <optgroup label="طرق الدفع">
                  {paymentMethods.map((item) => (
                    <option key={`method-${item}`} value={item}>
                      {item}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <div className="bg-surface dark:bg-primaryDark text-primary dark:text-surface rounded-2xl border overflow-x-auto shadow-sm">
            <table className="w-full text-start min-w-[600px]">
              <thead>
                <tr>
                  <th className="p-3">{t('expenses.col_date')}</th>
                  <th className="p-3">{t('expenses.col_category')}</th>
                  <th className="p-3 text-center">
                    {t('expenses.col_amount')}
                  </th>
                  <th className="p-3 text-center">{t('expenses.col_desc')}</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {payments
                  .filter(
                    (payment) =>
                      !selectedExpenseType ||
                      payment.type.includes(selectedExpenseType) ||
                      payment.title.includes(selectedExpenseType)
                  )
                  .map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-t hover:bg-gray-50 dark:hover:bg-primary/60 transition-colors"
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
                        {Number(payment.amount).toLocaleString()}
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
        </section>
      </main>
    </div>
  );
};

export default Expenses;
