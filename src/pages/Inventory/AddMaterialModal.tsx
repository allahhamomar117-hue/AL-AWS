import React, { useState } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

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
  const { t } = useLang();

  // 3️⃣ حساب القيمة الفعلية للمادة المحددة حالياً (إما التي اختارها المستخدم أو أول مادة بالقائمة تلقائياً)
  const currentMaterial = selectedMaterial || uniqueMaterialNames[0] || '';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!currentMaterial) {
      setError(t('inventory.withdraw_material_modal.err_choose'));
      return;
    }

    if (!withdrawAmount || Number(withdrawAmount) <= 0) {
      setError(t('inventory.withdraw_material_modal.err_amount'));
      return;
    }

    // إيجاد إجمالي الكمية المتوفرة بناءً على المادة النشطة حالياً
    const currentStock = availableMaterials
      .filter((m) => m.name === currentMaterial)
      .reduce((acc, curr) => acc + curr.amount, 0);

    if (Number(withdrawAmount) > currentStock) {
      setError(t('inventory.withdraw_material_modal.err_stock', { stock: currentStock }));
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
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('inventory.withdraw_material_modal.title')}
      size="sm"
    >
        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Dropdown لـ اختيار المادة */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              {t('inventory.withdraw_material_modal.choose_label')}
            </label>
            <select
              value={currentMaterial} // نربط القيمة بالمتغير الديناميكي الذكي
              onChange={(e) => setSelectedMaterial(e.target.value)}
              className="w-full p-3 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 text-primary dark:text-surface cursor-pointer"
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
              {t('inventory.withdraw_material_modal.amount_label')}
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                placeholder={t('inventory.withdraw_material_modal.amount_placeholder')}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                className="w-full p-3 pe-28 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 text-primary dark:text-surface"
              />
              <span className="absolute end-4 text-sm font-bold text-secondary dark:text-secondaryLight pointer-events-none">
                {t('inventory.kg')}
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
              {t('inventory.withdraw_material_modal.confirm')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-secondaryLighter dark:bg-primary border border-secondaryLighter text-secondary dark:text-secondaryLight py-3 rounded-xl font-bold text-sm cursor-pointer hover:bg-secondaryLighter/80 dark:hover:bg-primary/80 active:scale-[0.98] transition-all"
            >
              {t('common.cancel')}
            </button>
          </div>

        </form>
    </ResponsiveModal>
  );
};

export default AddMaterialModal;