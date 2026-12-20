import React, { useState } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import FinancialAmountInput from '../../shared/components/FinancialAmountInput';
import { useFinancialAmount } from '../../shared/components/financialAmountUtils';

interface GeneralExpenseModalProps {
  isOpen: boolean;
  onAddPayment: (
    title: string,
    description: string,
    amount: string,
    date: string
  ) => Promise<boolean>;
}

const GeneralExpenseModal: React.FC<GeneralExpenseModalProps> = ({
  isOpen,
  onAddPayment,
}) => {
  const { t } = useLang();
  const financialAmount = useFinancialAmount();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const resetForm = () => {
    setTitle('');
    setDescription('');
    financialAmount.setAmount('');
    financialAmount.setCurrency('$');
    setDate(new Date().toISOString().slice(0, 10));
    setError('');
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (financialAmount.usdAmount === null) {
      setError('أدخل مبلغاً صالحاً وسعر صرف صحيحاً عند اختيار الليرة السورية.');
      return;
    }
    setIsSaving(true);
    try {
      if (
        await onAddPayment(
          title.trim(),
          description.trim(),
          String(financialAmount.usdAmount),
          date
        )
      ) {
        resetForm();
      }
    } catch (submitError: unknown) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : t('expenses.err_add')
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <header className="border-b border-slate-200 px-4 py-3 dark:border-slate-700">
        <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
          {t('expenses.general_modal.title')}
        </h2>
      </header>
      <form onSubmit={handleSubmit} className="space-y-4 p-4">
        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
          {t('expenses.general_modal.expense_title')}
          <input
            autoFocus
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
          {t('expenses.general_modal.description')}
          <textarea
            required
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <FinancialAmountInput
            label={t('expenses.general_modal.amount')}
            amount={financialAmount.amount}
            onAmountChange={financialAmount.setAmount}
            currency={financialAmount.currency}
            exchangeRate={financialAmount.exchangeRate}
            onCurrencyChange={financialAmount.setCurrency}
            onExchangeRateChange={financialAmount.setExchangeRate}
          />
          <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
            {t('expenses.general_modal.date')}
            <input
              required
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
        </div>
        {error && (
          <p role="alert" className="text-sm font-bold text-rose-600">
            {error}
          </p>
        )}
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 flex-1 rounded-lg bg-brand px-4 text-sm font-bold text-white hover:bg-brand/90 disabled:opacity-50"
          >
            {isSaving
              ? t('common.loading')
              : t('expenses.general_modal.confirm')}
          </button>
        </div>
      </form>
    </section>
  );
};

export default GeneralExpenseModal;
