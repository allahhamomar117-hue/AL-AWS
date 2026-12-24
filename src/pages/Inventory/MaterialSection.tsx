import React from 'react';
import { LuPlus } from 'react-icons/lu';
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
  createLabel: string;
  onCreate: () => void;
  onOpenItem: (id: string | number) => void;
  tableName: 'materials' | 'dyes';
}

export const MaterialSection = <T extends InventoryItem>({
  title,
  data = [],
  icon,
  defaultMaxStock,
  tableName,
  createLabel,
  onCreate,
  onOpenItem,
}: MaterialSectionProps<T>) => {
  const { t } = useLang();
  const safeData = Array.isArray(data) ? data : [];

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onCreate}
            className="ui-button ui-button-secondary px-3 text-sm"
          >
            <LuPlus aria-hidden="true" />
            {createLabel}
          </button>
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
              onOpen={() => onOpenItem(item.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default MaterialSection;
