import React, { useState, useEffect } from 'react';
import { LuSave, LuDollarSign } from 'react-icons/lu';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

interface TransactionData {
  id: string;
  type: 'payment' | 'purchase';
  title: string;
  amount: number;
  date: string;
}

interface EditTransactionPopupProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: TransactionData | null;
  onSave: (updatedTx: {
    title: string;
    amount: number;
    date: string;
  }) => Promise<boolean>;
}

const EditTransactionPopup: React.FC<EditTransactionPopupProps> = ({
  isOpen,
  onClose,
  transaction,
  onSave,
}) => {
  const { t } = useLang();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [saving, setSaving] = useState(false);

  // تعبئة البيانات عند فتح النافذة
  useEffect(() => {
    if (!transaction || !isOpen) return;

    const timer = window.setTimeout(() => {
      setTitle(transaction.title);
      setAmount(Math.abs(transaction.amount).toString());
      setDate(transaction.date);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [transaction, isOpen]);

  if (!transaction) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount) return;

    setSaving(true);
    try {
      await onSave({
        title,
        amount: Number(amount),
        date,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('customers.transaction.edit_title', {
        type:
          transaction.type === 'payment'
            ? t('customers.transaction.type_payment')
            : t('customers.transaction.type_invoice'),
      })}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-secondary mb-1.5">
            {t('customers.transaction.title_label')}
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 bg-secondaryLighter/10 dark:bg-primary border border-secondaryLighter/20 rounded-xl text-sm font-bold text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-surface text-right"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-secondary mb-1.5">
            {t('customers.transaction.amount_label')}
          </label>
          <div className="relative">
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full pl-4 pr-10 py-3 bg-secondaryLighter/10 dark:bg-primary border border-secondaryLighter/20 rounded-xl text-sm font-black text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-surface text-right"
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center text-secondary">
              <LuDollarSign size={16} />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-secondary mb-1.5">
            {t('customers.transaction.date_label')}
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-4 py-3 bg-secondaryLighter/10 dark:bg-primary border border-secondaryLighter/20 rounded-xl text-sm font-bold text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-surface text-right"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="w-full bg-[#023326] hover:bg-[#034433] text-surface py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm text-sm"
          >
            <LuSave size={18} />{' '}
            {saving ? 'جارٍ الحفظ...' : t('inventory.edit_product_modal.save')}
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default EditTransactionPopup;
