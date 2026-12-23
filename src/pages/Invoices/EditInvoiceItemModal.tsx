import React, { useState, useEffect } from 'react';
import { LuSave } from 'react-icons/lu';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';
import { supabase } from '../../utils/supabaseClient'; // استدعاء عميل سوبابيز المشترك
import {
  formatInvoiceNumber,
  type InvoiceDocumentType,
} from './invoiceNumber';
import { useTenant } from '../../shared/contexts/tenantState';
import CustomerSelect from '../../shared/components/CustomerSelect';

interface EditInvoiceItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceData: {
    id: string;
    invoiceNumber?: number | string | null;
    invoiceType: InvoiceDocumentType;
    client: string;
    amount: number;
    date: string;
  } | null;
  onSave: (
    id: string,
    updatedData: { client: string; amount: number; date: string }
  ) => Promise<void>;
}

// واجهة لتمثيل هيكلية بيانات العميل القادم من الداتابيز
interface DatabaseCustomer {
  id: string;
  name: string;
  location: string | null;
}

const EditInvoiceItemModal: React.FC<EditInvoiceItemModalProps> = ({
  isOpen,
  onClose,
  invoiceData,
  onSave,
}) => {
  const { t } = useLang();
  const { companyId } = useTenant();
  const [client, setClient] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [date, setDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // حالة تخزين العملاء القادمين من الداتابيز وحالة التحميل
  const [dbCustomers, setDbCustomers] = useState<DatabaseCustomer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState<boolean>(false);

  // 1. جلب العملاء حياً من جدول customers عند فتح المودال
  useEffect(() => {
    const fetchCustomers = async () => {
      if (!isOpen) return;
      setLoadingCustomers(true);
      try {
        const { data, error } = await supabase
          .from('customers')
          .select('id, name, location')
          .eq('company_id', companyId)
          .order('name', { ascending: true });

        if (!error && data) {
          setDbCustomers(data);
        } else {
          console.error('Error fetching customers from Supabase:', error);
        }
      } catch (err) {
        console.error('Unexpected error:', err);
      }
      setLoadingCustomers(false);
    };

    fetchCustomers();
  }, [isOpen, companyId]);

  // 2. تحديث الحقول فور فتح المودال ببيانات الفاتورة المختارة للاتساق
  useEffect(() => {
    if (invoiceData) {
      setClient(invoiceData.client);
      setAmount(invoiceData.amount);
      setDate(invoiceData.date || '');
    }
  }, [invoiceData, isOpen]);

  if (!isOpen || !invoiceData) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dbCustomers.some((customer) => customer.name === client)) return;
    setIsSubmitting(true);
    try {
      await onSave(invoiceData.id, { client, amount, date });
      onClose();
    } catch (err) {
      console.error('Error updating invoice:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={`${t('invoices.modals.edit_invoice')} ${formatInvoiceNumber(
        invoiceData.invoiceNumber,
        invoiceData.invoiceType
      )}`}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* حقل اختيار العميل المربوط بالـ API */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-secondaryLight mb-1.5">
            {t('invoices.modals.client_label')}
          </label>
          <CustomerSelect
            required
            value={client}
            onChange={setClient}
            customers={dbCustomers.map((customer) => customer.name)}
            disabled={loadingCustomers || dbCustomers.length === 0}
            placeholder={
              loadingCustomers
                ? t('invoices.modals.loading_clients')
                : t('invoices.modals.choose_client')
            }
            className="!mt-0 p-3 text-xs"
          />
        </div>

        {/* حقل تعديل التاريخ */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-secondaryLight mb-1.5">
            {t('invoices.modals.invoice_date')}
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full text-xs p-3 border border-secondaryLight dark:border-primary/40 rounded-xl bg-gray-50 dark:bg-primary text-gray-900 dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition font-medium"
          />
        </div>

        {/* حقل المبلغ الإجمالي */}
        <div>
          <label className="block text-xs font-bold text-gray-700 dark:text-secondaryLight mb-1.5">
            {t('invoices.modals.total_amount')}
          </label>
          <input
            type="number"
            step="0.01"
            required
            value={amount || ''}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full text-xs p-3 border border-secondaryLight dark:border-primary/40 rounded-xl bg-gray-50 dark:bg-primary text-gray-900 dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition font-mono font-bold"
          />
        </div>

        {/* أزرار التحكم */}
        <div className="flex justify-end gap-2 border-t border-gray-100 dark:border-primary/10 pt-4 mt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-primary/40 text-xs font-bold text-gray-500 dark:text-secondaryLight hover:bg-gray-50 dark:hover:bg-primary/50 transition cursor-pointer"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={isSubmitting || loadingCustomers}
            className="px-4 py-2.5 rounded-xl bg-primary-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-primary-700 transition disabled:opacity-50 cursor-pointer"
          >
            <LuSave className="w-4 h-4" />
            <span>
              {isSubmitting
                ? t('invoices.modals.saving')
                : t('invoices.modals.save')}
            </span>
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default EditInvoiceItemModal;
