import React from 'react';
import { LuTrash2, LuX } from 'react-icons/lu';

interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  invoiceNumber?: number;
}

const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  invoiceNumber,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir="rtl">
      {/* الخلفية المعتمة خلف النافذة */}
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* صندوق النافذة المنبثقة */}
      <div className="bg-surface dark:bg-primaryDark border border-secondaryLight dark:border-primary/40 rounded-2xl p-6 max-w-md w-full relative z-10 shadow-xl animate-in fade-in zoom-in-95 duration-200 font-cairo text-right">
        
        {/* زر الإغلاق العلوي X */}
        <button 
          onClick={onClose}
          className="absolute top-4 left-4 p-1 rounded-lg text-secondary/60 hover:bg-secondaryLighter/20 dark:hover:bg-primary/40 transition cursor-pointer"
        >
          <LuX className="w-5 h-5" />
        </button>

        {/* محتوى التنبيه */}
        <div className="flex flex-col items-center text-center mt-2">
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-4">
            <LuTrash2 className="w-6 h-6" />
          </div>
          
          <h3 className="text-lg font-black text-gray-900 dark:text-surface mb-2">
            تأكيد حذف الفاتورة
          </h3>
          
          <p className="text-sm text-secondary dark:text-secondaryLight/80 leading-relaxed">
            هل أنت متأكد من رغبتك في حذف الفاتورة <span className="font-mono font-bold text-rose-600 dark:text-rose-400">#{invoiceNumber}</span> نهائياً من السيرفر؟ هذا الإجراء لا يمكن التراجع عنه.
          </p>
        </div>

        {/* أزرار التحكم والاتخاذ */}
        <div className="flex items-center gap-3 mt-6">
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm py-2.5 rounded-xl transition active:scale-95 shadow-sm cursor-pointer"
          >
            نعم، احذف الفاتورة
          </button>
          
          <button
            type="button"
            onClick={onClose}
            className="flex-1 border border-secondaryLighter dark:border-primary/40 text-secondary dark:text-secondaryLight font-bold text-sm py-2.5 rounded-xl hover:bg-secondaryLighter/10 dark:hover:bg-primary/50 transition active:scale-95 cursor-pointer"
          >
            تراجع
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteConfirmModal;