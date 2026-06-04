import React, { useState } from 'react';

// 1. تعريف شكل البيانات بدقة بدلاً من any
export interface InvoiceHeaderData {
  title: string;
  factoryName: string;
  address: string;
  phone: string;
  invoiceNumber: string;
}

interface EditInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentData: InvoiceHeaderData; // استخدام الواجهة هنا
  onSave: (newData: InvoiceHeaderData) => void; // استبدال any بالواجهة الجديدة
}

const EditInvoiceModal: React.FC<EditInvoiceModalProps> = ({
  isOpen,
  onClose,
  currentData,
  onSave,
}) => {
  // تحديد نوع الـ useState بناءً على الواجهة
  const [formData, setFormData] = useState<InvoiceHeaderData>(currentData);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" dir="rtl">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="bg-surface dark:bg-primaryDark border border-secondaryLight dark:border-primary/40 rounded-2xl w-full max-w-lg p-6 relative z-10 shadow-xl font-cairo">
        
        <div className="border-b border-gray-100 dark:border-primary/20 pb-4 mb-4 flex justify-between items-center">
          <h3 className="text-lg font-black text-primary dark:text-surface">
            تعديل معلومات الفاتورة الثابتة
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-white text-xl font-bold cursor-pointer">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">نوع المستند</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">اسم المنشأة / المعمل</label>
            <input
              type="text"
              value={formData.factoryName}
              onChange={(e) => setFormData({ ...formData, factoryName: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">العنوان</label>
            <input
              type="text"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">الهاتف</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm font-mono focus:outline-none font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1">رقم الفاتورة</label>
              <input
                type="text"
                value={formData.invoiceNumber}
                onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-secondaryLighter dark:border-primary/40 bg-transparent text-secondary dark:text-surface text-sm font-mono focus:outline-none font-bold"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-100 dark:border-primary/20 mt-6">
            <button type="submit" className="flex-1 bg-primary dark:bg-primaryLight text-white dark:text-primaryDark font-bold text-xs py-3 rounded-xl cursor-pointer">
              حفظ التعديلات
            </button>
            <button type="button" onClick={onClose} className="flex-1 border border-secondaryLighter dark:border-primary/40 text-secondary dark:text-secondaryLight font-bold text-xs py-3 rounded-xl cursor-pointer">
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditInvoiceModal;