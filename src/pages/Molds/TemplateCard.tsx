import React from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { FiLayers } from 'react-icons/fi';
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
    case 'ready':
      return 'bg-emerald-500';
    case 'maintenance':
      return 'bg-red-400';
    case 'waiting':
      return 'bg-amber-400';
    case 'active':
      return 'bg-blue-500';
    case 'review':
      return 'bg-purple-500';
    default:
      return 'bg-slate-400';
  }
};

// دالة ذكية لاختيار الأيقونة المناسبة بناءً على النوع الممرر في البيانات
const renderIcon = (iconType: string | undefined) => {
  const iconClasses = 'w-5 h-5';
  switch (iconType) {
    default:
      return <FiLayers className={iconClasses} />;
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
}) => {
  const { t } = useLang();
  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-xl border border-slate-200 border-r-4 bg-white p-3 shadow-sm transition hover:border-primary-300 hover:shadow-md ${getMachineBorderColor(department)}`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h4 className="truncate text-sm font-extrabold text-slate-900">
            {title}
          </h4>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700">
            <span className={`h-2 w-2 rounded-full ${getStatusDot(status)}`} />
            {statusText}
          </span>
        </div>
        <p className="mt-1 truncate text-xs text-slate-500">
          {department || t('molds.undefined_machine')} · {infoLabel}: {infoValue}
          {code ? ` · ${code}` : ''}
        </p>
      </div>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primaryLight/10 text-primary dark:bg-primary/40 dark:text-primaryLight">
        {renderIcon(iconType)}
      </div>
    </div>
  );
};
