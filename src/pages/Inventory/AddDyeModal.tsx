import React, { useState } from 'react';
import { LuCircleMinus, LuX } from 'react-icons/lu';

// استيراد الـ Interface الموحد كـ type لحل مشكلة الـ compiler
import type { DyeItem } from './useInventory';

interface AddDyeModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableDyes: DyeItem[];
  onSave: (withdrawnDye: { name: string; amount: number }) => void; // الحقل كموجب رقمي صافي
}

const AddDyeModal: React.FC<AddDyeModalProps> = ({
  isOpen,
  onClose,
  availableDyes,
  onSave,
}) => {
  const [selectedDye, setSelectedDye] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [error, setError] = useState('');

  // 1️⃣ حساب الصبغة النشطة حالياً بطريقة ذكية وآمنة فوراً أثناء الـ Render بدلاً من الـ useEffect 🚀
  const currentDyeName = selectedDye || availableDyes[0]?.name || '';

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!currentDyeName) {
      setError('الرجاء اختيار نوع الصباغ');
      return;
    }

    if (!withdrawAmount || Number(withdrawAmount) <= 0) {
      setError('الرجاء إدخال كمية صالحة أكبر من الصفر');
      return;
    }

    // التحقق من أن الكمية المسحوبة متوفرة بالمخزن (مقارنة أرقام صافية)
    const targetDye = availableDyes.find((d) => d.name === currentDyeName);
    const availableAmount = targetDye ? targetDye.amount : 0;

    if (Number(withdrawAmount) > availableAmount) {
      setError(`الكمية المطلوبة أكبر من المتوفر! المتاح من هذا الصباغ حالياً هو: ${availableAmount} كغ`);
      return;
    }

    // إرسال البيانات بالأرقام الصافية للأب لتروح فوراً لـ Supabase
    onSave({
      name: currentDyeName,
      amount: Number(withdrawAmount),
    });

    // إعادة تعيين الحقول وإغلاق المودال
    setSelectedDye('');
    setWithdrawAmount('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" dir="rtl">
      <div className="bg-surface dark:bg-primaryDark w-full max-w-md rounded-2xl shadow-2xl border border-secondaryLighter/80 overflow-hidden font-cairo">
        
        {/* Header */}
        <div className="flex justify-between items-center bg-error/10 dark:bg-error/5 p-4 border-b border-secondaryLighter/40">
          <div className="flex items-center gap-2 text-error">
            <LuCircleMinus className="w-5 h-5" />
            <h3 className="font-bold text-lg">إذن سحب أصباغ ومواد تلوين</h3>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="text-secondary hover:text-primary dark:hover:text-surface p-1 rounded-lg hover:bg-secondaryLighter/50 dark:hover:bg-primary/50 transition cursor-pointer"
          >
            <LuX className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          
          {/* Dropdown اختيار الصبغة */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              اختر لون الصباغ المراد سحبه:
            </label>
            <select
              value={currentDyeName} // ربط القيمة بالمتغير الديناميكي الآمن
              onChange={(e) => setSelectedDye(e.target.value)}
              className="w-full p-3 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-error text-primary dark:text-surface cursor-pointer"
            >
              {availableDyes.map((dye, index) => (
                <option key={index} value={dye.name} className="bg-surface dark:bg-primaryDark">
                  {dye.name} (المتاح: {dye.amount} كغ)
                </option>
              ))}
            </select>
          </div>

          {/* تحديد كمية السحب */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              كم كيلو بدك تسحب؟
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                placeholder="أدخل الوزن المطلوب"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="w-full p-3 pl-12 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-error text-primary dark:text-surface"
              />
              <span className="absolute left-4 text-sm font-bold text-secondary dark:text-secondaryLight pointer-events-none">
                كيلو جرام (kg)
              </span>
            </div>
          </div>

          {error && (
            <div className="text-xs font-bold text-error bg-error/10 p-3 rounded-xl border border-error/20">
              ⚠️ {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 bg-error text-surface py-3 rounded-xl font-bold text-sm cursor-pointer hover:bg-error/90 active:scale-[0.98] transition-all duration-200 shadow-md shadow-error/10"
            >
              تأكيد سحب الصباغ
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-secondaryLighter dark:bg-primary border border-secondaryLighter text-secondary dark:text-secondaryLight py-3 rounded-xl font-bold text-sm cursor-pointer hover:bg-secondaryLighter/80"
            >
              إلغاء
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};

export default AddDyeModal;