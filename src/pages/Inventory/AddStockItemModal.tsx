import React, { useEffect, useState } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

interface AddStockItemModalProps {
  isOpen: boolean;
  category: 'materials' | 'dyes';
  isSaving: boolean;
  onClose: () => void;
  onSave: (name: string, amount: number) => void;
}

const AddStockItemModal: React.FC<AddStockItemModalProps> = ({
  isOpen,
  category,
  isSaving,
  onClose,
  onSave,
}) => {
  const { t } = useLang();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName('');
      setAmount('');
      setError('');
    }
  }, [category, isOpen]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const quantity = Number(amount);
    if (!name.trim() || !Number.isFinite(quantity) || quantity < 0) {
      setError(t('inventory.add_stock_modal.invalid'));
      return;
    }
    setError('');
    onSave(name.trim(), quantity);
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t(`inventory.add_stock_modal.${category}_title`)}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
          {t('inventory.add_stock_modal.name')}
          <input
            autoFocus
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </label>
        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
          {t('inventory.add_stock_modal.quantity')}
          <div className="relative mt-1">
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 pe-12 text-sm font-normal text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <span className="absolute inset-y-0 inset-e-3 flex items-center text-xs text-slate-500 dark:text-slate-400">
              kg
            </span>
          </div>
        </label>
        {error && (
          <p role="alert" className="text-sm font-bold text-rose-600">
            {error}
          </p>
        )}
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-10 flex-1 rounded-lg bg-primary-600 px-4 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
          >
            {isSaving
              ? t('common.loading')
              : t('inventory.add_stock_modal.save')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default AddStockItemModal;