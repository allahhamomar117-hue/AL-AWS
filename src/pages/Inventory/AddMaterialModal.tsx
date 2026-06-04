import React, { useState } from 'react';
import { LuCircleMinus, LuX } from 'react-icons/lu';

// استيراد الـ Interface كـ type متوافق مع الإعدادات
import type { MaterialItem } from './useInventory';

interface AddMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableMaterials: MaterialItem[]; 
  onSave: (withdrawnItem: { name: string; amount: number }) => void;
}

const AddMaterialModal: React.FC<AddMaterialModalProps> = ({
  isOpen,
  onClose,
  availableMaterials = [], // تعيين قيمة افتراضية هنا كأمان إضافي
  onSave,
}) => {
  // حماية إضافية: تأكد أن availableMaterials هي مصفوفة فعلاً قبل المعالجة
  const materialsArray = Array.isArray(availableMaterials) ? availableMaterials : [];

  const uniqueMaterialNames = Array.from(
    new Set(materialsArray.map((m) => m.name)) // هكذا لن يظهر الخطأ أبداً
  );

  // 2️⃣ تعيين أول مادة كقيمة افتراضية مباشرةً في الـ State بدون useEffect 🚀
  const [selectedMaterial, setSelectedMaterial] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [error, setError] = useState('');

  // 3️⃣ حساب القيمة الفعلية للمادة المحددة حالياً (إما التي اختارها المستخدم أو أول مادة بالقائمة تلقائياً)
  const currentMaterial = selectedMaterial || uniqueMaterialNames[0] || '';

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!currentMaterial) {
      setError('الرجاء اختيار المادة المراد سحبها');
      return;
    }

    if (!withdrawAmount || Number(withdrawAmount) <= 0) {
      setError('الرجاء إدخال كمية سحب صالحة أكبر من الصفر');
      return;
    }

    // إيجاد إجمالي الكمية المتوفرة بناءً على المادة النشطة حالياً
    const currentStock = availableMaterials
      .filter((m) => m.name === currentMaterial)
      .reduce((acc, curr) => acc + curr.amount, 0);

    if (Number(withdrawAmount) > currentStock) {
      setError(`الكمية المطلوبة أكبر من المتوفر في المخزن! (المتاح حالياً: ${currentStock} كغ)`);
      return;
    }

    // إرسال البيانات للأب
    onSave({
      name: currentMaterial,
      amount: Number(withdrawAmount),
    });

    // إعادة تعيين الحقول وإغلاق المودال
    setSelectedMaterial('');
    setWithdrawAmount('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" dir="rtl">
      <div className="bg-surface dark:bg-primaryDark w-full max-w-md rounded-2xl shadow-2xl border border-secondaryLighter/80 overflow-hidden transform transition-all duration-300 scale-100 font-cairo">
        
        {/* Header */}
        <div className="flex justify-between items-center bg-error/10 dark:bg-error/5 p-4 border-b border-secondaryLighter/40">
          <div className="flex items-center gap-2 text-error">
            <LuCircleMinus className="w-5 h-5" />
            <h3 className="font-bold text-lg">إذن سحب مواد أولية</h3>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="text-secondary hover:text-primary dark:hover:text-surface p-1 rounded-lg hover:bg-secondaryLighter/50 dark:hover:bg-primary/50 transition cursor-pointer"
          >
            <LuX className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          
          {/* Dropdown لـ اختيار المادة */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              اختر المادة المراد سحبها:
            </label>
            <select
              value={currentMaterial} // نربط القيمة بالمتغير الديناميكي الذكي
              onChange={(e) => setSelectedMaterial(e.target.value)}
              className="w-full p-3 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-error text-primary dark:text-surface cursor-pointer"
            >
              {uniqueMaterialNames.map((name, index) => (
                <option key={index} value={name} className="bg-surface dark:bg-primaryDark">
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* Input لتحديد الكمية بالكيلو */}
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

          {/* رسالة الخطأ إن وجدت */}
          {error && (
            <div className="text-xs font-bold text-error bg-error/10 p-3 rounded-xl border border-error/20">
              ⚠️ {error}
            </div>
          )}

          {/* Actions Buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 bg-error text-surface py-3 rounded-xl font-bold text-sm cursor-pointer hover:bg-error/90 active:scale-[0.98] transition-all duration-200 shadow-md shadow-error/10"
            >
              تأكيد عملية السحب
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-secondaryLighter dark:bg-primary border border-secondaryLighter text-secondary dark:text-secondaryLight py-3 rounded-xl font-bold text-sm cursor-pointer hover:bg-secondaryLighter/80 dark:hover:bg-primary/80 active:scale-[0.98] transition-all"
            >
              إلغاء
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};

export default AddMaterialModal;