import React, { useState } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';

// تحديث مواصفات البيانات لتشمل رقم الموبايل والملاحظات
export interface NewCustomerData {
  initials: string;
  name: string;
  location: string;
  totalTransactions: number;
  balance: number;
  phone: string; // الحقل الجديد
  notes: string; // الحقل الجديد
}

interface AddCustomerPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (customer: NewCustomerData) => Promise<boolean>;
}

const AddCustomerPopup: React.FC<AddCustomerPopupProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  // تعريف الحالات (States) لتخزين قيم الإدخال
  const { t } = useLang();
  const [name, setName] = useState('');
  const [initials, setInitials] = useState('');
  const [location, setLocation] = useState('');
  const [totalTransactions, setTotalTransactions] = useState('');
  const [balance, setBalance] = useState('');
  const [phone, setPhone] = useState(''); // حالة رقم الموبايل
  const [notes, setNotes] = useState(''); // حالة الملاحظات
  const [saving, setSaving] = useState(false);

  // دالة التعامل مع إرسال النموذج
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // التحقق من إدخال البيانات الأساسية (الاسم كمثال)
    if (!name.trim()) return;

    // تمرير البيانات المجمعة إلى المكون الأب
    setSaving(true);
    try {
      const saved = await onSave({
        name,
        initials: initials.toUpperCase() || name.substring(0, 2).toUpperCase(),
        location: location || t('customers.unspecified'),
        totalTransactions: Number(totalTransactions) || 0,
        balance: Number(balance) || 0,
        phone: phone.trim(),
        notes: notes.trim(),
      });
      if (!saved) return;

    // إعادة تعيين الحقول بعد الحفظ الموفق
    setName('');
    setInitials('');
    setLocation('');
    setTotalTransactions('');
    setBalance('');
    setPhone('');
    setNotes('');

      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('customers.form.add_title')}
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
                {t('customers.form.phone_label')}
              </label>
              <input
                type="tel"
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
            {/* يمكنك هنا وضع حقل المعاملات أو الرصيد مستقبلاً إذا أردت استخدام الصف الفارغ */}
            <div></div>
          </div>

          {/* ملاحظات */}
          <div>
            <label className="block text-sm font-bold text-secondary mb-1">{t('customers.form.notes_label')}</label>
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
              className="bg-gradient-to-r from-primary to-primaryLight text-surface px-6 py-2 rounded-xl font-bold transition-all hover:scale-105 cursor-pointer"
            >{saving ? 'جارٍ الحفظ...' : t('customers.form.save')}</button>
          </div>
        </form>
    </ResponsiveModal>
  );
};

export default AddCustomerPopup;
