import React, { useState, useEffect } from 'react';
import { LuX, LuSave } from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient'; // استدعاء عميل سوبابيز المشترك

interface EditInvoiceItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceData: {
    id: string;
    invoiceNumber: number;
    client: string;
    amount: number;
    date: string;
  } | null;
  onSave: (id: string, updatedData: { client: string; amount: number; date: string }) => Promise<void>;
}

// واجهة لتمثيل هيكلية بيانات العميل القادم من الداتابيز
interface DatabaseCustomer {
  id: string;
  name: string;
  location: string | null;
}

const EditInvoiceItemModal: React.FC<EditInvoiceItemModalProps> = ({
  isOpen,
  onClose,
  invoiceData,
  onSave,
}) => {
  const [client, setClient] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [date, setDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // حالة تخزين العملاء القادمين من الداتابيز وحالة التحميل
  const [dbCustomers, setDbCustomers] = useState<DatabaseCustomer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState<boolean>(false);

  // 1. جلب العملاء حياً من جدول customers عند فتح المودال
  useEffect(() => {
    const fetchCustomers = async () => {
      if (!isOpen) return;
      setLoadingCustomers(true);
      try {
        const { data, error } = await supabase
          .from('customers')
          .select('id, name, location')
          .order('name', { ascending: true });

        if (!error && data) {
          setDbCustomers(data);
        } else {
          console.error('Error fetching customers from Supabase:', error);
        }
      } catch (err) {
        console.error('Unexpected error:', err);
      }
      setLoadingCustomers(false);
    };

    fetchCustomers();
  }, [isOpen]);

  // 2. تحديث الحقول فور فتح المودال ببيانات الفاتورة المختارة للاتساق
  useEffect(() => {
    if (invoiceData) {
      setClient(invoiceData.client);
      setAmount(invoiceData.amount);
      setDate(invoiceData.date || '');
    }
  }, [invoiceData, isOpen]);

  if (!isOpen || !invoiceData) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSave(invoiceData.id, { client, amount, date });
      onClose();
    } catch (err) {
      console.error('Error updating invoice:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center font-cairo" dir="rtl">
      {/* الخلفية المظلمة */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* نافذة البوب آب */}
      <div className="bg-white dark:bg-primaryDark w-full max-w-md rounded-2xl shadow-xl border border-gray-100 dark:border-primary/30 p-6 relative z-10 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center border-b border-gray-100 dark:border-primary/10 pb-3 mb-4">
          <h3 className="text-base font-black text-[#06372b] dark:text-surface">
            تعديل الفاتورة <span className="font-mono text-xs text-gray-500">#{invoiceData.invoiceNumber}</span>
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:bg-gray-50 dark:hover:bg-primary transition cursor-pointer">
            <LuX className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* حقل اختيار العميل المربوط بالـ API */}
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-secondaryLight mb-1.5">اسم العميل / الشركة *</label>
            <select
              required
              value={client}
              onChange={(e) => setClient(e.target.value)}
              className="w-full text-xs p-3 border border-secondaryLight dark:border-primary/40 rounded-xl bg-gray-50 dark:bg-primary text-gray-900 dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition font-medium"
            >
              {loadingCustomers ? (
                <option value="">جاري تحميل قائمة الزبائن...</option>
              ) : (
                <>
                  <option value="" disabled>-- اختر من زبائن المعمل --</option>
                  {dbCustomers.map((c) => (
                    // نستخدم الاسم كـ value ليتوافق مع حقل client_name النصي المخزن بالفاتورة
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>

          {/* حقل تعديل التاريخ */}
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-secondaryLight mb-1.5">تاريخ الفاتورة *</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full text-xs p-3 border border-secondaryLight dark:border-primary/40 rounded-xl bg-gray-50 dark:bg-primary text-gray-900 dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition font-medium"
            />
          </div>

          {/* حقل المبلغ الإجمالي */}
          <div>
            <label className="block text-xs font-bold text-gray-700 dark:text-secondaryLight mb-1.5">المبلغ الإجمالي ($) *</label>
            <input
              type="number"
              step="0.01"
              required
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full text-xs p-3 border border-secondaryLight dark:border-primary/40 rounded-xl bg-gray-50 dark:bg-primary text-gray-900 dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition font-mono font-bold"
            />
          </div>

          {/* أزرار التحكم */}
          <div className="flex justify-end gap-2 border-t border-gray-100 dark:border-primary/10 pt-4 mt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-primary/40 text-xs font-bold text-gray-500 dark:text-secondaryLight hover:bg-gray-50 dark:hover:bg-primary/50 transition cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting || loadingCustomers}
              className="px-4 py-2.5 rounded-xl bg-[#06372b] dark:bg-primaryLight text-white dark:text-primaryDark text-xs font-bold flex items-center gap-1.5 hover:opacity-90 transition disabled:opacity-50 cursor-pointer"
            >
              <LuSave className="w-4 h-4" />
              <span>{isSubmitting ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditInvoiceItemModal;