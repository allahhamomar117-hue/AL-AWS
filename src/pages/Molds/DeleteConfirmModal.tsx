import React from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { FiAlertTriangle } from 'react-icons/fi';

interface DeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting?: boolean;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isDeleting = false,
}) => {
  const { t } = useLang();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 font-cairo">
      {/* خلفية معتمة */}
      <div 
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
        onClick={!isDeleting ? onClose : undefined} 
      />
      
      {/* محتوى البوب أب */}
      <div className="relative bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-primary/20 w-full max-w-md rounded-2xl shadow-2xl p-6 text-right animate-fadeIn">
        <div className="flex items-center gap-3 mb-4 text-error">
          <div className="p-3 bg-error/10 rounded-full">
            <FiAlertTriangle size={24} />
          </div>
          <h3 className="text-lg font-black">{t('molds.delete.title')}</h3>
        </div>
        
        <p className="text-sm text-secondary dark:text-secondaryLight mb-6 leading-relaxed">
          هل أنت متأكد من رغبتك في حذف هذا القالب نهائياً؟ لا يمكن التراجع عن هذا الإجراء وسيتم حذف جميع حركات التشغيل المرتبطة به.
        </p>
        
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            disabled={isDeleting}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-secondary border border-secondaryLighter dark:border-primary/30 hover:bg-secondaryLighter/50 dark:hover:bg-primary/20 transition-colors"
          >
            إلغاء
          </button>
          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all flex items-center gap-2 ${
              isDeleting ? 'bg-error/70 cursor-wait' : 'bg-error hover:bg-red-600 active:scale-95'
            }`}
          >
            {isDeleting ? t('molds.delete.deleting') : t('molds.delete.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
};