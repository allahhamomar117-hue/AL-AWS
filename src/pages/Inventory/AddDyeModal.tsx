import React, { useState } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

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
  const { t } = useLang();

  // 1️⃣ حساب الصبغة النشطة حالياً بطريقة ذكية وآمنة فوراً أثناء الـ Render بدلاً من الـ useEffect 🚀
  const currentDyeName = selectedDye || availableDyes[0]?.name || '';

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!currentDyeName) {
      setError(t('inventory.withdraw_dye_modal.err_choose'));
      return;
    }

    if (!withdrawAmount || Number(withdrawAmount) <= 0) {
      setError(t('inventory.withdraw_dye_modal.err_amount'));
      return;
    }

    // التحقق من أن الكمية المسحوبة متوفرة بالمخزن (مقارنة أرقام صافية)
    const targetDye = availableDyes.find((d) => d.name === currentDyeName);
    const availableAmount = targetDye ? targetDye.amount : 0;

    if (Number(withdrawAmount) > availableAmount) {
      setError(t('inventory.withdraw_dye_modal.err_stock', { amount: availableAmount }));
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
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('inventory.withdraw_dye_modal.title')}
      size="sm"
    >
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">

          {/* Dropdown اختيار الصبغة */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              {t('inventory.withdraw_dye_modal.choose_label')}
            </label>
            <select
              value={currentDyeName} // ربط القيمة بالمتغير الديناميكي الآمن
              onChange={(e) => setSelectedDye(e.target.value)}
              className="w-full p-3 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 text-primary dark:text-surface cursor-pointer"
            >
              {availableDyes.map((dye, index) => (
                <option key={index} value={dye.name} className="bg-surface dark:bg-primaryDark">
                  {dye.name} {t('inventory.withdraw_dye_modal.available_hint', { amount: dye.amount })}
                </option>
              ))}
            </select>
          </div>

          {/* تحديد كمية السحب */}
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
              {t('inventory.withdraw_dye_modal.confirm')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-secondaryLighter dark:bg-primary border border-secondaryLighter text-secondary dark:text-secondaryLight py-3 rounded-xl font-bold text-sm cursor-pointer hover:bg-secondaryLighter/80"
            >
              {t('common.cancel')}
            </button>
          </div>

        </form>
    </ResponsiveModal>
  );
};

export default AddDyeModal;