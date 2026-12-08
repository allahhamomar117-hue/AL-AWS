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
}) => {
  // حماية إضافية: حتى لو وصلت نسبة غير صالحة (NaN / سالبة / أكبر من 100)
  // يبقى الشريط ضمن حدوده بدل ما يظهر فارغاً أو يتجاوز الحاوية
  const safePercentage = Number.isFinite(percentage)
    ? Math.min(100, Math.max(0, percentage))
    : 0;

  return (
    <div className="relative flex flex-col items-center overflow-hidden rounded-xl border border-slate-200 bg-white p-5 text-center transition-shadow hover:shadow-md">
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
        className={`w-14 h-14 rounded-2xl mb-4 flex items-center justify-center shadow-md ${isDye ? 'rotate-3' : ''}`}
        style={{ backgroundColor: color || '#e5e7eb' }}
      >
        <Icon className="w-7 h-7 text-white drop-shadow-md" />
      </div>

      <h4 className="mb-1 text-sm font-bold text-slate-900">{name}</h4>
      <div className="flex items-baseline gap-1 mb-4">
        <span className="text-xl font-black text-slate-900">{amount}</span>
        <span className="text-[10px] font-bold text-slate-500">{unit}</span>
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
    </div>
  );
};

export default RawMaterialCard;
