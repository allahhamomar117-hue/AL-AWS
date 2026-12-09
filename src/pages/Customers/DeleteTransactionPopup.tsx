import React from 'react';
import { LuTriangleAlert, LuTrash2 } from 'react-icons/lu';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

interface DeleteTransactionPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<boolean>;
  title: string;
}

const DeleteTransactionPopup: React.FC<DeleteTransactionPopupProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
}) => {
  const { t } = useLang();
  const [deleting, setDeleting] = React.useState(false);
  const handleConfirm = async () => {
    setDeleting(true);
    try {
      await onConfirm();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ResponsiveModal isOpen={isOpen} onClose={onClose} size="sm">
      <div className="text-center">
        <div className="w-16 h-16 bg-red-50 dark:bg-red-950/30 text-error rounded-full flex items-center justify-center mx-auto mb-4">
          <LuTriangleAlert size={32} />
        </div>
        <h3 className="text-lg font-black text-primary dark:text-surface mb-2">
          {t('customers.transaction.delete_title')}
        </h3>
        <p className="text-sm text-secondary leading-relaxed mb-6">
          {t('customers.transaction.delete_confirm_prefix')}{' '}
          <span className="font-bold text-primary dark:text-surface">
            "{title}"
          </span>
          {t('customers.transaction.delete_confirm_suffix')}
        </p>

        <div className="flex flex-col-reverse sm:flex-row gap-3">
          <button
            onClick={() => void handleConfirm()}
            disabled={deleting}
            className="flex-1 bg-error hover:bg-red-700 text-white py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LuTrash2 size={18} />{' '}
            {deleting
              ? 'جارٍ الحذف...'
              : t('customers.transaction.delete_final')}
          </button>
          <button
            onClick={onClose}
            disabled={deleting}
            className="flex-1 bg-secondaryLighter/30 hover:bg-secondaryLighter/50 dark:bg-primary/40 dark:hover:bg-primary/60 text-primary dark:text-surface py-2.5 rounded-xl font-bold transition-colors cursor-pointer"
          >
            {t('customers.transaction.undo')}
          </button>
        </div>
      </div>
    </ResponsiveModal>
  );
};

export default DeleteTransactionPopup;
