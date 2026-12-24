import React, { useEffect, useRef } from 'react';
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

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    dialog.showModal();
    document.body.style.overflow = 'hidden';

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement)
        previousFocus.focus({ preventScroll: true });
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh w-full max-h-none max-w-none items-end justify-center bg-transparent p-0 open:flex backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`
          bg-surface dark:bg-primaryDark
          w-full ${sizeClasses[size]}
          rounded-t-2xl sm:rounded-2xl
          shadow-xl flex flex-col
          max-h-[92dvh] sm:max-h-[85dvh]
          font-cairo
        `}
      >
        {title && (
          <div className="flex items-center justify-between gap-3 p-4 sm:p-5 border-b border-secondaryLighter dark:border-primary shrink-0">
            <h3 className="font-bold text-base sm:text-lg text-primary dark:text-surface wrap-anywhere">
              {title}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="p-1.5 rounded-lg text-secondary hover:bg-secondaryLighter/40 transition cursor-pointer shrink-0"
            >
              <LuX size={20} />
            </button>
          </div>
        )}

        {/* المحتوى — هو الوحيد اللي بيمرّر */}
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 flex-1">
          {children}
        </div>

        {footer && (
          <div className="p-4 sm:p-5 border-t border-secondaryLighter dark:border-primary shrink-0">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
};

export default ResponsiveModal;
