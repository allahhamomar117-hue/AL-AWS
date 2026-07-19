import React, { useState, useEffect } from 'react';

// تعريف مواصفات البيانات القادمة للتعديل
export interface CustomerEditData {
  initials: string;
  name: string;
  location: string;
  phone: string;
  notes: string;
}

interface EditCustomerPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedCustomer: CustomerEditData) => void;
  currentData: CustomerEditData; // البيانات الحالية للعميل لملء المدخلات تلقائياً
}

const EditCustomerPopup: React.FC<EditCustomerPopupProps> = ({
  isOpen,
  onClose,
  onSave,
  currentData,
}) => {
  // تعريف الحالات (States) وتحديثها بناءً على العميل المختار
  const [name, setName] = useState('');
  const [initials, setInitials] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');

  // تأثير لتعبئة الحقول بالبيانات الأصلية فور فتح البوباب أو تغيير العميل
  useEffect(() => {
    if (!isOpen || !currentData) return;

    const timer = window.setTimeout(() => {
      setName(currentData.name);
      setInitials(currentData.initials);
      setLocation(currentData.location);
      setPhone(currentData.phone);
      setNotes(currentData.notes);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [isOpen, currentData]);

  if (!isOpen) return null;

  const handleContentClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  // دالة التعامل مع حفظ التعديلات
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) return;

    // تمرير البيانات المحدثة للمكون الأب
    onSave({
      name: name.trim(),
      initials: initials.toUpperCase() || name.substring(0, 2).toUpperCase(),
      location: location.trim() || 'غير محدد',
      phone: phone.trim(),
      notes: notes.trim(),
    });

    // إغلاق المودال
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm transition-opacity"
      onClick={onClose}
    >
      <div
        className="bg-surface dark:bg-primaryDark w-full max-w-lg mx-4 rounded-2xl shadow-xl border border-secondaryLighter/50 overflow-hidden font-cairo"
        dir="rtl"
        onClick={handleContentClick}
      >
        {/* رأس النافذة */}
        <div className="p-6 border-b border-secondaryLighter dark:border-primary flex justify-between items-center">
          <h3 className="text-xl font-black text-primary dark:text-surface">
            تعديل بيانات العميل
          </h3>
          <button
            onClick={onClose}
            className="text-secondary hover:text-error transition-colors text-2xl font-bold cursor-pointer"
          >
            &times;
          </button>
        </div>

        {/* محتوى النموذج */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* اسم العميل */}
          <div>
            <label className="block text-sm font-bold text-secondary mb-1">
              اسم العميل / الشركة
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-secondaryLighter/30 dark:bg-primary p-2.5 rounded-lg outline-none text-primary dark:text-surface border border-transparent focus:border-primaryLight"
              placeholder="مثال: شركة بلاستيك الخليج"
            />
          </div>

          {/* رقم الموبايل والموقع */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-secondary mb-1">
                رقم الموبايل
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-secondaryLighter/30 dark:bg-primary p-2.5 rounded-lg outline-none text-primary dark:text-surface border border-transparent focus:border-primaryLight text-left"
                placeholder="09xxxxxxxx"
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-secondary mb-1">
                الموقع / المدينة
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-secondaryLighter/30 dark:bg-primary p-2.5 rounded-lg outline-none text-primary dark:text-surface border border-transparent focus:border-primaryLight"
                placeholder="الرياض، السعودية"
              />
            </div>
          </div>

          {/* الاختصار */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-secondary mb-1">
                الاختصار (Initials)
              </label>
              <input
                type="text"
                maxLength={2}
                value={initials}
                onChange={(e) => setInitials(e.target.value)}
                className="w-full bg-secondaryLighter/30 dark:bg-primary p-2.5 rounded-lg outline-none text-primary dark:text-surface border border-transparent focus:border-primaryLight text-center uppercase"
                placeholder="BG"
              />
            </div>
            <div></div>
          </div>

          {/* ملاحظات */}
          <div>
            <label className="block text-sm font-bold text-secondary mb-1">
              ملاحظات العميل
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-secondaryLighter/30 dark:bg-primary p-2.5 rounded-lg outline-none text-primary dark:text-surface border border-transparent focus:border-primaryLight resize-none"
              placeholder="أي تفاصيل أو ملاحظات إضافية عن العميل..."
            />
          </div>

          {/* أزرار التحكم */}
          <div className="flex justify-end gap-3 pt-4 border-t border-secondaryLighter dark:border-primary">
            {/* زر الإلغاء الاحترافي المُعدّل */}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-secondary dark:text-secondaryLighter 
             border border-secondaryLighter/60 dark:border-primaryLight/30
             hover:bg-secondaryLighter/40 dark:hover:bg-primary/40
             active:scale-95 transition-all duration-200 cursor-pointer font-medium"
            >
              إلغاء
            </button>

            <button
              type="submit"
              className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer
                         px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all duration-300
                         hover:scale-105 hover:shadow-lg hover:animate-pulse"
            >
              تعديل الحساب
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditCustomerPopup;
