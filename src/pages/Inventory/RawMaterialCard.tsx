import React from 'react';
import { isLowStock } from './stockUtils';

interface RawMaterialCardProps {
  name: string;
  amount: string;
  unit: string;
  color?: string;
  statusLabel?: string;
  statusType?: 'reorder' | 'high' | 'normal';
  percentage: number;
  icon: React.ElementType;
  isDye?: boolean;
  onOpen: () => void;
}

const RawMaterialCard: React.FC<RawMaterialCardProps> = ({
  name,
  amount,
  unit,
  color,
  statusLabel,
  statusType,
  percentage,
  icon: Icon,
  isDye,
  onOpen,
}) => {
  // حماية إضافية: حتى لو وصلت نسبة غير صالحة (NaN / سالبة / أكبر من 100)
  // يبقى الشريط ضمن حدوده بدل ما يظهر فارغاً أو يتجاوز الحاوية
  const safePercentage = Number.isFinite(percentage)
    ? Math.min(100, Math.max(0, percentage))
    : 0;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 text-start shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-slate-700 dark:bg-slate-900 sm:p-5"
      aria-label={`${name}: ${amount} ${unit}`}
    >
      {statusLabel && (
        <span
          className={`absolute top-3 left-3 px-2 py-0.5 rounded text-[10px] font-bold ${
            statusType === 'reorder'
              ? 'bg-error/10 text-error'
              : 'bg-success/10 text-success'
          }`}
        >
          {statusLabel}
        </span>
      )}

      {/* دائرة اللون مع الأيقونة */}
      <div
        className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl shadow-sm ${isDye ? 'rotate-3' : ''}`}
        style={{ backgroundColor: color || '#e5e7eb' }}
      >
        <Icon className="w-7 h-7 text-white drop-shadow-md" />
      </div>

      <h4 className="mb-2 min-h-10 wrap-break-word text-sm font-bold leading-5 text-slate-900 dark:text-slate-100">
        {name}
      </h4>
      <div className="mb-4 flex min-w-0 items-baseline gap-1">
        <span className="text-xl font-black tabular-nums text-slate-900 dark:text-slate-100">{amount}</span>
        <span className="shrink-0 text-xs font-bold text-slate-500 dark:text-slate-400">{unit}</span>
      </div>

      <div className="w-full h-1.5 bg-gray-100 dark:bg-primary rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            statusType === 'reorder' || isLowStock(safePercentage)
              ? 'bg-error'
              : 'bg-success'
          }`}
          style={{ width: `${safePercentage}%` }}
          role="progressbar"
          aria-valuenow={Math.round(safePercentage)}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
    </button>
  );
};

export default RawMaterialCard;
