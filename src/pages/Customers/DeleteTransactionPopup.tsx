import React from 'react';
import { LuTriangleAlert, LuTrash2 } from 'react-icons/lu';
interface DeleteTransactionPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
}

const DeleteTransactionPopup: React.FC<DeleteTransactionPopupProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center font-cairo px-4" dir="rtl">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={onClose} />
      
      <div className="bg-surface dark:bg-primaryDark w-full max-w-sm rounded-2xl shadow-xl border border-error/20 overflow-hidden transform transition-all z-10 animate-in fade-in zoom-in-95">
        <div className="p-6 text-center">
          <div className="w-16 h-16 bg-red-50 dark:bg-red-950/30 text-error rounded-full flex items-center justify-center mx-auto mb-4">
            <LuTriangleAlert size={32} />
          </div>
          <h3 className="text-lg font-black text-primary dark:text-surface mb-2">
            تأكيد حذف العملية
          </h3>
          <p className="text-sm text-secondary leading-relaxed mb-6">
            هل أنت متأكد أنك تريد حذف العملية <span className="font-bold text-primary dark:text-surface">"{title}"</span>؟ لا يمكن التراجع عن هذا الإجراء وسيعود الرصيد لما كان عليه.
          </p>
          
          <div className="flex gap-3">
            <button
              onClick={onConfirm}
              className="flex-1 bg-error hover:bg-red-700 text-white py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <LuTrash2 size={18} /> حذف نهائي
            </button>
            <button
              onClick={onClose}
              className="flex-1 bg-secondaryLighter/30 hover:bg-secondaryLighter/50 dark:bg-primary/40 dark:hover:bg-primary/60 text-primary dark:text-surface py-2.5 rounded-xl font-bold transition-colors"
            >
              تراجع
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeleteTransactionPopup;