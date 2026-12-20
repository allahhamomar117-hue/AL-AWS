import React, { useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import FinancialAmountInput from '../../shared/components/FinancialAmountInput';
import { useFinancialAmount } from '../../shared/components/financialAmountUtils';
import {
  LuWrench,
  LuCircleCheck,
  LuClipboardList,
  LuHammer,
  LuCalendar,
} from 'react-icons/lu';

interface ModalProps {
  isOpen: boolean;
  onAddPayment: (
    supplier: string,
    amount: string,
    method: string,
    initial: string,
    date?: string
  ) => void;
}

const MaintenanceModal: React.FC<ModalProps> = ({
  isOpen,
  onAddPayment,
}) => {
  const { t } = useLang();
  const financialAmount = useFinancialAmount();
  const [machine, setMachine] = useState('');
  const [description, setDescription] = useState('');

  // ✅ تاريخ افتراضي اليوم
  const [date, setDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!machine || !description || !financialAmount.usdAmount) return;

    onAddPayment(
      'صيانة', // النوع الحقيقي
      String(financialAmount.usdAmount), // المبلغ بالدولار
      machine + ' - ' + '(' + description + ')', // العنوان
      'Maintenance', // initial
      date
    );

    setMachine('');
    setDescription('');
    financialAmount.setAmount('');
    financialAmount.setCurrency('$');
    setDate(new Date().toISOString().split('T')[0]);

  };

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-secondaryLighter/40 bg-primaryLight/5 p-4 dark:border-secondary/10">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primaryLight/15 text-primaryLight shadow-sm">
              <LuWrench size={18} />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-primary dark:text-surface">
                {t('expenses.maintenance_modal.title')}
              </h3>

              <p className="text-[11px] text-secondary dark:text-secondaryLight">
                {t('expenses.maintenance_modal.subtitle')}
              </p>
            </div>
          </div>

        </div>

        {/* Body */}
        <div className="space-y-4 p-4">
          {/* الآلة */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary dark:text-secondaryLight">
              <div className="rounded-lg bg-primaryLight/10 p-1.5 text-primaryLight">
                <LuHammer size={14} />
              </div>
              {t('expenses.maintenance_modal.machine')}
            </label>

            <input
              type="text"
              placeholder={t('expenses.maintenance.machine_placeholder')}
              value={machine}
              onChange={(e) => setMachine(e.target.value)}
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm text-primary outline-none transition focus:ring-2 focus:ring-primaryLight/40 dark:border-secondary/20 dark:bg-primary dark:text-surface"
            />
          </div>

          {/* وصف العمل */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary dark:text-secondaryLight">
              <div className="rounded-lg bg-primaryLight/10 p-1.5 text-primaryLight">
                <LuClipboardList size={14} />
              </div>
              {t('expenses.maintenance_modal.work_desc')}
            </label>

            <textarea
              placeholder={t('expenses.maintenance.fixed_placeholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-20 w-full resize-none rounded-xl border border-secondaryLighter bg-background p-3 text-sm text-primary outline-none transition focus:ring-2 focus:ring-primaryLight/40 dark:border-secondary/20 dark:bg-primary dark:text-surface"
            />
          </div>

          {/* التكلفة */}
          <FinancialAmountInput
            label={t('expenses.maintenance_modal.cost')}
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
            <label className="flex items-center gap-2 text-sm font-bold text-secondary dark:text-secondaryLight">
              <div className="rounded-lg bg-primaryLight/10 p-1.5 text-primaryLight">
                <LuCalendar size={14} />
              </div>
              {t('common.date')}
            </label>

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm text-primary outline-none transition focus:ring-2 focus:ring-primaryLight/40 dark:border-secondary/20 dark:bg-primary dark:text-surface"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 pt-1">
          <button
            type="button"
            className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-bold text-white transition-colors hover:bg-brand/90"
            onClick={handleSubmit}
          >
            <LuCircleCheck size={17} />
            {t('expenses.maintenance_modal.confirm')}
          </button>

        </div>
    </section>
  );
};

export default MaintenanceModal;
