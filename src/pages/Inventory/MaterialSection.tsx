import React, { useRef, useEffect } from 'react'; // إضافة useEffect
import { useQueryClient } from '@tanstack/react-query'; // إضافة hook
import { LuPlus, LuMinus, LuChevronRight, LuChevronLeft } from 'react-icons/lu';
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
  onAdd?: () => void;
  isWithdraw?: boolean;
  tableName: 'materials' | 'dyes';
  queryKeyToInvalidate: string; // الخاصية المطلوبة
}

export const MaterialSection = <T extends InventoryItem>({
  title,
  data = [],
  icon,
  defaultMaxStock,
  addLabel,
  onAdd,
  isWithdraw = false,
  tableName,
  queryKeyToInvalidate, // مستخدمة الآن
}: MaterialSectionProps<T>) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient(); // استخدام الـ client
  const { t } = useLang();
  const safeData = Array.isArray(data) ? data : [];

  // استخدام الخاصية فعلياً: تحديث البيانات عند الحاجة أو عند تغير المفتاح
  useEffect(() => {
    if (queryKeyToInvalidate) {
      queryClient.invalidateQueries({ queryKey: [queryKeyToInvalidate] });
    }
  }, [queryKeyToInvalidate, queryClient]);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const firstCard = scrollRef.current.querySelector('[data-card="item"]');
      const cardWidth = firstCard
        ? (firstCard as HTMLElement).offsetWidth
        : 300;
      const gap = 16;
      const scrollAmount = cardWidth + gap;

      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };

  return (
    <section className="mb-10 relative">
      <div className="flex flex-wrap justify-between gap-3 mb-4 items-center px-2 sm:px-4 text-primary dark:text-surface">
        <h3 className="text-base sm:text-lg font-bold">{title}</h3>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAdd?.();
          }}
          className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl font-bold text-sm sm:text-base flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-lg"
        >
          {isWithdraw ? <LuMinus /> : <LuPlus />}
          <span>{addLabel}</span>
        </button>
      </div>

      <div className="relative group px-2">
        <button
          onClick={() => scroll('left')}
          className="absolute -left-2 top-1/2 -translate-y-1/2 z-20 hidden cursor-pointer md:flex p-3 bg-white/90 backdrop-blur shadow-md rounded-full border border-gray-100 hover:bg-gray-50 transition-all duration-300"
        >
          <LuChevronLeft size={20} />
        </button>

        <div
          ref={scrollRef}
          className="flex overflow-x-auto gap-4 snap-x no-scrollbar pb-4 pt-2 px-2"
          style={{ scrollBehavior: 'smooth' }}
        >
          {safeData.length === 0 ? (
            <div className="w-full text-center p-8 bg-surface dark:bg-primaryDark rounded-xl text-gray-500">
              {t('inventory.empty')}
            </div>
          ) : (
            safeData.map((item) => (
              <div
                key={item.id}
                data-card="item"
                className="flex-shrink-0 w-[85%] sm:w-[45%] md:w-[30%] lg:w-[23%] snap-start transition-all duration-500"
              >
                <div className="pointer-events-none h-full">
                  <RawMaterialCard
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
                </div>
              </div>
            ))
          )}
        </div>

        <button
          onClick={() => scroll('right')}
          className="absolute -right-2 top-1/2 -translate-y-1/2 z-20 cursor-pointer hidden md:flex p-3 bg-white/90 backdrop-blur shadow-md rounded-full border border-gray-100 hover:bg-gray-50 transition-all duration-300"
        >
          <LuChevronRight size={20} />
        </button>
      </div>
    </section>
  );
};

export default MaterialSection;
