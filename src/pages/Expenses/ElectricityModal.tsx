import React, { useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/TenantContext';
import {
  LuZap,
  LuX,
  LuCircleCheck,
  LuBanknote,
  LuCalendar,
} from 'react-icons/lu';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;

  onAddPayment: (
    supplier: string,
    amount: string,
    method: string,
    initial: string
  ) => void;
}

const ElectricityModal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  onAddPayment,
}) => {
  const { t } = useLang();
  const { appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const getCurrentMonth = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  };

  const [amount, setAmount] = useState('');
  const [month, setMonth] = useState(getCurrentMonth());

  if (!isOpen) return null;

  // 🔥 إعادة تهيئة القيم عند فتح المودال (آمن 100%)
  const resetForm = () => {
    setAmount('');
    setMonth(getCurrentMonth());
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = () => {
    if (!amount || !month) return;

    onAddPayment('فاتورة كهرباء', amount, 'كهرباء - ' + month, 'Electricity');

    resetForm();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* الخلفية */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* المودال */}
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-secondaryLighter bg-surface shadow-2xl dark:border-secondary/20 dark:bg-primaryDark animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-secondaryLighter/40 bg-warning/5 p-4 dark:border-secondary/10">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-warning/15 text-warning shadow-sm">
              <LuZap size={18} />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-primary dark:text-surface">
                {t('expenses.electricity_modal.title')}
              </h3>
              <p className="text-[11px] text-secondary dark:text-secondaryLight">
                {t('expenses.electricity_modal.subtitle')}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="rounded-full p-2 cursor-pointer text-secondary transition-all hover:bg-error/10 hover:text-error dark:text-secondaryLight"
          >
            <LuX size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4">
          {/* قيمة الفاتورة */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary dark:text-secondaryLight">
              <div className="rounded-lg bg-warning/10 p-1.5 text-warning">
                <LuBanknote size={14} />
              </div>
              {t('expenses.electricity_modal.amount')}
            </label>
                <input
                type="number"
                 placeholder={currencySymbol}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm font-bold text-primary outline-none transition focus:ring-2 focus:ring-warning/30 dark:border-secondary/20 dark:bg-primary dark:text-surface"
              />
           
          </div>

          {/* الشهر */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary dark:text-secondaryLight">
              <div className="rounded-lg bg-warning/10 p-1.5 text-warning">
                <LuCalendar size={14} />
              </div>
              {t('expenses.electricity_modal.for_month')}
            </label>

            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm text-primary outline-none transition focus:ring-2 focus:ring-warning/30 dark:border-secondary/20 dark:bg-primary dark:text-surface"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 p-4 pt-1">
          <button
            className="flex flex-[2] items-center cursor-pointer justify-center gap-2 rounded-xl bg-primaryLight py-3 text-sm font-bold text-primary transition-all hover:scale-[0.98] hover:bg-primaryLight/90 active:scale-95"
            onClick={handleSubmit}
          >
            <LuCircleCheck size={17} />
            {t('expenses.electricity_modal.confirm')}
          </button>

          <button
            onClick={handleClose}
            className="flex-1 rounded-xl border cursor-pointer border-secondaryLighter py-3 text-sm font-bold text-secondary transition hover:bg-background dark:border-secondary/20 dark:text-secondaryLight dark:hover:bg-primary"
          >
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ElectricityModal;
