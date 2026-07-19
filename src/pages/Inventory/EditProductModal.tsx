import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../supabaseClient';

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
          throw new Error('فشل رفع الصورة: ' + uploadError.message);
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
          stock: Number(formData.stock),
          image: finalImageUrl, // حفظ الرابط الجديد أو القديم أو الفارغ
        })
        .eq('id', productId);

      if (error) {
        alert('حدث خطأ من قاعدة البيانات: ' + error.message);
      } else {
        alert('تم التعديل بنجاح!');
        onSuccess?.();
        onClose();
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'حدث خطأ غير متوقع.';
      console.error('Error:', error);
      alert(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm px-4">
      <div
        className="bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-secondaryDark p-6 rounded-2xl shadow-xl w-full max-w-md"
        dir="rtl"
      >
        <h3 className="text-xl font-bold mb-4 text-primary dark:text-surface">
          تعديل المنتج
        </h3>

        <form onSubmit={handleSubmit} className="space-y-5 mb-6">
          <div>
            <label className="block text-sm mb-1 text-gray-700 dark:text-gray-300">
              اسم المنتج
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              className="w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2 bg-transparent dark:text-white"
            />
          </div>

          <div className="bg-gray-50 dark:bg-gray-800/50 p-3 rounded-lg border border-gray-200 dark:border-gray-700">
            <label className="block text-sm mb-2 font-semibold text-gray-700 dark:text-gray-300">
              الكمية الإجمالية (المخزون)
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

            <div className="flex items-center gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                إضافة شحنة سريعة:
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
                className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700 disabled:opacity-50"
              >
                جمع
              </button>
            </div>
          </div>

          {/* قسم تعديل الصورة الجديد */}
          <div>
            <label className="block text-sm mb-2 text-gray-700 dark:text-gray-300">
              صورة المنتج
            </label>

            <div className="flex flex-col gap-3">
              {/* عرض الصورة إذا كانت موجودة */}
              {previewImage ? (
                <div className="relative w-full h-32 border border-gray-300 dark:border-gray-600 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
                  <img
                    src={previewImage}
                    alt="Product Preview"
                    className="w-full h-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="absolute top-2 right-2 bg-red-600 text-white p-1 rounded hover:bg-red-700 text-xs shadow"
                  >
                    حذف الصورة
                  </button>
                </div>
              ) : (
                <div className="w-full h-32 flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-800/50 text-gray-500">
                  لا توجد صورة
                </div>
              )}

              {/* زر اختيار الصورة */}
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-gray-700 dark:file:text-gray-200 transition"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 transition"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition"
            >
              {isLoading ? 'جاري الحفظ...' : 'حفظ التعديلات'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditProductModal;
