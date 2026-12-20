import React, { useEffect, useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { LuX, LuCircleCheck } from 'react-icons/lu';

// 🌟 تم تعديل النوع هنا ليتطابق مع صفحة المصاريف
interface PaymentRow {
  id: string;
  date: string;
  type: string;
  title: string;
  amount: string;
  initial: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  payment: PaymentRow | null;
  onSave: (payment: PaymentRow) => void;
  currencySymbol: string;
}

// 🌟 تم تعديل القيمة الافتراضية للـ id لتكون نص فارغ
const emptyPayment: PaymentRow = {
  id: '',
  date: '',
  type: '',
  title: '',
  amount: '',
  initial: '',
};

const EditPaymentModal: React.FC<Props> = ({
  isOpen,
  onClose,
  payment,
  onSave,
  currencySymbol,
}) => {
  const { t } = useLang();
  const [formData, setFormData] = useState<PaymentRow>(emptyPayment);

  // تحميل بيانات الدفعة عند فتح المودال
  useEffect(() => {
    if (!payment || !isOpen) return;

    const timer = window.setTimeout(() => {
      setFormData({ ...payment });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [payment, isOpen]);

  // إغلاق المودال إذا ما في بيانات
  if (!isOpen || !payment) return null;

  // حفظ التعديل
  const handleSave = () => {
    onSave(formData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className="
          w-full max-w-md
          bg-white dark:bg-primaryDark
          rounded-3xl
          border border-secondaryLighter dark:border-primary/30
          shadow-2xl
          p-6
        "
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-black text-primary dark:text-surface">
              {t('expenses.edit_payment_title')}
            </h2>

            <p className="text-sm text-secondary mt-1">
              {t('expenses.edit_modal.subtitle')}
            </p>
          </div>

          <button
            onClick={onClose}
            className="
              w-10 h-10 rounded-full
              flex items-center justify-center
              text-secondary
              hover:bg-gray-100 dark:hover:bg-primary
              transition-all duration-200 cursor-pointer    
            "
          >
            <LuX size={20} />
          </button>
        </div>

        {/* Inputs */}
        <div className="space-y-4">
          {/* الفئة */}
          <div>
            <label className="block mb-2 text-sm font-bold">
              {t('expenses.edit_modal.category')}
            </label>

            <input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  title: e.target.value,
                })
              }
              placeholder={t('expenses.edit_modal.category_placeholder')}
              className="
                w-full h-12 px-4
                rounded-2xl border
                bg-transparent
                focus:outline-none
                focus:ring-2 focus:ring-primary
                transition-all
              "
            />
          </div>

          {/* المبلغ */}
          <div>
            <label className="block mb-2 text-sm font-bold">
              {t('expenses.edit_modal.amount')} ({currencySymbol})
            </label>

            <input
              type="number"
              value={formData.amount}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  amount: e.target.value,
                })
              }
              placeholder="0"
              className="
                w-full h-12 px-4
                rounded-2xl border
                bg-transparent
                focus:outline-none
                focus:ring-2 focus:ring-primary
                transition-all
              "
            />
          </div>

          {/* الوصف */}
          <div>
            <label className="block mb-2 text-sm font-bold">
              {t('expenses.edit_modal.description')}
            </label>

            <input
              type="text"
              value={formData.type}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  type: e.target.value,
                })
              }
              placeholder={t('expenses.edit_modal.desc_placeholder')}
              className="
                w-full h-12 px-4
                rounded-2xl border
                bg-transparent
                focus:outline-none
                focus:ring-2 focus:ring-primary
                transition-all
              "
            />
          </div>

          {/* التاريخ */}
          <div>
            <label className="block mb-2 text-sm font-bold">
              {t('expenses.edit_modal.date')}
            </label>

            <input
              type="date"
              value={formData.date}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  date: e.target.value,
                })
              }
              className="
                w-full h-12 px-4
                rounded-2xl border
                bg-transparent
                focus:outline-none
                focus:ring-2 focus:ring-primary
                transition-all
              "
            />
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-3 mt-8">
          {/* Cancel */}
          <button
            onClick={onClose}
            className="
              flex-1 h-12 rounded-2xl
              border
              font-bold
              hover:bg-gray-100 dark:hover:bg-primary
              transition-all duration-200 cursor-pointer
            "
          >
            {t('common.cancel')}
          </button>

          {/* Save */}
          <button
            onClick={handleSave}
            className="
              flex-1 h-12 rounded-2xl
              bg-primary text-white
              font-bold
              flex items-center justify-center gap-2
              hover:opacity-90
              transition-all duration-200
              hover:scale-[1.02]
              active:scale-95 cursor-pointer
            "
          >
            <LuCircleCheck size={18} />
            {t('common.save')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EditPaymentModal;
