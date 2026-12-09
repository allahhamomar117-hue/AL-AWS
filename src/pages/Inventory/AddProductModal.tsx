// src/pages/Inventory/AddProductModal.tsx

import React, { useState } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

// 1️⃣ استيراد الـ Interface كـ type متوافق مع إعدادات verbatimModuleSyntax
import type { CreateProductDto } from './useInventory';

interface AddProductModalProps {
  isOpen: boolean;
  isSaving: boolean;
  onClose: () => void;
  // ملاحظة: تأكد من تعديل CreateProductDto في ملف useInventory ليقبل File في حقل image
  onSave: (data: CreateProductDto) => Promise<string | null>;
}

const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  isSaving,
  onClose,
  onSave,
}) => {
  const { t } = useLang();
  const [name, setName] = useState('');
  const [stock, setStock] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // التحقق من تعبئة الحقول الأساسية
    if (!name.trim() || !stock || !imageFile) {
      setError(t('inventory.add_product_modal.err_fill_all'));
      return;
    }

    if (Number(stock) < 0) {
      setError(t('inventory.add_product_modal.err_negative'));
      return;
    }

    // 2️⃣ إرسال البيانات متضمنة ملف الصورة
    const saveError = await onSave({
      name: name.trim(),
      stock: Number(stock),
      image: imageFile,
    });
    if (saveError) {
      setError(saveError);
      return;
    }

    // إعادة تعيين الحقول وإغلاق المودال بسلام
    setName('');
    setStock('');
    setImageFile(null);
    onClose();
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('inventory.add_product_modal.title')}
      size="sm"
    >
        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* حقل اسم المنتج */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              {t('inventory.add_product_modal.name_label')}
            </label>
            <input
              type="text"
              placeholder={t('inventory.add_product_modal.name_placeholder')}
              className="w-full p-3 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-primary dark:text-surface"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* حقل كمية المخزون (تحول إلى رقم) */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              {t('inventory.add_product_modal.stock_label')}
            </label>
            <input
              type="number"
              placeholder={t('inventory.add_product_modal.stock_placeholder')}
              className="w-full p-3 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-primary dark:text-surface"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
            />
          </div>

          {/* حقل اختيار الصورة (رفع ملف) */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              {t('inventory.add_product_modal.image_label')}
            </label>
            <input
              type="file"
              accept="image/*"
              className="w-full p-2 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-primary dark:text-surface file:me-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-bold file:bg-primary file:text-white hover:file:bg-primary/80 cursor-pointer file:cursor-pointer transition-all"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  setImageFile(e.target.files[0]);
                }
              }}
            />
          </div>

          {/* رسائل التنبيه والخطأ */}
          {error && (
            <div className="text-xs font-bold text-error bg-error/10 p-3 rounded-xl border border-error/20">
              ⚠️ {error}
            </div>
          )}

          {/* أزرار التحكم والعمليات */}
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 bg-gradient-to-r from-primary to-primaryLight text-surface py-3 rounded-xl font-bold text-sm cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 shadow-md"
            >
              {isSaving ? 'جارٍ الحفظ...' : t('common.save')}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 bg-secondaryLighter dark:bg-primary border border-secondaryLighter text-secondary dark:text-secondaryLight py-3 rounded-xl font-bold text-sm cursor-pointer hover:bg-secondaryLighter/80 dark:hover:bg-primary/80 transition-all"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
    </ResponsiveModal>
  );
};

export default AddProductModal;
