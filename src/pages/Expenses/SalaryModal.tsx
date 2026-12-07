import React, { useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/TenantContext';
import { LuWallet, LuX, LuUser, LuBanknote, LuCalendar } from 'react-icons/lu';
import { FiCheckCircle } from 'react-icons/fi';

export interface SalaryEmployee {
  id: string;
  full_name: string;
}

type SalaryTransactionType = 'salary' | 'advance';

interface SalaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: SalaryEmployee[];
  onAddPayment: (
    employeeId: string,
    amount: string,
    type: SalaryTransactionType,
    date: string
  ) => Promise<boolean>;
}

const SalaryModal: React.FC<SalaryModalProps> = ({
  isOpen,
  onClose,
  employees,
  onAddPayment,
}) => {
  const { t } = useLang();
  const { appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [employeeId, setEmployeeId] = useState('');
  const [transactionType, setTransactionType] =
    useState<SalaryTransactionType>('salary');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!employeeId || !amount) return;
    const saved = await onAddPayment(employeeId, amount, transactionType, date);
    if (!saved) return;

    setEmployeeId('');
    setAmount('');
    setTransactionType('salary');
    setDate(new Date().toISOString().slice(0, 10));

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      <div
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-secondaryLighter bg-surface shadow-2xl dark:border-secondary/20 dark:bg-primaryDark animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-secondaryLighter/40 bg-primaryLight/5 p-4 dark:border-secondary/10">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primaryLight/15 text-primaryLight shadow-sm">
              <LuWallet size={18} />
            </div>

            <div>
              <h3 className="text-base font-extrabold text-primary dark:text-surface">
                {t('expenses.salary_modal.title')}
              </h3>

              <p className="text-[11px] text-secondary dark:text-secondaryLight">
                {t('expenses.salary_modal.subtitle')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-full p-2 cursor-pointer text-secondary transition-all hover:bg-error/10 hover:text-error dark:text-secondaryLight"
          >
            <LuX size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4">
          {/* الموظف */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary dark:text-secondaryLight">
              <div className="rounded-lg bg-primaryLight/10 p-1.5 text-primaryLight">
                <LuUser size={14} />
              </div>
              {t('expenses.salary_modal.employee')}
            </label>

            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="w-full cursor-pointer rounded-xl border border-secondaryLighter bg-background p-3 text-sm text-primary outline-none transition focus:ring-2 focus:ring-primaryLight/40 dark:border-secondary/20 dark:bg-primary dark:text-surface"
            >
              <option value="">{t('expenses.salary.choose_employee')}</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.full_name}
                </option>
              ))}
            </select>
          </div>

          <label className="block space-y-2 text-sm font-bold text-secondary dark:text-secondaryLight">
            نوع الحركة
            <select
              value={transactionType}
              onChange={(event) =>
                setTransactionType(event.target.value as SalaryTransactionType)
              }
              className="w-full cursor-pointer rounded-xl border border-secondaryLighter bg-background p-3 text-sm text-primary outline-none focus:ring-2 focus:ring-primaryLight/40 dark:border-secondary/20 dark:bg-primary dark:text-surface"
            >
              <option value="salary">دفعة راتب</option>
              <option value="advance">سلفة موظف</option>
            </select>
          </label>

          {/* المبلغ */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary dark:text-secondaryLight">
              <div className="rounded-lg bg-primaryLight/10 p-1.5 text-primaryLight">
                <LuBanknote size={14} />
              </div>
              {t('expenses.salary_modal.amount')}
            </label>

            
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={currencySymbol}
                className="w-full rounded-xl border border-secondaryLighter bg-background p-3 pr-12 text-sm font-bold text-primary outline-none transition focus:ring-2 focus:ring-primaryLight/40 dark:border-secondary/20 dark:bg-primary dark:text-surface"
              />
          </div>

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
        <div className="flex gap-2 p-4 pt-1">
          <button
            type="button"
            disabled={!employeeId || !amount || employees.length === 0}
            className="flex flex-[2] items-center cursor-pointer justify-center gap-2 rounded-xl bg-primaryLight py-3 text-sm font-bold text-primary transition-all hover:scale-[0.98] hover:bg-primaryLight/90 active:scale-95"
            onClick={handleSubmit}
          >
            <FiCheckCircle size={17} />
            {t('expenses.salary_modal.confirm')}
          </button>

          <button
            onClick={onClose}
            type="button"
            className="flex-1 rounded-xl border cursor-pointer border-secondaryLighter py-3 text-sm font-bold text-secondary transition hover:bg-background dark:border-secondary/20 dark:text-secondaryLight dark:hover:bg-primary"
          >
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SalaryModal;
