import React from 'react';
import { useTranslation } from 'react-i18next';

type Props = {
  /** نص بديل — الافتراضي رسالة التحميل باللغة الحالية */
  message?: string;
  /** يملأ الشاشة (للاستخدام خارج الـ layout) بدل الاحتواء ضمن المحتوى */
  fullScreen?: boolean;
  /** إخفاء النص وإبقاء الدوّارة فقط (للمساحات الضيقة) */
  hideText?: boolean;
  size?: 'sm' | 'md';
};

/**
 * دوّارة تحميل بسيطة للحالات الصغيرة (داخل مودال، زر، قائمة منسدلة).
 * للصفحات الكاملة استخدم <PageSkeleton /> بدلاً منها.
 *
 * ملاحظة: الرسالة تأتي من الترجمة، فما في نص عربي ثابت يظهر بالإنجليزي.
 */
const LoadingSpinner: React.FC<Props> = ({
  message,
  fullScreen = false,
  hideText = false,
  size = 'md',
}) => {
  const { t } = useTranslation();
  const label = message ?? t('common.loading');
  const dim = size === 'sm' ? 'w-5 h-5 border-2' : 'w-10 h-10 border-4';

  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 ${
        fullScreen
          ? 'min-h-screen bg-background dark:bg-primary'
          : 'py-10 w-full'
      } transition-colors duration-300`}
    >
      <div
        className={`${dim} border-secondaryLighter dark:border-primary border-t-primary dark:border-t-primaryLight rounded-full animate-spin`}
      />
      {hideText ? (
        <span className="sr-only">{label}</span>
      ) : (
        <p className="text-primary dark:text-surface text-sm font-medium">{label}</p>
      )}
    </div>
  );
};

export default LoadingSpinner;
