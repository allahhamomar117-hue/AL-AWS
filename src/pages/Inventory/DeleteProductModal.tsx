import React, { useState } from 'react';
import { supabase } from '../../supabaseClient';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void; // إضافة دالة النجاح
  productId: string | number;
  productName: string;
}

const DeleteProductModal: React.FC<ModalProps> = ({ isOpen, onClose, onSuccess, productId, productName }) => {
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleDelete = async () => {
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId);

      if (error) {
        alert('حدث خطأ من قاعدة البيانات: ' + error.message);
      } else {
        alert('تم الحذف بنجاح!');
        onSuccess(); // تحديث البيانات في الصفحة
        onClose(); // إغلاق النافذة
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
      <div className="bg-surface dark:bg-primaryDark border border-error/20 p-6 rounded-2xl shadow-xl w-full max-w-md" dir="rtl">
        <h3 className="text-xl font-bold mb-4 text-error">حذف المنتج!</h3>
        <p className="text-sm text-gray-500 mb-6">
          هل أنت متأكد من أنك تريد حذف <span className="font-bold text-gray-800 dark:text-white">{productName}</span>؟ لا يمكن التراجع عن هذا الإجراء.
        </p>
        
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={isLoading} className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 transition">إلغاء</button>
          <button onClick={handleDelete} disabled={isLoading} className="px-4 py-2 rounded-lg bg-error text-white hover:bg-error/90 transition">{isLoading ? 'جاري الحذف...' : 'تأكيد الحذف'}</button>
        </div>
      </div>
    </div>
  );
};

export default DeleteProductModal;