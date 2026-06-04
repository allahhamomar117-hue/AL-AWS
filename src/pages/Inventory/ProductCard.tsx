import React from 'react';
import { LuEllipsisVertical } from 'react-icons/lu';

interface ProductCardProps {
  name: string;
  stock: string;
  image: string;
  status?: string;
  isWarning?: boolean;
  isScroll?: boolean;
}

const cardBase =
  'bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-secondaryDark rounded-2xl shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 cursor-pointer';

const cardWidth = 'min-w-[calc(100%/3-1rem)]';

const ProductCard: React.FC<ProductCardProps> = ({
  name,
  stock,
  image,
  status,
  isWarning,
  isScroll,
}) => {
  return (
    <div
      className={`${cardBase} ${
        isScroll ? cardWidth : ''
      } overflow-hidden flex flex-col group snap-start`}
    >
      {/* Image */}
      <div className="h-40 overflow-hidden relative">
        <img
          src={image}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
        />

        {status && (
          <span
            className={`absolute top-2 right-2 px-2 py-1 rounded text-[10px] font-bold ${
              isWarning ? 'bg-error/10 text-error' : 'bg-success/10 text-success'
            }`}
          >
            {status}
          </span>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col items-center text-center flex-1">
        <h4 className="font-bold text-primary dark:text-surface mb-2">
          {name}
        </h4>

        <div className="text-xs mb-4">
          مخزون: <span className="font-bold">{stock}</span>
        </div>

        <div className="w-full flex items-center justify-between mt-auto pt-2 border-t border-secondaryLighter dark:border-secondaryDark">
          <LuEllipsisVertical className="cursor-pointer hover:text-primary transition" />

          <div className="h-1 flex-1 mx-4 rounded-full bg-secondaryLighter dark:bg-primary overflow-hidden">
            <div
              className={`${
                isWarning ? 'bg-error' : 'bg-success'
              } h-full w-1/2`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;