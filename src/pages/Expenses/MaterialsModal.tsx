import React, { useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { HexColorPicker } from 'react-colorful';
import FinancialAmountInput from '../../shared/components/FinancialAmountInput';
import { useFinancialAmount } from '../../shared/components/financialAmountUtils';
import {
  LuBox,
  LuCircleCheck,
  LuPackageSearch,
  LuTruck,
  LuWeight,
  LuCalendar,
  LuPalette,
} from 'react-icons/lu';

interface ModalProps {
  isOpen: boolean;
  // تم تحديث الـ Props لاستقبال حقل الكمية وتغيير المسميات لتطابق جدول المصروفات
  onAddPayment: (
    title: string, // اسم المادة (لتتم المزامنة بها في المستودع)
    amount: string, // المبلغ المالي
    type: string, // الوصف والتفاصيل
    initial: string, // نوع الفئة (RawMaterial أو Dye)
    date?: string, // التاريخ
    color?: string, // اللون الرمزي
    quantity?: number, // الكمية الممررة للمستودع
    supplierName?: string,
    purchaseInvoiceNumber?: string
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

const MaterialsModal: React.FC<ModalProps> = ({ isOpen, onAddPayment }) => {
  const { t, tr } = useLang();
  const financialAmount = useFinancialAmount();
  const [type, setType] = useState('');
  const [material, setMaterial] = useState('');
  const [quantity, setQuantity] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [purchaseInvoiceNumber, setPurchaseInvoiceNumber] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [showPicker, setShowPicker] = useState(false);
  const [date, setDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!material.trim() || !financialAmount.usdAmount || !quantity || !type)
      return;

    // 1. بناء الوصف الذي سيظهر في جدول المصروفات
    const finalDescription =
      type === 'dye'
        ? `${tr('شراء صباغ', 'Dye purchase')} - ${material.trim()} (${quantity} ${tr('كغ', 'kg')})`
        : `${tr('شراء مواد أولية', 'Raw material purchase')} - ${material.trim()} (${quantity} ${tr('كغ', 'kg')})`;

    // 2. تحديد المعرّف الفريد للأيقونة (RawMaterial للمواد و Dye للصبغات)
    const initialCategory = type === 'dye' ? 'Dye' : 'RawMaterial';

    // 3. تمرير البيانات كاملة إلى الدالة المحدثة في Expenses
    // نمرر حقل اسم المادة (material) كمعامل أول ليتم البحث عنه في المستودع ومطابقته بدقة
    setSaving(true);
    try {
      const saved = await onAddPayment(
        material.trim(),
        String(financialAmount.usdAmount),
        finalDescription,
        initialCategory,
        date,
        color,
        Number(quantity),
        supplierName.trim(),
        purchaseInvoiceNumber.trim()
      );
      if (!saved) return;

      setType('');
      setMaterial('');
      setQuantity('');
      setSupplierName('');
      setPurchaseInvoiceNumber('');
      financialAmount.setAmount('');
      financialAmount.setCurrency('$');
      setColor('#3b82f6');
      setShowPicker(false);
      setDate(new Date().toISOString().split('T')[0]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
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
      </div>

      <div className="space-y-4 p-4">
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

        <label className="block space-y-2 text-sm font-bold text-secondary">
          {tr('المصدر / المورد', 'Source / supplier')}{' '}
          <span className="font-normal text-slate-400">
            ({tr('اختياري', 'optional')})
          </span>
          <input
            value={supplierName}
            onChange={(event) => setSupplierName(event.target.value)}
            placeholder={tr('مثال: شركة الأوائل', 'e.g. supplier name')}
            className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm font-normal dark:bg-primary dark:text-surface"
          />
        </label>

        <label className="block space-y-2 text-sm font-bold text-secondary">
          {tr('رقم فاتورة الشراء', 'Purchase invoice number')}{' '}
          <span className="font-normal text-slate-400">
            ({tr('اختياري', 'optional')})
          </span>
          <input
            value={purchaseInvoiceNumber}
            onChange={(event) => setPurchaseInvoiceNumber(event.target.value)}
            placeholder={tr('مثال: INV-104', 'e.g. INV-104')}
            className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm font-normal dark:bg-primary dark:text-surface"
          />
        </label>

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
        <FinancialAmountInput
          label={t('expenses.materials_modal.total_cost')}
          amount={financialAmount.amount}
          onAmountChange={financialAmount.setAmount}
          currency={financialAmount.currency}
          exchangeRate={financialAmount.exchangeRate}
          onCurrencyChange={financialAmount.setCurrency}
          onExchangeRateChange={financialAmount.setExchangeRate}
          amountClassName="rounded-xl dark:border-secondary/20 dark:bg-primary dark:text-surface"
        />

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
      <div className="border-t p-4 dark:border-secondary/10">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={saving}
          className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-bold text-white transition-colors hover:bg-brand/90 disabled:opacity-50"
        >
          <LuCircleCheck size={16} />
          {saving ? 'جارٍ الحفظ...' : t('expenses.materials_modal.confirm')}
        </button>
      </div>
    </section>
  );
};

export default MaterialsModal;
