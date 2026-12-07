import React, { useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/TenantContext';
import {
  LuWrench,
  LuX,
  LuCircleCheck,
  LuClipboardList,
  LuBanknote,
  LuHammer,
  LuCalendar,
} from 'react-icons/lu';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;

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
  onClose,
  onAddPayment,
}) => {
  const { t } = useLang();
  const { appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [machine, setMachine] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');

  // ✅ تاريخ افتراضي اليوم
  const [date, setDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!machine || !description || !amount) return;

    onAddPayment(
      'صيانة', // النوع الحقيقي
      amount, // المبلغ
      machine + ' - ' + '(' + description + ')', // العنوان
      'Maintenance', // initial
      date
    );

    setMachine('');
    setDescription('');
    setAmount('');
    setDate(new Date().toISOString().split('T')[0]);

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* الخلفية */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* المودال */}
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-secondaryLighter bg-surface shadow-2xl dark:border-secondary/20 dark:bg-primaryDark animate-in zoom-in-95 duration-200"
      >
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

          <button
            onClick={onClose}
            className="rounded-full p-2 cursor-pointer text-secondary transition-all hover:bg-error/10 hover:text-error dark:text-secondaryLight"
          >
            <LuX size={18} />
          </button>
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
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm font-bold text-secondary dark:text-secondaryLight">
              <div className="rounded-lg bg-primaryLight/10 p-1.5 text-primaryLight">
                <LuBanknote size={14} />
              </div>
              {t('expenses.maintenance_modal.cost')}
            </label>

            <input
              type="number"
               placeholder={currencySymbol}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-secondaryLighter bg-background p-3 text-sm font-bold text-primary outline-none transition focus:ring-2 focus:ring-primaryLight/40 dark:border-secondary/20 dark:bg-primary dark:text-surface"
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
            className="flex flex-[2] cursor-pointer items-center justify-center gap-2 rounded-xl bg-primaryLight py-3 text-sm font-bold text-primary transition-all hover:scale-[0.98] hover:bg-primaryLight/90 active:scale-95"
            onClick={handleSubmit}
          >
            <LuCircleCheck size={17} />
            {t('expenses.maintenance_modal.confirm')}
          </button>

          <button
            onClick={onClose}
            className="flex-1 rounded-xl cursor-pointer border border-secondaryLighter py-3 text-sm font-bold text-secondary transition hover:bg-background dark:border-secondary/20 dark:text-secondaryLight dark:hover:bg-primary"
          >
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MaintenanceModal;
