import React, { useEffect } from 'react';
import { LuX } from 'react-icons/lu';
import { useTranslation } from 'react-i18next';

type ResponsiveModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /** عرض المودال على الشاشات الكبيرة */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /** شريط أزرار ثابت بأسفل المودال */
  footer?: React.ReactNode;
};

const sizeClasses: Record<NonNullable<ResponsiveModalProps['size']>, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
};

/**
 * غلاف مودال موحّد ومتجاوب:
 * - على الجوال: يلتصق بأسفل الشاشة (bottom sheet) ويأخذ العرض كامل
 * - على الشاشات الكبيرة: مودال بالمنتصف
 * - المحتوى يمرّر داخلياً فلا يخرج عن الشاشة مهما طال
 * - يغلق بمفتاح Escape، ويمنع تمرير الصفحة خلفه
 */
const ResponsiveModal: React.FC<ResponsiveModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  footer,
}) => {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      className="
        fixed inset-0 z-50 bg-black/50 backdrop-blur-sm
        flex items-end sm:items-center justify-center
        p-0 sm:p-4
      "
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`
          bg-surface dark:bg-primaryDark
          w-full ${sizeClasses[size]}
          rounded-t-2xl sm:rounded-2xl
          shadow-xl flex flex-col
          max-h-[92vh] sm:max-h-[85vh]
          font-cairo
        `}
      >
        {title && (
          <div className="flex items-center justify-between gap-3 p-4 sm:p-5 border-b border-secondaryLighter dark:border-primary shrink-0">
            <h3 className="font-bold text-base sm:text-lg text-primary dark:text-surface truncate">
              {title}
            </h3>
            <button
              onClick={onClose}
              aria-label={t('common.close')}
              className="p-1.5 rounded-lg text-secondary hover:bg-secondaryLighter/40 transition cursor-pointer shrink-0"
            >
              <LuX size={20} />
            </button>
          </div>
        )}

        {/* المحتوى — هو الوحيد اللي بيمرّر */}
        <div className="overflow-y-auto p-4 sm:p-5 flex-1">{children}</div>

        {footer && (
          <div className="p-4 sm:p-5 border-t border-secondaryLighter dark:border-primary shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default ResponsiveModal;
