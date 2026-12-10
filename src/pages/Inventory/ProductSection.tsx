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
  onOpenProduct: (product: ProductItem) => void;
}

const ProductSection: React.FC<ProductSectionProps> = ({
  title,
  data = [],
  addLabel,
  onAdd,
  onOpenProduct,
}) => {
  const { t } = useLang();

  return (
    <section className="mb-10">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-slate-900">
        <h3 className="text-lg font-bold">{title}</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onAdd}
            className="ui-button ui-button-secondary px-3 text-sm"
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
              name={item.name}
              image={item.image}
              stock={String(item.stock)}
              maxStock={item.max_stock}
              onOpen={() => onOpenProduct(item)}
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
