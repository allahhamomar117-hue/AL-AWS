import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
  LuClipboardList
} from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient'; // استدعاء عميل سوبابيز المشترك
import AddTransactionPopup from './AddTransactionPopup'; 
import EditCustomerPopup from './EditCustomerPopup';
import type { CustomerEditData } from './EditCustomerPopup';

// --- Types ---
interface Transaction {
  id: string;
  type: 'payment' | 'purchase';
  title: string;
  date: string;
  amount: number;
  status: 'completed' | 'pending';
}

const CustomerDetailsPage: React.FC = () => {
  const { id: customerId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [customerInfo, setCustomerInfo] = useState<CustomerEditData>({
    name: 'جاري التحميل...',
    initials: '..',
    location: '',
    phone: '',
    notes: '',
  });

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isTransactionPopupOpen, setIsTransactionPopupOpen] = useState(false);
  const [isEditPopupOpen, setIsEditPopupOpen] = useState(false);

  // جلب بيانات العميل والعمليات الخاصة به
  const fetchCustomerDetails = async () => {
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
        setCustomerInfo({
          name: customerData.name,
          initials: customerData.initials || customerData.name.substring(0, 2).toUpperCase(),
          location: customerData.location || '',
          phone: customerData.phone || '',
          notes: customerData.notes || '',
        });
      }

      const { data: txData, error: txError } = await supabase
        .from('customer_transactions')
        .select('*')
        .eq('customer_id', customerId)
        .order('date', { ascending: false });

      if (!txError && txData) {
        const mappedTx: Transaction[] = txData.map((t) => ({
          id: t.id,
          type: t.type as 'payment' | 'purchase',
          title: t.title,
          date: t.date,
          amount: Number(t.amount),
          status: t.status as 'completed' | 'pending',
        }));
        setTransactions(mappedTx);
      }
    } catch (err) {
      console.error('Error fetching customer details:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchCustomerDetails();
  }, [customerId]);

  // دالة التعامل مع إضافة عملية جديدة وحفظها بالسيرفر
  const handleAddTransaction = async (newTx: {
    type: 'payment' | 'purchase';
    title: string;
    amount: number;
    date: string;
  }) => {
    if (!customerId) return;

    // الدفعة المالية تنزل كقيمة سالبة والمشتريات موجبة لتوازن الحسابات الإجمالية بالدولار
    const finalAmount = newTx.type === 'payment' ? -Math.abs(newTx.amount) : Math.abs(newTx.amount);

    try {
      // 1. إدخال العملية في جدول العمليات
      const { error: insertError } = await supabase
        .from('customer_transactions')
        .insert([
          {
            customer_id: customerId,
            type: newTx.type,
            title: newTx.title,
            amount: finalAmount,
            date: newTx.date,
            status: 'completed'
          }
        ]);

      if (!insertError) {
        // 2. تحديث الرصيد الحالي وتاريخ الدفعة بداخل جدول العميل الرئيسي
        const newCalculatedBalance = totalBalance + finalAmount;
        await supabase
          .from('customers')
          .update({ 
            balance: newCalculatedBalance,
            last_payment: newTx.date
          })
          .eq('id', customerId);

        // تحديث البيانات حياً بالواجهة
        fetchCustomerDetails();
        setIsTransactionPopupOpen(false);
      }
    } catch (err) {
      console.error('Error adding transaction:', err);
    }
  };

  // الدالة المخصصة لتحديث بيانات معلومات العميل بداخل الداتابيز
  const handleSaveCustomerInfo = async (updatedData: CustomerEditData) => {
    if (!customerId) return;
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

      if (!error) {
        setCustomerInfo(updatedData);
        setIsEditPopupOpen(false);
      }
    } catch (err) {
      console.error('Error updating customer info:', err);
    }
  };

  // الحسابات المالية الديناميكية
  const totalBalance = transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const lastTransactionDate = transactions.length > 0 ? transactions[0].date : 'لا يوجد';

  if (loading) {
    return (
      <div className="text-center p-20 font-cairo text-primary dark:text-surface">
        جاري جلب ملف العميل وسجل الحركات المالية بأمان...
      </div>
    );
  }

  return (
    <div className="p-6 font-cairo bg-background dark:bg-primary min-h-screen text-right" dir="rtl">
      
      {/* العلوية / الهيدر ومعلومات العميل الأساسية */}
      <div className="flex flex-col gap-4 mb-8 bg-surface dark:bg-primaryDark p-6 rounded-2xl shadow-sm">
        <div className="flex justify-between items-center border-b border-secondaryLighter dark:border-primary pb-4">
          <button 
            onClick={() => navigate(-1)} 
            className="text-secondary hover:text-primary transition-colors flex items-center gap-1 text-sm font-bold cursor-pointer"
          >
            <LuArrowRight size={18} /> العودة للعملاء
          </button>
          
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="flex items-center gap-2 justify-end">
                <span className="bg-success/10 text-success text-[10px] font-bold px-2 py-0.5 rounded-full">VIP</span>
                <h1 className="text-xl font-black text-primary dark:text-surface">{customerInfo.name}</h1>
              </div>
              <div className="flex items-center gap-3 mt-1 text-xs text-secondary dark:text-secondaryLight justify-end">
                <span className="flex items-center gap-1"><LuMapPin size={14} /> {customerInfo.location}</span>
                <span className="flex items-center gap-1" dir="ltr">{customerInfo.phone} <LuPhone size={14} /></span>
              </div>
            </div>
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primaryDark to-primary/80 flex items-center justify-center text-surface shadow-md font-bold text-xl border border-secondaryLighter/20 flex-shrink-0">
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
              <span className="font-bold text-primary dark:text-surface ml-1">ملاحظات العميل:</span>
              {customerInfo.notes}
            </div>
          </div>
        )}
      </div>

      {/* كروت الإحصائيات */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="bg-surface dark:bg-primaryDark p-6 rounded-2xl shadow-sm border border-secondaryLighter/20 flex flex-col justify-between h-32">
          <span className="text-xs text-secondary font-bold">الرصيد الإجمالي الحالي</span>
          <h2 className={`text-3xl font-black dir-ltr text-right ${totalBalance < 0 ? 'text-error' : 'text-success'}`}>
            {totalBalance.toLocaleString()} $
          </h2>
        </div>

        <div className="bg-surface dark:bg-primaryDark p-6 rounded-2xl shadow-sm border border-secondaryLighter/20 flex flex-col justify-between h-32">
          <span className="text-xs text-secondary font-bold flex items-center gap-1 justify-end">
            إجمالي العمليات <LuShoppingBag size={14} />
          </span>
          <h2 className="text-3xl font-black text-primary dark:text-surface">
            {transactions.length} <span className="text-sm font-normal text-secondary">عملية</span>
          </h2>
        </div>

        <div className="bg-surface dark:bg-primaryDark p-6 rounded-2xl shadow-sm border border-secondaryLighter/20 flex flex-col justify-between h-32">
          <span className="text-xs text-secondary font-bold flex items-center gap-1 justify-end">
            تاريخ آخر حركة <LuCalendar size={14} />
          </span>
          <h2 className="text-lg font-black text-primary dark:text-surface">
            {lastTransactionDate !== 'لا يوجد' ? new Date(lastTransactionDate).toLocaleDateString('ar-SY') : 'لا يوجد'}
          </h2>
        </div>
      </div>

      {/* أزرار الإجراءات */}
      <div className="grid grid-cols-1 gap-3 mb-8">
        <button 
          onClick={() => setIsTransactionPopupOpen(true)}
          className="w-full bg-[#023326] hover:bg-[#034433] text-surface py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
        >
          <LuCirclePlus size={20} /> إضافة عملية جديدة
        </button>
        
        <button 
          onClick={() => setIsEditPopupOpen(true)}
          className="w-full bg-secondaryLighter/30 hover:bg-secondaryLighter/50 dark:bg-primaryDark text-primary dark:text-surface py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all cursor-pointer border border-secondaryLighter/40"
        >
          <LuFilePenLine size={18} /> تعديل معلومات العميل
        </button>
      </div>

      {/* سجل العمليات */}
      <div className="mb-4 flex justify-between items-center">
        <button className="flex items-center gap-1 text-xs text-secondary font-bold border border-secondaryLighter px-3 py-1.5 rounded-lg bg-surface dark:bg-primaryDark cursor-pointer">
          <LuFilter size={14} /> تصفية
        </button>
        <h3 className="text-lg font-black text-primary dark:text-surface">سجل العمليات</h3>
      </div>

      {/* قائمة العمليات السفلية */}
      <div className="space-y-3">
        {transactions.length === 0 ? (
          <div className="p-8 text-center text-secondary text-sm bg-surface dark:bg-primaryDark rounded-2xl">لا يوجد حركات مسجلة في كشف حساب هذا العميل حالياً.</div>
        ) : (
          transactions.map((tx) => {
            const isPayment = tx.type === 'payment';
            const isPending = tx.status === 'pending';

            return (
              <div
                key={tx.id}
                className="bg-surface dark:bg-primaryDark p-4 rounded-2xl border border-secondaryLighter/20 shadow-sm flex justify-between items-center hover:bg-secondaryLighter/10 transition-colors"
              >
                <div className="text-left">
                  <span className={`font-black text-base dir-ltr block ${isPayment ? 'text-error' : 'text-success'}`}>
                    {isPayment ? '' : '+'}{tx.amount.toLocaleString()} $
                  </span>
                  <div className="mt-1 flex justify-end">
                    {isPending ? (
                      <span className="bg-amber-500/10 text-amber-600 text-[10px] font-bold px-2 py-0.5 rounded-md">
                        قيد الانتظار
                      </span>
                    ) : (
                      <span className="bg-success/10 text-success text-[10px] font-bold px-2 py-0.5 rounded-md">
                        مكتمل
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <h4 className="font-bold text-primary dark:text-surface text-sm">{tx.title}</h4>
                    <span className="text-[11px] text-secondary block mt-0.5">
                      {new Date(tx.date).toLocaleDateString('ar-SY')}
                    </span>
                  </div>
                  
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center border ${
                    isPayment
                      ? 'bg-red-50 text-error border-red-100 dark:bg-red-950/20 dark:border-red-900/30'
                      : 'bg-emerald-50 text-success border-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-900/30'
                  }`}>
                    {isPayment ? (
                      <LuArrowDownLeft size={20} />
                    ) : isPending ? (
                      <LuCalendar size={20} />
                    ) : (
                      <LuArrowUpRight size={20} />
                    )}
                  </div>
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
      />

      {/* بوباب تعديل بيانات العميل المستقل */}
      <EditCustomerPopup
        isOpen={isEditPopupOpen}
        onClose={() => setIsEditPopupOpen(false)}
        currentData={customerInfo}
        onSave={handleSaveCustomerInfo}
      />

    </div>
  );
};

export default CustomerDetailsPage;