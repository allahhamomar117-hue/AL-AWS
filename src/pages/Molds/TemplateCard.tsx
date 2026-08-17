import React from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { 
  FiLayers, 
  FiEdit3,
  FiTrash2 // ✅ تم استيراد أيقونة الحذف
} from 'react-icons/fi';
import type { TemplateCardProps } from './types';

// دالة لتحديد لون الطرف (الماكينة) بناءً على الرقم الموجود في الاسم
const getMachineBorderColor = (department: string) => {
  if (!department) return 'border-slate-300';
  if (department.includes('580')) return 'border-white dark:border-white';
  if (department.includes('380')) return 'border-blue-900 dark:border-blue-800';
  if (department.includes('300')) return 'border-orange-500';
  if (department.includes('130')) return 'border-blue-400 dark:border-blue-300';
  return 'border-slate-300'; 
};

// دالة لتلوين نقطة الحالة الجمالية
const getStatusDot = (status: TemplateCardProps['status']) => {
  switch (status) {
    case 'ready': return 'bg-emerald-500';
    case 'maintenance': return 'bg-red-400';
    case 'waiting': return 'bg-amber-400';
    case 'active': return 'bg-blue-500';
    case 'review': return 'bg-purple-500';
    default: return 'bg-slate-400';
  }
};

// دالة ذكية لاختيار الأيقونة المناسبة بناءً على النوع الممرر في البيانات
const renderIcon = (iconType: string | undefined) => {
  const iconClasses = "w-5 h-5";
  switch (iconType) {
    default: return <FiLayers className={iconClasses} />;
  }
};

export const TemplateCard: React.FC<TemplateCardProps> = ({
  title,
  status,
  statusText,
  infoLabel,
  infoValue,
  department,
  iconType,
  code,
  onEdit,   // ✅ استلام دالة التعديل
  onDelete, // ✅ استلام دالة الحذف
}) => {
  const { t } = useLang();
  return (
    <div
      className={`
        bg-surface dark:bg-primaryDark
        rounded-3xl p-5 border-r-4
        ${getMachineBorderColor(department)}
        shadow-sm min-h-[200px]
        flex flex-col justify-between
        transition-all duration-300
        hover:shadow-xl hover:-translate-y-1
      `}
    >
      {/* TOP: الحالة والماكينة العليا والأيقونة */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${getStatusDot(status)}`} />
          <span className="text-xs font-semibold text-primary dark:text-surface">
            {statusText}
          </span>
        </div>

        <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-primaryLight/10 dark:bg-primary/40 text-primary dark:text-primaryLight">
          {renderIcon(iconType)}
        </div>
      </div>

      {/* MIDDLE: عنوان القالب وبيانات التحديث المستلمة */}
      <div className="mt-4 flex-1 flex flex-col justify-center">
        <h4 className="text-base font-extrabold leading-6 text-primary dark:text-surface mb-2">
          {title}
        </h4>
        <p className="text-xs text-secondaryLight dark:text-secondaryLight/70">
          {infoLabel}: <span className="font-medium text-secondary dark:text-surface/90 mr-1">{infoValue}</span>
        </p>
      </div>

      {/* BOTTOM: عرض الماكينة مع الكود (إن وُجد) وأزرار التحكم */}
      <div className="mt-4 pt-3 border-t border-secondaryLighter dark:border-primary flex items-center justify-between">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-bold text-primary dark:text-surface">
            {department || t('molds.undefined_machine')}
          </span>
          {code && (
            <span className="text-[10px] font-mono text-secondary dark:text-secondaryLight/80 bg-slate-100 dark:bg-primary px-1.5 py-0.5 rounded">
              {code}
            </span>
          )}
        </div>

        {/* ✅ أزرار التحكم (تعديل وحذف) متجاورة ومتناسقة */}
        <div className="flex items-center gap-1">
          {/* زر التعديل */}
          <button 
            onClick={onEdit}
            className="p-2 rounded-xl text-secondary dark:text-secondaryLight hover:bg-primaryLight/10 dark:hover:bg-primary/40 hover:text-primary dark:hover:text-primaryLight transition-all duration-200"
            title={t('molds.edit_mold')}
          >
            <FiEdit3 className="w-4 h-4" />
          </button>

          {/* زر الحذف */}
          {onDelete && (
            <button 
              onClick={onDelete}
              className="p-2 rounded-xl text-secondary dark:text-secondaryLight hover:bg-error/10 dark:hover:bg-error/20 hover:text-error dark:hover:text-error transition-all duration-200"
              title={t('molds.delete_mold')}
            >
              <FiTrash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};