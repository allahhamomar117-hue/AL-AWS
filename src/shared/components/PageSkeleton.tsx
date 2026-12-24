import React from 'react';
import { useTranslation } from 'react-i18next';

/**
 * هياكل تحميل موحّدة لكل الصفحات.
 *
 * المبدأ: ما منعرض نص تحميل خام. منعرض شكل الصفحة نفسها كـ"عظم" ثابت،
 * والنص الوحيد هو تسمية مخفية لقارئ الشاشة تحترم اللغة الحالية.
 *
 * كل الهياكل بتترسم داخل منطقة المحتوى، فالشريط الجانبي بيضل ظاهر.
 */

export function LoadError() {
  const { i18n } = useTranslation();
  const ar = i18n.language === 'ar';
  return (
    <section
      role="alert"
      className="ui-stat-card flex flex-wrap items-center justify-between gap-3"
    >
      <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">
        {ar
          ? 'تعذر تحميل البيانات. تحقق من الاتصال وأعد المحاولة.'
          : 'Unable to load data. Check your connection and try again.'}
      </p>
      <button
        type="button"
        className="ui-button ui-button-secondary"
        onClick={() => window.location.reload()}
      >
        {ar ? 'إعادة المحاولة' : 'Try again'}
      </button>
    </section>
  );
}

type Variant =
  | 'page' // ترويسة + كروت + جدول (الافتراضي — يناسب معظم الصفحات)
  | 'cards' // شبكة كروت فقط (المستودع، القوالب)
  | 'table' // جدول فقط
  | 'detail' // صفحة تفاصيل (ترويسة عريضة + كروت + سجل)
  | 'document'; // مستند مركزي (عرض الفاتورة)

export const SkeletonShimmer: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`rounded-xl bg-slate-200/70 dark:bg-slate-700/70 ${className}`}
  />
);

const Box: React.FC<{ className?: string }> = ({ className = '' }) => (
  <SkeletonShimmer className={className} />
);

const Card: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className = '',
  children,
}) => (
  <div
    className={`rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-[1.5px] dark:border-slate-700 dark:bg-[#0D1B30]/90 sm:p-5 ${className}`}
  >
    {children}
  </div>
);

const HeaderBlock = () => (
  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
    <div className="w-full sm:w-auto">
      <Box className="h-6 w-40 sm:w-56 mb-2" />
      <Box className="h-4 w-56 sm:w-80" />
    </div>
    <Box className="h-10 w-full sm:w-44 rounded-xl" />
  </div>
);

const StatCards: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
    {Array.from({ length: count }).map((_, i) => (
      <Card key={i}>
        <div className="flex items-center gap-4">
          <Box className="w-12 h-12 rounded-xl shrink-0" />
          <div className="flex-1 min-w-0">
            <Box className="h-4 w-24 mb-2" />
            <Box className="h-5 w-16" />
          </div>
        </div>
      </Card>
    ))}
  </div>
);

const TableBlock: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 shadow-sm backdrop-blur-[1.5px] dark:border-slate-700 dark:bg-[#0D1B30]/90">
    {/* رأس الجدول — يظهر على الشاشات الكبيرة فقط، تماماً مثل الجداول الحقيقية */}
    <div className="hidden lg:flex items-center gap-4 p-4 bg-secondaryLighter/20 dark:bg-primary/20">
      {['w-32', 'w-24', 'w-20', 'w-20', 'w-24'].map((w, i) => (
        <Box key={i} className={`h-4 ${w}`} />
      ))}
    </div>
    <div className="divide-y divide-secondaryLighter/40 dark:divide-primary/20">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 sm:gap-4 p-4">
          <Box className="w-10 h-10 rounded-lg shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <Box className="h-4 w-1/2 max-w-55" />
            <Box className="h-3 w-1/3 max-w-40" />
          </div>
          <Box className="hidden sm:block h-4 w-20 shrink-0" />
          <Box className="h-8 w-8 rounded-lg shrink-0" />
        </div>
      ))}
    </div>
  </div>
);

const CardGrid: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div className="grid gap-4 sm:gap-6 grid-cols-[repeat(auto-fit,minmax(160px,1fr))] sm:grid-cols-[repeat(auto-fit,minmax(230px,1fr))]">
    {Array.from({ length: count }).map((_, i) => (
      <Card key={i} className="p-0! overflow-hidden">
        <Box className="h-32 w-full rounded-none" />
        <div className="p-4 space-y-2">
          <Box className="h-4 w-3/4 mx-auto" />
          <Box className="h-3 w-1/2 mx-auto" />
        </div>
      </Card>
    ))}
  </div>
);

const PageSkeleton: React.FC<{ variant?: Variant; rows?: number }> = ({
  variant = 'page',
  rows,
}) => {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="min-h-screen bg-transparent p-4 font-cairo sm:p-6 lg:p-8"
    >
      {/* النص الوحيد — مخفي بصرياً وبيحترم اللغة الحالية */}
      <span className="sr-only">{t('common.loading')}</span>

      {variant === 'document' ? (
        <div className="w-full max-w-2xl mx-auto">
          <Card className="p-6! sm:p-8!">
            <div className="flex flex-col sm:flex-row justify-between gap-4 mb-6">
              <div className="space-y-2">
                <Box className="h-8 w-32" />
                <Box className="h-4 w-52" />
                <Box className="h-3 w-40" />
              </div>
              <Box className="h-14 w-28 rounded-xl" />
            </div>
            <Box className="h-20 w-full mb-6 rounded-xl" />
            <div className="space-y-3 mb-6">
              {Array.from({ length: 4 }).map((_, i) => (
                <Box key={i} className="h-10 w-full" />
              ))}
            </div>
            <div className="flex justify-end">
              <Box className="h-12 w-48 rounded-xl" />
            </div>
          </Card>
        </div>
      ) : (
        <>
          <HeaderBlock />

          {(variant === 'page' || variant === 'detail') && (
            <StatCards count={variant === 'detail' ? 3 : 4} />
          )}

          {variant === 'cards' && <CardGrid />}

          {(variant === 'page' ||
            variant === 'table' ||
            variant === 'detail') && (
            <TableBlock rows={rows ?? (variant === 'detail' ? 4 : 6)} />
          )}
        </>
      )}
    </div>
  );
};

export default PageSkeleton;
