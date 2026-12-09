import React from 'react';
import { LuArrowDownToLine, LuArrowUpFromLine, LuPlus } from 'react-icons/lu';
import ProductCard from './ProductCard';
import { useLang } from '../../shared/hooks/useLang';

import type { ProductItem } from './useInventory';

interface ProductSectionProps {
  title: string;
  data?: ProductItem[];
  addLabel: string;
  onAdd: () => void;
  receiveLabel: string;
  withdrawLabel: string;
  onReceive: () => void;
  onWithdraw: () => void;
  onRefresh: () => void; // إضافة دالة التحديث للمكون
}

const ProductSection: React.FC<ProductSectionProps> = ({
  title,
  data = [],
  addLabel,
  onAdd,
  receiveLabel,
  withdrawLabel,
  onReceive,
  onWithdraw,
  onRefresh,
}) => {
  const { t } = useLang();

  return (
    <section className="mb-10">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-slate-900">
        <h3 className="text-lg font-bold">{title}</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onReceive}
            className="flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white transition hover:bg-emerald-800 sm:text-sm"
          >
            <LuArrowDownToLine aria-hidden="true" />
            {receiveLabel}
          </button>
          <button
            type="button"
            onClick={onWithdraw}
            className="flex min-h-10 items-center gap-2 rounded-lg bg-rose-700 px-3 text-xs font-bold text-white transition hover:bg-rose-800 sm:text-sm"
          >
            <LuArrowUpFromLine aria-hidden="true" />
            {withdrawLabel}
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            <LuPlus aria-hidden="true" />
            {addLabel}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:gap-6 grid-cols-[repeat(auto-fit,minmax(160px,1fr))] sm:grid-cols-[repeat(auto-fit,minmax(230px,1fr))]">
        {Array.isArray(data) && data.length > 0 ? (
          data.map((item, i) => (
            <ProductCard
              key={item.id || i}
              id={item.id || i}
              name={item.name}
              image={item.image}
              stock={String(item.stock)}
              maxStock={item.max_stock}
              onRefresh={onRefresh} // تمرير الدالة للبطاقة
            />
          ))
        ) : (
          <p className="col-span-full rounded-xl border border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
            {t('inventory.empty_products')}
          </p>
        )}
      </div>
    </section>
  );
};

export default ProductSection;
