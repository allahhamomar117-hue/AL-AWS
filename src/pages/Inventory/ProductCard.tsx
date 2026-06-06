import React, { useState, useRef, useEffect } from 'react';
import { LuEllipsisVertical } from 'react-icons/lu';

import EditProductModal from './EditProductModal';
import DeleteProductModal from './DeleteProductModal';

interface ProductCardProps {
  id: string | number;
  name: string;
  stock: string;
  image: string;
  onRefresh: () => void; // دالة التحديث
  status?: string;
  isWarning?: boolean;
  isScroll?: boolean;
}

const cardBase =
  'bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-secondaryDark rounded-2xl shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 cursor-pointer';

const cardWidth = 'min-w-[calc(100%/3-1rem)]';

const ProductCard: React.FC<ProductCardProps> = ({
  id, name, stock, image, onRefresh, status, isWarning, isScroll,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<'add' | 'edit' | 'delete' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setIsMenuOpen(false);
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
      <div className={`${cardBase} ${isScroll ? cardWidth : ''} flex flex-col group snap-start relative`}>
        <div className="h-40 overflow-hidden relative rounded-t-2xl">
          <img src={image} alt={name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
          {status && (
            <span className={`absolute top-2 right-2 px-2 py-1 rounded text-[10px] font-bold ${isWarning ? 'bg-error/10 text-error' : 'bg-success/10 text-success'}`}>
              {status}
            </span>
          )}
        </div>

        <div className="p-4 flex flex-col items-center text-center flex-1">
          <h4 className="font-bold text-primary dark:text-surface mb-2">{name}</h4>
          <div className="text-xs mb-4 text-gray-700 dark:text-gray-300">مخزون: <span className="font-bold">{stock}</span></div>

          <div className="w-full flex items-center justify-between mt-auto pt-2 border-t border-secondaryLighter dark:border-secondaryDark relative">
            <div ref={menuRef} className="relative flex items-center">
              <LuEllipsisVertical 
                className="cursor-pointer hover:text-primary transition text-gray-600 dark:text-gray-400" 
                size={20}
                onClick={(e) => { e.stopPropagation(); setIsMenuOpen(!isMenuOpen); }}
              />
              
              {isMenuOpen && (
                <div className="absolute bottom-8 right-0 mb-1 w-32 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden z-50" dir="rtl">
                  <button onClick={(e) => { e.stopPropagation(); handleOpenModal('edit'); }} className="w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700">تعديل</button>
                  <button onClick={(e) => { e.stopPropagation(); handleOpenModal('delete'); }} className="w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30">حذف منتج</button>
                </div>
              )}
            </div>

            <div className="h-1 flex-1 mx-4 rounded-full bg-secondaryLighter dark:bg-primary overflow-hidden">
              <div className={`${isWarning ? 'bg-error' : 'bg-success'} h-full w-1/2`} />
            </div>
          </div>
        </div>
      </div>

      <EditProductModal isOpen={activeModal === 'edit'} onClose={closeModal} onSuccess={onRefresh} productId={id} currentData={{ name, stock, image }} />
      <DeleteProductModal isOpen={activeModal === 'delete'} onClose={closeModal} onSuccess={onRefresh} productId={id} productName={name} />
    </>
  );
};

export default ProductCard;