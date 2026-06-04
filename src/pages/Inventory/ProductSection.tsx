// src/pages/Inventory/ProductSection.tsx

import React from 'react';
import { LuPlus } from 'react-icons/lu';
import ProductCard from './ProductCard';

import type { ProductItem } from './useInventory';

interface ProductSectionProps {
  title: string;
  data?: ProductItem[]; // جعل البيانات اختيارية
  addLabel: string;
  onAdd: () => void;
}

const ProductSection: React.FC<ProductSectionProps> = ({
  title,
  data = [], // قيمة افتراضية مصفوفة فارغة
  addLabel,
  onAdd,
}) => {
  return (
    <section className="mb-10">
      {/* Header */}
      <div className="flex justify-between mb-4 items-center">
        <h3 className="text-lg font-bold">{title}</h3>

        <button
          type="button"
          onClick={onAdd}
          className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer
           px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all duration-300
           hover:scale-105 hover:shadow-lg hover:animate-pulse"
        >
          <LuPlus className="w-4 h-4 stroke-[3]" /> {addLabel}
        </button>
      </div>

      {/* Content (Auto Responsive Grid) */}
      <div className="grid gap-6 grid-cols-[repeat(auto-fit,minmax(230px,1fr))]">
        {/* التحقق من النوع ومعالجة الحالة الفارغة */}
        {Array.isArray(data) && data.length > 0 ? (
          data.map((item, i) => (
            <ProductCard 
              key={(item as any).id || i} // استخدام ID إذا توفر
              name={item.name}
              image={item.image}
              stock={String(item.stock)}
            />
          ))
        ) : (
          <p className="col-span-full text-center py-4 text-gray-500">لا توجد منتجات للعرض</p>
        )}
      </div>
    </section>
  );
};

export default ProductSection;