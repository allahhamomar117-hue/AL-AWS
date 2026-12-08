import React, { useState, useRef, useEffect } from 'react';
import { LuEllipsisVertical } from 'react-icons/lu';

import EditProductModal from './EditProductModal';
import DeleteProductModal from './DeleteProductModal';
import { useLang } from '../../shared/hooks/useLang';
import {
  DEFAULT_MAX_PRODUCT,
  PRODUCT_IMAGE_FALLBACK,
  getStockPercentage,
  isLowStock,
  resolveImageSrc,
} from './stockUtils';

interface ProductCardProps {
  id: string | number;
  name: string;
  stock: string;
  image: string;
  onRefresh: () => void; // دالة التحديث
  status?: string;
  isWarning?: boolean;
  isScroll?: boolean;
  maxStock?: number | null;
}

const cardBase =
  'border border-slate-200 bg-white rounded-xl shadow-sm transition-shadow hover:shadow-md cursor-pointer';

const cardWidth = 'min-w-[calc(100%/3-1rem)]';

const ProductCard: React.FC<ProductCardProps> = ({
  id,
  name,
  stock,
  image,
  onRefresh,
  status,
  isWarning,
  isScroll,
  maxStock,
}) => {
  const { t } = useLang();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<
    'add' | 'edit' | 'delete' | null
  >(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // نبدأ من الرابط بعد تنظيفه، ونعود للصورة البديلة إذا فشل التحميل فعلياً
  const [imgSrc, setImgSrc] = useState(() => resolveImageSrc(image));

  // إعادة المحاولة عند تغيّر صورة المنتج (مثلاً بعد التعديل)
  useEffect(() => {
    setImgSrc(resolveImageSrc(image));
  }, [image]);

  const stockPercentage = getStockPercentage(
    stock,
    maxStock,
    DEFAULT_MAX_PRODUCT
  );
  const lowStock = isWarning ?? isLowStock(stockPercentage);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node))
        setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleOpenModal = (type: 'add' | 'edit' | 'delete') => {
    setActiveModal(type);
    setIsMenuOpen(false);
  };

  const closeModal = () => setActiveModal(null);

  return (
    <>
      <div
        className={`${cardBase} ${isScroll ? cardWidth : ''} flex flex-col group snap-start relative`}
      >
        <div className="h-40 overflow-hidden relative rounded-t-2xl bg-secondaryLighter dark:bg-primary">
          <img
            src={imgSrc}
            alt={name}
            width={240}
            height={160}
            loading="lazy"
            decoding="async"
            onError={() => {
              // المنتجات القديمة/المزروعة قد تحمل مسارات لم تعد موجودة
              if (imgSrc !== PRODUCT_IMAGE_FALLBACK)
                setImgSrc(PRODUCT_IMAGE_FALLBACK);
            }}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          {status && (
            <span
              className={`absolute top-2 right-2 px-2 py-1 rounded text-[10px] font-bold ${lowStock ? 'bg-error/10 text-error' : 'bg-success/10 text-success'}`}
            >
              {status}
            </span>
          )}
        </div>

        <div className="p-4 flex flex-col items-center text-center flex-1">
          <h4 className="font-bold text-primary dark:text-surface mb-2">
            {name}
          </h4>
          <div className="text-xs mb-4 text-gray-700 dark:text-gray-300">
            {t('inventory.stock_label')}{' '}
            <span className="font-bold">{stock}</span>
          </div>

          <div className="w-full flex items-center justify-between mt-auto pt-2 border-t border-secondaryLighter dark:border-secondaryDark relative">
            <div ref={menuRef} className="relative flex items-center">
              <LuEllipsisVertical
                className="cursor-pointer hover:text-primary transition text-gray-600 dark:text-gray-400"
                size={20}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMenuOpen(!isMenuOpen);
                }}
              />

              {isMenuOpen && (
                <div className="absolute bottom-8 right-0 mb-1 w-32 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden z-50">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenModal('edit');
                    }}
                    className="w-full text-start px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    {t('common.edit')}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenModal('delete');
                    }}
                    className="w-full text-start px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30"
                  >
                    {t('common.delete')}
                  </button>
                </div>
              )}
            </div>

            <div className="h-1 flex-1 mx-4 rounded-full bg-secondaryLighter dark:bg-primary overflow-hidden">
              <div
                className={`${lowStock ? 'bg-error' : 'bg-success'} h-full rounded-full transition-all duration-500`}
                style={{ width: `${stockPercentage}%` }}
                role="progressbar"
                aria-valuenow={Math.round(stockPercentage)}
                aria-valuemin={0}
                aria-valuemax={100}
              />
            </div>
          </div>
        </div>
      </div>

      <EditProductModal
        isOpen={activeModal === 'edit'}
        onClose={closeModal}
        onSuccess={onRefresh}
        productId={id}
        currentData={{ name, stock, image }}
      />
      <DeleteProductModal
        isOpen={activeModal === 'delete'}
        onClose={closeModal}
        onSuccess={onRefresh}
        productId={id}
        productName={name}
      />
    </>
  );
};

export default ProductCard;
