// src/pages/Inventory/AddProductModal.tsx

import React, { useState } from 'react';
import { LuBox, LuX } from 'react-icons/lu';

// 1️⃣ استيراد الـ Interface كـ type متوافق مع إعدادات verbatimModuleSyntax
import type { CreateProductDto } from './useInventory';

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  // ملاحظة: تأكد من تعديل CreateProductDto في ملف useInventory ليقبل File في حقل image
  onSave: (data: CreateProductDto) => void;
}

const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [stock, setStock] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // التحقق من تعبئة الحقول الأساسية
    if (!name.trim() || !stock || !imageFile) {
      setError('الرجاء تعبئة جميع الحقول واختيار صورة للمنتج');
      return;
    }

    if (Number(stock) < 0) {
      setError('لا يمكن أن يكون المخزون الأولي بالسالب');
      return;
    }

    // 2️⃣ إرسال البيانات متضمنة ملف الصورة
    onSave({
      name: name.trim(),
      stock: Number(stock),
      image: imageFile,
    });

    // إعادة تعيين الحقول وإغلاق المودال بسلام
    setName('');
    setStock('');
    setImageFile(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in"
      dir="rtl"
    >
      <div className="bg-surface dark:bg-primaryDark w-full max-w-md rounded-2xl shadow-2xl border border-secondaryLighter/80 overflow-hidden transform transition-all duration-300 scale-100 font-cairo">
        {/* Header */}
        <div className="flex justify-between items-center bg-primary/10 dark:bg-primary/5 p-4 border-b border-secondaryLighter/40">
          <div className="flex items-center gap-2 text-primary dark:text-accent">
            <LuBox className="w-5 h-5" />
            <h3 className="font-bold text-lg">إضافة منتج جديد للمصنع</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-secondary hover:text-primary dark:hover:text-surface p-1 rounded-lg hover:bg-secondaryLighter/50 dark:hover:bg-primary/50 transition cursor-pointer"
          >
            <LuX className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* حقل اسم المنتج */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              اسم المنتج:
            </label>
            <input
              type="text"
              placeholder="مثال: قماش صوف مميز"
              className="w-full p-3 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-primary dark:text-surface"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          {/* حقل كمية المخزون (تحول إلى رقم) */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              كمية المخزون الأولية:
            </label>
            <input
              type="number"
              placeholder="أدخل عدد القطع المتوفرة"
              className="w-full p-3 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-primary dark:text-surface"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
            />
          </div>

          {/* حقل اختيار الصورة (رفع ملف) */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-bold text-primary dark:text-surface">
              صورة المنتج:
            </label>
            <input
              type="file"
              accept="image/*"
              className="w-full p-2 bg-secondaryLighter/40 dark:bg-primary border border-secondaryLighter rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary text-primary dark:text-surface file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-bold file:bg-primary file:text-white hover:file:bg-primary/80 cursor-pointer file:cursor-pointer transition-all"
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
              className="flex-1 bg-gradient-to-r from-primary to-primaryLight text-surface py-3 rounded-xl font-bold text-sm cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 shadow-md"
            >
              حفظ المنتج
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-secondaryLighter dark:bg-primary border border-secondaryLighter text-secondary dark:text-secondaryLight py-3 rounded-xl font-bold text-sm cursor-pointer hover:bg-secondaryLighter/80 dark:hover:bg-primary/80 transition-all"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddProductModal;
