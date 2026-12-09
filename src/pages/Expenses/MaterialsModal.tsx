import React, { useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/TenantContext';
import { HexColorPicker } from 'react-colorful';
import {
  LuBox,
  LuX,
  LuCircleCheck,
  LuPackageSearch,
  LuTruck,
  LuWeight,
  LuBanknote,
  LuCalendar,
  LuPalette,
} from 'react-icons/lu';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  // تم تحديث الـ Props لاستقبال حقل الكمية وتغيير المسميات لتطابق جدول المصروفات
  onAddPayment: (
    title: string, // اسم المادة (لتتم المزامنة بها في المستودع)
    amount: string, // المبلغ المالي
    type: string, // الوصف والتفاصيل
    initial: string, // نوع الفئة (RawMaterial أو Dye)
    date?: string, // التاريخ
    color?: string, // اللون الرمزي
    quantity?: number // الكمية الممررة للمستودع 🌟 (الإضافة الجديدة)
  ) => Promise<boolean>;
}

const presetColors = [
  '#ff0000',
  '#0062ff',
  '#01ff00',
  '#fffa2c',
  '#a855f7',
  '#FFA500',
];

const MaterialsModal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  onAddPayment,
}) => {
  const { t } = useLang();
  const { appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [type, setType] = useState('');
  const [material, setMaterial] = useState('');
  const [quantity, setQuantity] = useState('');
  const [amount, setAmount] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [showPicker, setShowPicker] = useState(false);
  const [date, setDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!material || !amount || !quantity || !type) return;

    // 1. بناء الوصف الذي سيظهر في جدول المصروفات
    const finalDescription =
      type === 'dye'
        ? `شراء صباغ - ${material} (${quantity} كغ)`
        : `شراء مواد أولية - ${material} (${quantity} كغ)`;

    // 2. تحديد المعرّف الفريد للأيقونة (RawMaterial للمواد و Dye للصبغات)
    const initialCategory = type === 'dye' ? 'Dye' : 'RawMaterial';

    // 3. تمرير البيانات كاملة إلى الدالة المحدثة في Expenses
    // نمرر حقل اسم المادة (material) كمعامل أول ليتم البحث عنه في المستودع ومطابقته بدقة
    setSaving(true);
    try {
      const saved = await onAddPayment(
        material,
        amount,
        finalDescription,
        initialCategory,
        date,
        color,
        Number(quantity)
      );
      if (!saved) return;

      setType('');
      setMaterial('');
      setQuantity('');
      setAmount('');
      setColor('#3b82f6');
      setShowPicker(false);
      setDate(new Date().toISOString().split('T')[0]);

      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* الخلفية */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={saving ? undefined : onClose}
      />

      {/* المودال */}
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-secondaryLighter bg-surface shadow-2xl dark:border-secondary/20 dark:bg-primaryDark">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-secondaryLighter/40 bg-primaryLight/5 p-4 dark:border-secondary/10">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primaryLight/15 text-primaryLight">
              <LuBox size={18} />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-primary dark:text-surface">
                {t('expenses.materials_modal.title')}
              </h3>
              <p className="text-[11px] text-secondary dark:text-secondaryLight">
                {t('expenses.materials_modal.subtitle')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            disabled={saving}
            className="rounded-full p-2 cursor-pointer text-secondary hover:bg-error/10 hover:text-error"
          >
            <LuX size={18} />
          </button>
        </div>

        {/* Body + SCROLL */}
        <div className="max-h-[70vh] overflow-y-auto space-y-4 p-4">
          {/* نوع المادة */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary">
              <div className="p-1.5 rounded-lg bg-primaryLight/10 text-primaryLight">
                <LuPackageSearch size={14} />
              </div>
              {t('expenses.materials_modal.material_type')}
            </label>

            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm dark:bg-primary dark:text-surface"
            >
              <option value="">{t('expenses.materials.choose_type')}</option>
              <option value="raw">{t('expenses.materials.raw')}</option>
              <option value="dye">{t('expenses.materials.dye')}</option>
            </select>
          </div>

          {/* المادة */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary">
              <div className="p-1.5 rounded-lg bg-primaryLight/10 text-primaryLight">
                <LuTruck size={14} />
              </div>
              {t('expenses.materials_modal.material_name')}
            </label>

            <input
              value={material}
              onChange={(e) => setMaterial(e.target.value)}
              placeholder={t('expenses.materials.name_placeholder')}
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm dark:bg-primary dark:text-surface"
            />
          </div>

          {/* الكمية */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary">
              <div className="p-1.5 rounded-lg bg-primaryLight/10 text-primaryLight">
                <LuWeight size={14} />
              </div>
              {t('expenses.materials_modal.quantity')}
            </label>

            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm dark:bg-primary dark:text-surface"
            />
          </div>

          {/* اللون الرمزي للصباغ */}
          {type === 'dye' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm font-bold text-secondary">
                <div className="p-1.5 rounded-lg bg-primaryLight/10 text-primaryLight">
                  <LuPalette size={14} />
                </div>
                {t('expenses.materials_modal.dye_color')}
              </label>

              <div className="flex flex-wrap gap-2 ">
                {presetColors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-7 h-7 rounded-full border-2 transition cursor-pointer ${
                      color === c
                        ? 'border-primary scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}

                <button
                  type="button"
                  onClick={() => setShowPicker(!showPicker)}
                  className="w-7 h-7 cursor-pointer border rounded-full flex items-center justify-center text-xs dark:text-surface"
                >
                  +
                </button>
              </div>

              {showPicker && (
                <div className="rounded-xl p-2 border bg-background dark:bg-primary">
                  <HexColorPicker color={color} onChange={setColor} />
                  <p className="text-xs mt-2 text-center dark:text-surface">
                    {color}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* المبلغ المالي */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary">
              <div className="p-1.5 rounded-lg bg-primaryLight/10 text-primaryLight">
                <LuBanknote size={14} />
              </div>
              {t('expenses.materials_modal.total_cost')}
            </label>

            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={currencySymbol}
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm dark:bg-primary dark:text-surface"
            />
          </div>

          {/* التاريخ */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary">
              <div className="p-1.5 rounded-lg bg-primaryLight/10 text-primaryLight">
                <LuCalendar size={14} />
              </div>
              {t('common.date')}
            </label>

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm dark:bg-primary dark:text-surface"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 p-4 border-t dark:border-secondary/10">
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="flex-1 cursor-pointer flex items-center justify-center gap-2 rounded-xl bg-primaryLight py-3 text-sm font-bold text-primary hover:opacity-90 transition-all"
          >
            <LuCircleCheck size={16} />
            {saving ? 'جارٍ الحفظ...' : t('expenses.materials_modal.confirm')}
          </button>

          <button
            onClick={onClose}
            disabled={saving}
            className="flex-1 cursor-pointer rounded-xl border py-3 text-sm font-bold dark:text-surface dark:border-secondary/30 hover:bg-gray-50 dark:hover:bg-primary transition-all"
          >
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MaterialsModal;
