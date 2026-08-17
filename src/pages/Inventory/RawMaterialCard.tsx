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
  name, amount, unit, color, statusLabel, statusType, percentage, icon: Icon, isDye
}) => {
  // حماية إضافية: حتى لو وصلت نسبة غير صالحة (NaN / سالبة / أكبر من 100)
  // يبقى الشريط ضمن حدوده بدل ما يظهر فارغاً أو يتجاوز الحاوية
  const safePercentage = Number.isFinite(percentage)
    ? Math.min(100, Math.max(0, percentage))
    : 0;

  return (
    <div className="bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-secondaryDark rounded-2xl p-5 flex flex-col items-center text-center relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1">
      {statusLabel && (
        <span className={`absolute top-3 left-3 px-2 py-0.5 rounded text-[10px] font-bold ${
          statusType === 'reorder' ? 'bg-error/10 text-error' : 'bg-success/10 text-success'
        }`}>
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

      <h4 className="font-bold text-primary dark:text-surface text-sm mb-1">{name}</h4>
      <div className="flex items-baseline gap-1 mb-4">
        <span className="text-xl font-black text-primary">{amount}</span>
        <span className="text-[10px] text-secondary font-bold">{unit}</span>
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