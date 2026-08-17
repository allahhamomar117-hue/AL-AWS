import React from 'react';
import { LuPlus } from 'react-icons/lu';
import ProductCard from './ProductCard';
import { useLang } from '../../shared/hooks/useLang';

import type { ProductItem } from './useInventory';

interface ProductSectionProps {
  title: string;
  data?: ProductItem[];
  addLabel: string;
  onAdd: () => void;
  onRefresh: () => void; // إضافة دالة التحديث للمكون
}

const ProductSection: React.FC<ProductSectionProps> = ({
  title,
  data = [],
  addLabel,
  onAdd,
  onRefresh,
}) => {
  const { t } = useLang();

  return (
    <section className="mb-10">
      <div className="flex flex-wrap justify-between gap-3 mb-4 items-center text-primary dark:text-surface">
        <h3 className="text-base sm:text-lg font-bold">{title}</h3>
        <button
          type="button"
          onClick={onAdd}
          className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl font-bold text-sm sm:text-base flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-lg"
        >
          <LuPlus className="w-4 h-4 stroke-[3]" /> {addLabel}
        </button>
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
          <p className="col-span-full text-center py-4 text-gray-500">
            {t('inventory.empty_products')}
          </p>
        )}
      </div>
    </section>
  );
};

export default ProductSection;
