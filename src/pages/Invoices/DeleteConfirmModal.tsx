import React from 'react';
import { LuTrash2 } from 'react-icons/lu';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';
import { formatInvoiceNumber, type InvoiceDocumentType } from './invoiceNumber';

interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  invoiceNumber?: number | string | null;
  invoiceType: InvoiceDocumentType;
}

const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  invoiceNumber,
  invoiceType,
}) => {
  const { t } = useLang();

  return (
    <ResponsiveModal isOpen={isOpen} onClose={onClose} size="sm">
      {/* محتوى التنبيه */}
      <div className="flex flex-col items-center text-center mt-2">
        <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-4">
          <LuTrash2 className="w-6 h-6" />
        </div>

        <h3 className="text-lg font-black text-gray-900 dark:text-surface mb-2">
          {t('invoices.modals.delete_title')}
        </h3>

        <p className="text-sm text-secondary dark:text-secondaryLight/80 leading-relaxed">
          {t('invoices.modals.delete_prefix')}{' '}
          <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
            {formatInvoiceNumber(invoiceNumber, invoiceType)}
          </span>{' '}
          {t('invoices.modals.delete_suffix')}
        </p>
      </div>

      {/* أزرار التحكم والاتخاذ */}
      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 mt-6">
        <button
          type="button"
          onClick={onConfirm}
          className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm py-2.5 rounded-xl transition active:scale-95 shadow-sm cursor-pointer"
        >
          {t('invoices.modals.delete_yes')}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="flex-1 border border-secondaryLighter dark:border-primary/40 text-secondary dark:text-secondaryLight font-bold text-sm py-2.5 rounded-xl hover:bg-secondaryLighter/10 dark:hover:bg-primary/50 transition active:scale-95 cursor-pointer"
        >
          {t('invoices.modals.undo')}
        </button>
      </div>
    </ResponsiveModal>
  );
};

export default DeleteConfirmModal;
