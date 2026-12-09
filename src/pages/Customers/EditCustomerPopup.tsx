import React, { useState, useEffect } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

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
  onSave: (updatedCustomer: CustomerEditData) => Promise<boolean>;
  currentData: CustomerEditData; // البيانات الحالية للعميل لملء المدخلات تلقائياً
}

const EditCustomerPopup: React.FC<EditCustomerPopupProps> = ({
  isOpen,
  onClose,
  onSave,
  currentData,
}) => {
  // تعريف الحالات (States) وتحديثها بناءً على العميل المختار
  const { t } = useLang();
  const [name, setName] = useState('');
  const [initials, setInitials] = useState('');
  const [location, setLocation] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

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

  // دالة التعامل مع حفظ التعديلات
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) return;

    // تمرير البيانات المحدثة للمكون الأب
    setSaving(true);
    try {
      const saved = await onSave({
        name: name.trim(),
        initials: initials.toUpperCase() || name.substring(0, 2).toUpperCase(),
        location: location.trim() || t('customers.unspecified'),
        phone: phone.trim(),
        notes: notes.trim(),
      });
      if (saved) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('customers.form.edit_title')}
      size="md"
    >
        {/* محتوى النموذج */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* اسم العميل */}
          <div>
            <label className="block text-sm font-bold text-secondary mb-1">
              {t('customers.form.name_label')}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-secondaryLighter/30 dark:bg-primary p-2.5 rounded-lg outline-none text-primary dark:text-surface border border-transparent focus:border-primaryLight"
              placeholder={t('customers.form.name_placeholder')}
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
                {t('customers.form.location_label')}
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-secondaryLighter/30 dark:bg-primary p-2.5 rounded-lg outline-none text-primary dark:text-surface border border-transparent focus:border-primaryLight"
                placeholder={t('customers.form.location_placeholder')}
              />
            </div>
          </div>

          {/* الاختصار */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-secondary mb-1">
                {t('customers.form.initials_label')}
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
              placeholder={t('customers.form.notes_placeholder')}
            />
          </div>

          {/* أزرار التحكم */}
          <div className="flex justify-end gap-3 pt-4 border-t border-secondaryLighter dark:border-primary">
            {/* زر الإلغاء الاحترافي المُعدّل */}
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl text-secondary dark:text-secondaryLighter 
             border border-secondaryLighter/60 dark:border-primaryLight/30
             hover:bg-secondaryLighter/40 dark:hover:bg-primary/40
             active:scale-95 transition-all duration-200 cursor-pointer font-medium"
            >{t('common.cancel')}</button>

            <button
              type="submit"
              disabled={saving}
              className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer
                         px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all duration-300
                         hover:scale-105 hover:shadow-lg hover:animate-pulse"
            >
              {saving ? 'جارٍ الحفظ...' : t('inventory.edit_product_modal.save')}
            </button>
          </div>
        </form>
    </ResponsiveModal>
  );
};

export default EditCustomerPopup;
