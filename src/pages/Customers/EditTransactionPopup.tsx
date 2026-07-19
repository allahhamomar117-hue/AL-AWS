import React, { useState, useEffect } from 'react';
import { LuX, LuSave, LuDollarSign } from 'react-icons/lu';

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
  onSave: (updatedTx: { title: string; amount: number; date: string }) => void;
}

const EditTransactionPopup: React.FC<EditTransactionPopupProps> = ({
  isOpen,
  onClose,
  transaction,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');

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

  if (!isOpen || !transaction) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount) return;

    onSave({
      title,
      amount: Number(amount),
      date,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center font-cairo px-4"
      dir="rtl"
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="bg-surface dark:bg-primaryDark w-full max-w-md rounded-2xl shadow-xl border border-secondaryLighter/20 overflow-hidden z-10 animate-in fade-in zoom-in-95">
        <div className="flex justify-between items-center p-4 border-b border-secondaryLighter/10 bg-secondaryLighter/5">
          <h3 className="text-lg font-black text-primary dark:text-surface">
            تعديل {transaction.type === 'payment' ? 'الدفعة' : 'الفاتورة'}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-secondaryLighter/20 text-secondary transition-colors"
          >
            <LuX size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              بيان العملية / العنوان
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
              المبلغ ($)
            </label>
            <div className="relative">
              <input
                type="number"
                required
                min="0"
                step="any"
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
              تاريخ العملية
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
              className="w-full bg-[#023326] hover:bg-[#034433] text-surface py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-sm text-sm"
            >
              <LuSave size={18} /> حفظ التعديلات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditTransactionPopup;
