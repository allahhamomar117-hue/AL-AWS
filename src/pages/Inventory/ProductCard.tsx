import React, { useState, useEffect } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import {
  DEFAULT_MAX_PRODUCT,
  PRODUCT_IMAGE_FALLBACK,
  getProductImageFallback,
  getStockPercentage,
  isLowStock,
  resolveImageSrc,
} from './stockUtils';

interface ProductCardProps {
  name: string;
  stock: string;
  image: string;
  onOpen: () => void;
  status?: string;
  isWarning?: boolean;
  isScroll?: boolean;
  maxStock?: number | null;
}

const cardBase =
  'interactive-card cursor-pointer rounded-2xl border border-slate-200/80 bg-white shadow-sm';

const cardWidth = 'min-w-[calc(100%/3-1rem)]';

const ProductCard: React.FC<ProductCardProps> = ({
  name,
  stock,
  image,
  onOpen,
  status,
  isWarning,
  isScroll,
  maxStock,
}) => {
  const { t } = useLang();
  const [imgSrc, setImgSrc] = useState(() => resolveImageSrc(image, name));

  useEffect(() => {
    setImgSrc(resolveImageSrc(image, name));
  }, [image, name]);

  const stockPercentage = getStockPercentage(
    stock,
    maxStock,
    DEFAULT_MAX_PRODUCT
  );
  const lowStock = isWarning ?? isLowStock(stockPercentage);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${name}: ${t('inventory.stock_label')} ${stock}`}
      className={`${cardBase} ${isScroll ? cardWidth : ''} flex flex-col group snap-start relative text-start`}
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
            const productFallback = getProductImageFallback(name);
            if (imgSrc !== productFallback) setImgSrc(productFallback);
            else if (imgSrc !== PRODUCT_IMAGE_FALLBACK)
              setImgSrc(PRODUCT_IMAGE_FALLBACK);
          }}
          className="w-full h-full object-cover"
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
          <div className="h-1 w-full rounded-full bg-secondaryLighter dark:bg-primary overflow-hidden">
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
    </button>
  );
};

export default ProductCard;
