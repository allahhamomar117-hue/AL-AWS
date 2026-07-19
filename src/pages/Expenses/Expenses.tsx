import React, { useState, useEffect, useMemo } from 'react';
import ElectricityModal from './ElectricityModal';
import MaterialsModal from './MaterialsModal';
import MaintenanceModal from './MaintenanceModal';
import SalaryModal from './SalaryModal';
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
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState(false);
  const [isElectricityModalOpen, setIsElectricityModalOpen] = useState(false);
  const [isMaterialsModalOpen, setIsMaterialsModalOpen] = useState(false);
  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);

  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [editingPayment, setEditingPayment] = useState<PaymentRow | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [loading, setLoading] = useState(true);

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
  }, []);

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
      console.error('خطأ في إدخال المصروف:', error.message);
      alert(`حدث خطأ أثناء حفظ المصروف: ${error.message}`);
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
      alert('حدث خطأ أثناء تعديل المصروف.');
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
      alert('حدث خطأ أثناء حذف المصروف.');
    } else {
      setPayments((prev) => prev.filter((p) => p.id !== id));
    }
  };

  // استخدام useMemo لتحسين الأداء
  const totalPayments = useMemo(() => {
    return payments.reduce((acc, item) => acc + Number(item.amount), 0);
  }, [payments]);

  if (loading) {
    return (
      <div className="text-center p-20 font-cairo dark:text-surface flex items-center justify-center h-screen">
        جاري تحميل سجل المصروفات المالي الموحد...
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-background dark:bg-primary font-cairo flex"
      dir="rtl"
    >
      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-xl sm:text-2xl font-black text-primary dark:text-surface">
            المصروفات
          </h1>
          <p className="text-xs sm:text-sm text-secondary dark:text-secondaryLight mt-1">
            إدارة وتتبع جميع المدفوعات والمصاريف المالية للنشاط الصناعي.
          </p>
        </div>

        {/* Categories */}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-8">
          <CategoryCard
            title="رواتب"
            icon={LuWallet}
            onClick={() => setIsSalaryModalOpen(true)}
          />
          <CategoryCard
            title="كهرباء"
            icon={LuZap}
            onClick={() => setIsElectricityModalOpen(true)}
          />
          <CategoryCard
            title="مواد"
            icon={LuBox}
            onClick={() => setIsMaterialsModalOpen(true)}
          />
          <CategoryCard
            title="صيانة"
            icon={LuWrench}
            onClick={() => setIsMaintenanceModalOpen(true)}
          />
        </div>

        {/* Modals */}
        <SalaryModal
          isOpen={isSalaryModalOpen}
          onClose={() => setIsSalaryModalOpen(false)}
          onAddPayment={addPayment}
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
          onClick={() => (window.location.href = '/ar/statistics')}
          className="relative overflow-hidden mb-8 cursor-pointer rounded-[2rem] bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-primary/40 p-6 sm:p-7 shadow-sm hover:shadow-2xl transition-all duration-500 hover:-translate-y-1 group"
        >
          <div className="absolute top-0 left-0 w-40 h-40 bg-primary/10 rounded-full blur-3xl group-hover:scale-150 transition-all duration-700"></div>
          <div className="absolute bottom-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-3xl group-hover:scale-125 transition-all duration-700"></div>

          <div className="relative z-10">
            <div className="flex items-start justify-between mb-6">
              <div>
                <p className="text-secondary text-sm font-medium mb-2">
                  مركز الإحصائيات
                </p>
                <h2 className="text-2xl sm:text-3xl font-black text-primary dark:text-surface leading-tight">
                  تحليل كامل للمصروفات
                </h2>
                <p className="text-secondary text-sm mt-2 max-w-md leading-6">
                  عرض المصروفات اليومية والشهرية والسنوية مع تفاصيل عمليات الدفع
                  والإحصائيات الكاملة.
                </p>
              </div>
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-primary/10 dark:bg-primary/30 flex items-center justify-center text-primary dark:text-primaryLight group-hover:rotate-6 group-hover:scale-110 transition-all duration-500 shadow-lg">
                <FaMoneyBillWave size={34} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
              <div className="rounded-2xl bg-background dark:bg-primary/40 p-4 border border-secondaryLighter dark:border-primary/30">
                <p className="text-xs text-secondary mb-1">إجمالي المصروفات</p>
                <h3 className="text-xl font-black text-primary dark:text-surface">
                  {totalPayments.toLocaleString()}
                </h3>
                <span className="text-xs text-secondary">ليرة سورية</span>
              </div>

              <div className="rounded-2xl bg-background dark:bg-primary/40 p-4 border border-secondaryLighter dark:border-primary/30">
                <p className="text-xs text-secondary mb-1">عمليات الدفع</p>
                <h3 className="text-xl font-black text-primary dark:text-surface">
                  {payments.length}
                </h3>
                <span className="text-xs text-secondary">عملية مسجلة</span>
              </div>

              <div className="rounded-2xl bg-background dark:bg-primary/40 p-4 border border-secondaryLighter dark:border-primary/30 col-span-2 sm:col-span-1">
                <p className="text-xs text-secondary mb-1">أنواع المصروفات</p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="px-2 py-1 rounded-lg bg-blue-500/10 text-blue-500 text-xs font-bold">
                    كهرباء
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-orange-500/10 text-orange-500 text-xs font-bold">
                    مواد
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-green-500/10 text-green-500 text-xs font-bold">
                    رواتب
                  </span>
                  <span className="px-2 py-1 rounded-lg bg-red-500/10 text-red-500 text-xs font-bold">
                    صيانة
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-5 border-t border-secondaryLighter dark:border-primary/30">
              <div>
                <p className="text-sm font-bold text-primary dark:text-surface">
                  اضغط لعرض الإحصائيات الكاملة
                </p>
                <p className="text-xs text-secondary mt-1">
                  رسوم بيانية وتحليلات تفصيلية
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center group-hover:translate-x-[-5px] transition-transform duration-300">
                →
              </div>
            </div>
          </div>
        </div>

        {/* Table */}
        <section>
          <div className="flex items-center gap-2 mb-4 text-primary dark:text-surface">
            <LuHistory />
            <h2 className="font-bold text-lg ">سجل المدفوعات</h2>
          </div>

          <div className="bg-surface dark:bg-primaryDark text-primary dark:text-surface rounded-2xl border overflow-x-auto shadow-sm">
            <table className="w-full text-right min-w-[600px]">
              <thead>
                <tr>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">الفئة</th>
                  <th className="p-3 text-center">المبلغ</th>
                  <th className="p-3 text-center">الوصف</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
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
                        <span>{payment.title}</span>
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
                          title="تعديل"
                          onClick={() => {
                            setEditingPayment(payment);
                            setIsEditOpen(true);
                          }}
                        >
                          <LuPencil className="text-lg" />
                        </button>
                        <button
                          className="w-9 h-9 flex cursor-pointer items-center justify-center rounded-full text-red-500 hover:text-white hover:bg-red-500 transition-all duration-200 hover:scale-110 active:scale-95"
                          title="حذف"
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
