import React, { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query'; // إضافة hook
import { LuArrowDownToLine, LuArrowUpFromLine, LuPlus } from 'react-icons/lu';
import RawMaterialCard from './RawMaterialCard';
import { useLang } from '../../shared/hooks/useLang';
import { getStockPercentage } from './stockUtils';

interface InventoryItem {
  id: string | number;
  name: string;
  amount: number;
  unit: string;
  color?: string;
  max_stock?: number | null;
}

interface MaterialSectionProps<T extends InventoryItem> {
  title: string;
  data: T[] | undefined;
  icon: React.ElementType;
  /** الحد الأقصى الافتراضي للمخزون عند غياب max_stock بقاعدة البيانات */
  defaultMaxStock: number;
  addLabel: string;
  createLabel: string;
  withdrawLabel: string;
  onCreate: () => void;
  onAdd?: () => void;
  onWithdraw?: () => void;
  tableName: 'materials' | 'dyes';
  queryKeyToInvalidate: string; // الخاصية المطلوبة
}

export const MaterialSection = <T extends InventoryItem>({
  title,
  data = [],
  icon,
  defaultMaxStock,
  tableName,
  queryKeyToInvalidate, // مستخدمة الآن
  addLabel,
  createLabel,
  withdrawLabel,
  onCreate,
  onAdd,
  onWithdraw,
}: MaterialSectionProps<T>) => {
  const queryClient = useQueryClient(); // استخدام الـ client
  const { t } = useLang();
  const safeData = Array.isArray(data) ? data : [];

  // استخدام الخاصية فعلياً: تحديث البيانات عند الحاجة أو عند تغير المفتاح
  useEffect(() => {
    if (queryKeyToInvalidate) {
      queryClient.invalidateQueries({ queryKey: [queryKeyToInvalidate] });
    }
  }, [queryKeyToInvalidate, queryClient]);

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCreate}
            className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            <LuPlus aria-hidden="true" />
            {createLabel}
          </button>
          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              className="flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white transition hover:bg-emerald-800 sm:text-sm"
            >
              <LuArrowDownToLine aria-hidden="true" />
              {addLabel}
            </button>
          )}
          {onWithdraw && (
            <button
              type="button"
              onClick={onWithdraw}
              className="flex min-h-10 items-center gap-2 rounded-lg bg-rose-700 px-3 text-xs font-bold text-white transition hover:bg-rose-800 sm:text-sm"
            >
              <LuArrowUpFromLine aria-hidden="true" />
              {withdrawLabel}
            </button>
          )}
        </div>
      </div>
      {safeData.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t('inventory.empty')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {safeData.map((item) => (
            <RawMaterialCard
              key={item.id}
              name={item.name}
              amount={String(item.amount)}
              unit={item.unit}
              color={item.color}
              percentage={getStockPercentage(
                item.amount,
                item.max_stock,
                defaultMaxStock
              )}
              icon={icon}
              isDye={tableName === 'dyes'}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default MaterialSection;
