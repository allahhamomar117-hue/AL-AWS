import React, { useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import FinancialAmountInput from '../../shared/components/FinancialAmountInput';
import { useFinancialAmount } from '../../shared/components/financialAmountUtils';
import { LuZap, LuCircleCheck, LuCalendar } from 'react-icons/lu';

interface ModalProps {
  isOpen: boolean;
  onAddPayment: (
    supplier: string,
    amount: string,
    method: string,
    initial: string
  ) => void;
}

const ElectricityModal: React.FC<ModalProps> = ({
  isOpen,
  onAddPayment,
}) => {
  const { t } = useLang();
  const financialAmount = useFinancialAmount();
  const getCurrentMonth = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  };

  const [month, setMonth] = useState(getCurrentMonth());

  if (!isOpen) return null;

  // 🔥 إعادة تهيئة القيم عند فتح المودال (آمن 100%)
  const resetForm = () => {
    financialAmount.setAmount('');
    financialAmount.setCurrency('$');
    setMonth(getCurrentMonth());
  };

  const handleSubmit = () => {
    if (!financialAmount.usdAmount || !month) return;

    onAddPayment(
      'فاتورة كهرباء',
      String(financialAmount.usdAmount),
      'كهرباء - ' + month,
      'Electricity'
    );

    resetForm();
  };

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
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

        </div>

        {/* Body */}
        <div className="space-y-4 p-4">
          {/* قيمة الفاتورة */}
          <FinancialAmountInput
            label={t('expenses.electricity_modal.amount')}
            amount={financialAmount.amount}
            onAmountChange={financialAmount.setAmount}
            currency={financialAmount.currency}
            exchangeRate={financialAmount.exchangeRate}
            onCurrencyChange={financialAmount.setCurrency}
            onExchangeRateChange={financialAmount.setExchangeRate}
            amountClassName="rounded-xl dark:border-secondary/20 dark:bg-primary dark:text-surface"
          />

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
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm text-primary outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 dark:border-secondary/20 dark:bg-primary dark:text-surface"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 pt-1">
          <button
            type="button"
            className="flex min-h-11 w-full items-center cursor-pointer justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-bold text-white transition-colors hover:bg-brand/90"
            onClick={handleSubmit}
          >
            <LuCircleCheck size={17} />
            {t('expenses.electricity_modal.confirm')}
          </button>

        </div>
    </section>
  );
};

export default ElectricityModal;
