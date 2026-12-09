import React, { useState } from 'react';
import { LuCirclePlus, LuDollarSign, LuFileText } from 'react-icons/lu';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

// --- Types ---
interface OpenInvoice {
  id: string;
  title: string;
  amount: number;
  paid_amount: number;
}

interface AddTransactionPopupProps {
  isOpen: boolean;
  onClose: () => void;
  openInvoices?: OpenInvoice[]; // الفواتير المفتوحة لتمريرها للنافذة
  onAdd: (transaction: {
    type: 'payment' | 'purchase';
    title: string;
    amount: number;
    date: string;
    linked_invoice_id?: string | null; // معرف الفاتورة المربوطة
  }) => Promise<boolean>;
}

const AddTransactionPopup: React.FC<AddTransactionPopupProps> = ({
  isOpen,
  onClose,
  onAdd,
  openInvoices = [],
}) => {
  const { t } = useLang();
  const [type, setType] = useState<'purchase' | 'payment'>('purchase');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !amount) return;

    // تحويل المبلغ إلى رقم وإعطائه الإشارة الصحيحة (سالب للدفعة، موجب للفاتورة)
    const numericAmount =
      type === 'payment' ? -Math.abs(Number(amount)) : Math.abs(Number(amount));

    // إرسال التاريخ كما هو بالتنسيق القياسي YYYY-MM-DD المقبول في قاعدة البيانات
    const formattedDate = date;

    setSaving(true);
    try {
      const saved = await onAdd({
        type,
        title,
        amount: numericAmount,
        date: formattedDate,
        linked_invoice_id:
          type === 'payment' && selectedInvoiceId ? selectedInvoiceId : null,
      });
      if (!saved) return;

      setTitle('');
      setAmount('');
      setSelectedInvoiceId('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('customers.transaction.add_op_title')}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* تبديل نوع العملية */}
        <div>
          <label className="block text-xs font-bold text-secondary mb-2">
            {t('customers.transaction.op_type')}
          </label>
          <div className="grid grid-cols-2 gap-2 bg-secondaryLighter/20 dark:bg-primary p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setType('purchase');
                setSelectedInvoiceId('');
              }}
              className={`py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                type === 'purchase'
                  ? 'bg-[#023326] text-surface shadow-sm'
                  : 'text-secondary hover:text-primary dark:hover:text-surface'
              }`}
            >
              {t('customers.transaction.purchase_btn')}
            </button>
            <button
              type="button"
              onClick={() => setType('payment')}
              className={`py-2 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                type === 'payment'
                  ? 'bg-error text-surface shadow-sm'
                  : 'text-secondary hover:text-primary dark:hover:text-surface'
              }`}
            >
              {t('customers.transaction.payment')}
            </button>
          </div>
        </div>

        {/* اختيار الفاتورة (يظهر فقط عند اختيار "دفعة مالية") */}
        {type === 'payment' && (
          <div className="animate-in fade-in slide-in-from-top-2 duration-300">
            <label className="block text-xs font-bold text-secondary mb-1.5">
              {t('customers.transaction.link_invoice_label')}
            </label>
            <div className="relative">
              <select
                value={selectedInvoiceId}
                onChange={(e) => setSelectedInvoiceId(e.target.value)}
                className="w-full px-4 py-3 bg-secondaryLighter/10 dark:bg-primary border border-secondaryLighter/20 rounded-xl text-sm font-bold text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-surface text-right appearance-none cursor-pointer"
              >
                <option value="">
                  {t('customers.transaction.general_payment')}
                </option>
                {openInvoices.map((inv) => {
                  const remaining = inv.amount - (inv.paid_amount || 0);
                  return (
                    <option key={inv.id} value={inv.id}>
                      {inv.title}{' '}
                      {t('customers.transaction.remaining', {
                        amount: remaining.toLocaleString(),
                      })}
                    </option>
                  );
                })}
              </select>
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-secondary">
                <LuFileText size={16} />
              </div>
            </div>
          </div>
        )}

        {/* العنوان */}
        <div>
          <label className="block text-xs font-bold text-secondary mb-1.5">
            {t('customers.transaction.title_label')}
          </label>
          <input
            type="text"
            required
            placeholder={
              type === 'purchase'
                ? t('customers.transaction.title_placeholder_purchase')
                : t('customers.transaction.title_placeholder_payment')
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-3 bg-secondaryLighter/10 dark:bg-primary border border-secondaryLighter/20 rounded-xl text-sm font-bold text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-surface text-right"
          />
        </div>

        {/* المبلغ */}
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
            {t('customers.transaction.date_label')}
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-4 py-3 bg-secondaryLighter/10 dark:bg-primary border border-secondaryLighter/20 rounded-xl text-sm font-bold text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-surface text-right cursor-pointer"
          />
        </div>

        {/* الأزرار */}
        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 bg-primary-600 hover:bg-primary-700 text-surface py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm text-sm"
          >
            <LuCirclePlus size={18} />{' '}
            {saving ? 'جارٍ الحفظ...' : t('customers.transaction.save_op')}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl text-secondary dark:text-secondaryLighter border border-secondaryLighter/60 dark:border-primaryLight/30 hover:bg-secondaryLighter/40 dark:hover:bg-primary/40 active:scale-95 transition-all duration-200 cursor-pointer font-medium"
          >
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default AddTransactionPopup;
