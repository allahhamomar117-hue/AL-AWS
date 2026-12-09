import React, { useState } from 'react';
import { supabase } from '../../supabaseClient';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void; // إضافة دالة النجاح
  productId: string | number;
  productName: string;
}

const DeleteProductModal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  productId,
  productName,
}) => {
  const { t } = useLang();
  const [isLoading, setIsLoading] = useState(false);

  const handleDelete = async () => {
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId);

      if (error) {
        alert(t('inventory.edit_product_modal.err_db') + error.message);
      } else {
        alert(t('inventory.delete_product_modal.success'));
        onSuccess(); // تحديث البيانات في الصفحة
        onClose(); // إغلاق النافذة
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : t('inventory.edit_product_modal.err_unexpected');
      alert(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('inventory.delete_product_modal.title')}
      size="sm"
    >
      <p className="text-sm text-gray-500 mb-6">
        {t('inventory.delete_product_modal.confirm_prefix')}{' '}
        <span className="font-bold text-gray-800 dark:text-white">
          {productName}
        </span>
        {t('inventory.delete_product_modal.confirm_suffix')}
      </p>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={isLoading}
          className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 transition cursor-pointer disabled:opacity-50"
        >
          {t('common.cancel')}
        </button>
        <button
          onClick={handleDelete}
          disabled={isLoading}
          className="px-4 py-2 rounded-lg bg-error text-white hover:bg-error/90 transition cursor-pointer disabled:opacity-50"
        >
          {isLoading
            ? t('inventory.delete_product_modal.deleting')
            : t('inventory.delete_product_modal.confirm')}
        </button>
      </div>
    </ResponsiveModal>
  );
};

export default DeleteProductModal;
