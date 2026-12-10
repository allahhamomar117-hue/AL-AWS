import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../supabaseClient';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/TenantContext';
import { PRODUCT_IMAGE_FALLBACK } from './stockUtils';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  productId: string | number;
  currentData: { name: string; stock: string; image: string };
}

const EditProductModal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  productId,
  currentData,
}) => {
  const { t } = useLang();
  const { companyId } = useTenant();
  const [formData, setFormData] = useState({ name: '', stock: '', image: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [addAmount, setAddAmount] = useState('');

  // حالات جديدة للتعامل مع الصورة
  const [imageFile, setImageFile] = useState<File | null>(null); // لحفظ الملف المرفوع
  const [previewImage, setPreviewImage] = useState<string>(''); // لعرض الصورة (القديمة أو الجديدة)
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setFormData(currentData);
      setAddAmount('');
      setPreviewImage(currentData.image || ''); // عرض الصورة الحالية عند فتح النافذة
      setImageFile(null); // تصفير الملف المرفوع
    }
  }, [isOpen, currentData]);

  if (!isOpen) return null;

  const handleAddStock = () => {
    const amountToAdd = Number(addAmount);
    if (amountToAdd > 0) {
      const currentStock = Number(formData.stock) || 0;
      setFormData({ ...formData, stock: String(currentStock + amountToAdd) });
      setAddAmount('');
    }
  };

  // دالة للتعامل مع اختيار صورة جديدة
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      setPreviewImage(URL.createObjectURL(file)); // إنشاء رابط محلي مؤقت لعرض الصورة للمستخدم
    }
  };

  // دالة لحذف الصورة
  const handleRemoveImage = () => {
    setImageFile(null);
    setPreviewImage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = ''; // تصفير حقل الإدخال
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const newStock = Number(formData.stock);
      if (!Number.isFinite(newStock) || newStock < 0) {
        throw new Error('أدخل رصيداً صحيحاً غير سالب.');
      }
      let finalImageUrl = previewImage; // مبدئياً الرابط هو الرابط الحالي (القديم أو الفراغ إذا تم الحذف)

      // إذا قام المستخدم باختيار ملف صورة جديد، نقوم برفعه أولاً إلى Supabase Storage
      if (imageFile) {
        // استخراج امتداد الملف (مثلاً .png أو .jpg)
        const fileExt = imageFile.name.split('.').pop();
        // إنشاء اسم عشوائي فريد للملف لتجنب تكرار الأسماء
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;

        // رفع الملف إلى Bucket اسمه 'product-images'
        const { error: uploadError } = await supabase.storage
          .from('product-images')
          .upload(fileName, imageFile);

        if (uploadError) {
          throw new Error(
            t('inventory.edit_product_modal.err_upload') + uploadError.message
          );
        }

        // جلب الرابط العام (Public URL) للصورة المرفوعة
        const { data: publicUrlData } = supabase.storage
          .from('product-images')
          .getPublicUrl(fileName);

        finalImageUrl = publicUrlData.publicUrl;
      }

      // الآن نقوم بتحديث بيانات المنتج في قاعدة البيانات
      const { error } = await supabase
        .from('products')
        .update({
          name: formData.name,
          image: finalImageUrl, // حفظ الرابط الجديد أو القديم أو الفارغ
        })
        .eq('id', productId)
        .eq('company_id', companyId);

      if (error) {
        alert(t('inventory.edit_product_modal.err_db') + error.message);
      } else {
        if (newStock !== Number(currentData.stock)) {
          const { error: stockError } = await supabase.rpc(
            'record_product_stock_adjustment',
            {
              p_company_id: companyId,
              p_product_id: String(productId),
              p_new_stock: newStock,
              p_notes: 'تعديل رصيد المنتج من شاشة تعديل البيانات',
            }
          );
          if (stockError) throw new Error(stockError.message);
        }
        alert(t('inventory.edit_product_modal.success'));
        onSuccess?.();
        onClose();
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : t('inventory.edit_product_modal.err_unexpected');
      console.error('Error:', error);
      alert(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('inventory.edit_product_modal.title')}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">
            {t('inventory.edit_product_modal.name_label')}
          </label>
          <input
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2 bg-transparent dark:text-white"
          />
        </div>

        <div className="bg-gray-50 dark:bg-gray-800/50 p-3 rounded-lg border border-gray-200 dark:border-gray-700">
          <label className="block text-sm mb-2 font-semibold text-gray-700 dark:text-gray-300">
            {t('inventory.edit_product_modal.stock_label')}
          </label>
          <input
            type="number"
            required
            value={formData.stock}
            onChange={(e) =>
              setFormData({ ...formData, stock: e.target.value })
            }
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2 bg-white dark:bg-transparent dark:text-white mb-3"
          />

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {t('inventory.edit_product_modal.quick_add')}
            </span>
            <input
              type="number"
              placeholder="+ 100"
              value={addAmount}
              onChange={(e) => setAddAmount(e.target.value)}
              className="w-24 border border-gray-300 dark:border-gray-600 rounded-lg p-1.5 text-sm bg-white dark:bg-transparent dark:text-white text-center"
            />
            <button
              type="button"
              onClick={handleAddStock}
              disabled={!addAmount || Number(addAmount) <= 0}
              className="px-3 py-1.5 bg-primary-600 text-white rounded-lg text-sm hover:bg-primary-700 disabled:opacity-50 cursor-pointer"
            >
              {t('inventory.edit_product_modal.sum')}
            </button>
          </div>
        </div>

        {/* قسم تعديل الصورة الجديد */}
        <div>
          <label className="block text-sm mb-2 text-gray-700 dark:text-gray-300">
            {t('inventory.edit_product_modal.image_label')}
          </label>

          <div className="flex flex-col gap-3">
            {/* عرض الصورة إذا كانت موجودة */}
            {previewImage ? (
              <div className="relative w-full h-32 border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
                <img
                  src={previewImage}
                  alt="Product Preview"
                  onError={(e) => {
                    // صور المنتجات القديمة قد تكون بمسار مكسور
                    e.currentTarget.src = PRODUCT_IMAGE_FALLBACK;
                  }}
                  className="w-full h-full object-contain"
                />
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="absolute top-2 end-2 bg-red-600 text-white p-1 rounded hover:bg-red-700 text-xs shadow cursor-pointer"
                >
                  {t('inventory.edit_product_modal.remove_image')}
                </button>
              </div>
            ) : (
              <div className="w-full h-32 flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-800/50 text-gray-500">
                {t('inventory.edit_product_modal.no_image')}
              </div>
            )}

            {/* زر اختيار الصورة */}
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleFileChange}
              className="block w-full text-sm text-gray-500 file:me-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-gray-700 dark:file:text-gray-200 transition"
            />
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 transition cursor-pointer disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition cursor-pointer disabled:opacity-50"
          >
            {isLoading
              ? t('inventory.edit_product_modal.saving')
              : t('inventory.edit_product_modal.save')}
          </button>
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default EditProductModal;
