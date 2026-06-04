import React, { useState } from 'react';
import { LuX, LuCirclePlus, LuDollarSign } from 'react-icons/lu';

// --- Types ---
interface AddTransactionPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (transaction: {
    type: 'payment' | 'purchase';
    title: string;
    amount: number;
    date: string;
  }) => void;
}

const AddTransactionPopup: React.FC<AddTransactionPopupProps> = ({
  isOpen,
  onClose,
  onAdd,
}) => {
  const [type, setType] = useState<'purchase' | 'payment'>('purchase');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount) return;

    // الدفعة المالية تكون بالسالب لتتوافق مع منطق تطبيقك
    const numericAmount =
      type === 'payment' ? -Math.abs(Number(amount)) : Math.abs(Number(amount));
    const formattedDate = date.split('-').reverse().join('-');

    onAdd({
      type,
      title,
      amount: numericAmount,
      date: formattedDate,
    });

    setTitle('');
    setAmount('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center font-cairo"
      dir="rtl"
    >
      {/* الخلفية المظلمة */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* جسم النافذة المنبثقة */}
      <div className="bg-surface dark:bg-primaryDark w-full max-w-md mx-4 rounded-2xl shadow-xl border border-secondaryLighter/20 overflow-hidden transform transition-all z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* الهيدر */}
        <div className="flex justify-between items-center p-4 border-b border-secondaryLighter/10 bg-secondaryLighter/5">
          <h3 className="text-lg font-black text-primary dark:text-surface">
            إضافة عملية جديدة
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-secondaryLighter/20 text-secondary hover:text-primary dark:hover:text-surface transition-colors"
          >
            <LuX size={20} />
          </button>
        </div>

        {/* النموذج */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* تبديل نوع العملية */}
          <div>
            <label className="block text-xs font-bold text-secondary mb-2">
              نوع العملية
            </label>
            <div className="grid grid-cols-2 gap-2 bg-secondaryLighter/20 dark:bg-primary p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setType('purchase')}
                className={`py-2 rounded-lg text-sm font-bold transition-all ${
                  type === 'purchase'
                    ? 'bg-[#023326] text-surface shadow-sm'
                    : 'text-secondary hover:text-primary dark:hover:text-surface'
                }`}
              >
                مشتريات
              </button>
              <button
                type="button"
                onClick={() => setType('payment')}
                className={`py-2 rounded-lg text-sm font-bold transition-all ${
                  type === 'payment'
                    ? 'bg-error text-surface shadow-sm'
                    : 'text-secondary hover:text-primary dark:hover:text-surface'
                }`}
              >
                دفعة مالية
              </button>
            </div>
          </div>

          {/* العنوان */}
          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              بيان العملية / العنوان
            </label>
            <input
              type="text"
              required
              placeholder="مثال: مشتريات مواد خام، دفعة من الحساب..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 bg-secondaryLighter/10 dark:bg-primary border border-secondaryLighter/20 rounded-xl text-sm font-bold text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-surface text-right"
            />
          </div>

          {/* المبلغ */}
          <div>
            <label className="block text-xs font-bold text-secondary mb-1.5">
              المبلغ ($)
            </label>
            <div className="relative">
              <input
                type="number"
                required
                min="1"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-4 pr-10 py-3 bg-secondaryLighter/10 dark:bg-primary border border-secondaryLighter/20 rounded-xl text-sm font-black text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-surface text-right"
              />
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-secondary">
                <LuDollarSign size={16} />
              </div>
            </div>
          </div>

          {/* التاريخ */}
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

          {/* الأزرار */}
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 bg-[#023326] hover:bg-[#034433] text-surface py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm text-sm"
            >
              <LuCirclePlus size={18} /> حفظ العملية
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-secondary dark:text-secondaryLighter 
             border border-secondaryLighter/60 dark:border-primaryLight/30
             hover:bg-secondaryLighter/40 dark:hover:bg-primary/40
             active:scale-95 transition-all duration-200 cursor-pointer font-medium"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddTransactionPopup;
