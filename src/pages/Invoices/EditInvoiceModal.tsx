import React, { useState } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

// 1. تعريف شكل البيانات بدقة بدلاً من نوع غير آمن
export interface InvoiceHeaderData {
  title: string;
  factoryName: string;
  address: string;
  phone: string;
  invoiceNumber: string;
}

interface EditInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentData: InvoiceHeaderData; // استخدام الواجهة هنا
  onSave: (newData: InvoiceHeaderData) => void;
}

const EditInvoiceModal: React.FC<EditInvoiceModalProps> = ({
  isOpen,
  onClose,
  currentData,
  onSave,
}) => {
  // تحديد نوع الـ useState بناءً على الواجهة
  const { t } = useLang();
  const [formData, setFormData] = useState<InvoiceHeaderData>(currentData);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
    onClose();
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('invoices.modals.settings_title')}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">
            {t('invoices.modals.doc_type')}
          </label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">
            {t('invoices.modals.factory_name')}
          </label>
          <input
            type="text"
            value={formData.factoryName}
            onChange={(e) =>
              setFormData({ ...formData, factoryName: e.target.value })
            }
            className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">
            {t('invoices.modals.address')}
          </label>
          <input
            type="text"
            value={formData.address}
            onChange={(e) =>
              setFormData({ ...formData, address: e.target.value })
            }
            className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">
              {t('invoices.modals.phone')}
            </label>
            <input
              type="text"
              value={formData.phone}
              onChange={(e) =>
                setFormData({ ...formData, phone: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm font-mono focus:outline-none font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">
              {t('invoices.modals.invoice_number')}
            </label>
            <input
              type="text"
              value={formData.invoiceNumber}
              onChange={(e) =>
                setFormData({ ...formData, invoiceNumber: e.target.value })
              }
              className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm font-mono focus:outline-none font-bold"
            />
          </div>
        </div>

        <div className="flex gap-3 pt-4 border-t border-gray-100 dark:border-primary/20 mt-6">
          <button
            type="submit"
            className="flex-1 bg-primary dark:bg-primaryLight text-white dark:text-primaryDark font-bold text-xs py-3 rounded-xl cursor-pointer"
          >
            {t('invoices.modals.save')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 border border-secondaryLighter dark:border-primary/40 text-secondary dark:text-secondaryLight font-bold text-xs py-3 rounded-xl cursor-pointer"
          >
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default EditInvoiceModal;
