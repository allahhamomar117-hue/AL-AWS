import React, { useState, useEffect } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { FiX, FiPlusCircle } from 'react-icons/fi';
import type { TechnicalSpecs } from './EditSpecsModal';
import CustomerSelect from '../../shared/components/CustomerSelect';

// تعريف الحالة الابتدائية لتفريغ الحقول عند فتح المودال الجديد
const initialSpecs: TechnicalSpecs = {
  clampForce: '',
  temperature: 0,
  moldThickness: '',
  injectionPressure: '',
  materialAmount: '',
  materialType: '',
  coolingTime: '',
  airTime: '',
  ejectorStroke: '',
  carriageStroke: '',
};

interface CreateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  customers: string[];
  onSave: (templateData: {
    type: 'public' | 'private';
    customerName?: string;
    title: string;
    department: string;
    iconType: string;
    notes: string; // تم إضافة الملاحظات هنا
    specs: TechnicalSpecs;
  }) => Promise<boolean>;
}

export const CreateTemplateModal: React.FC<CreateTemplateModalProps> = ({
  isOpen,
  onClose,
  customers,
  onSave,
}) => {
  const { t } = useLang();
  // 1. تحديد نوع القالب (عام أو خاص) - الحالة الافتراضية غير محدد لتجبر المستخدم على الاختيار
  const [templateType, setTemplateType] = useState<'public' | 'private' | null>(
    null
  );

  // 2. الحقول الأساسية للكارد
  const [title, setTitle] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [department, setDepartment] = useState('');
  const [iconType, setIconType] = useState('gear');
  const [notes, setNotes] = useState(''); // حالة الملاحظات الجديدة

  // 3. البيانات الفنية للقالب
  const [formData, setFormData] = useState<TechnicalSpecs>(initialSpecs);
  const [saving, setSaving] = useState(false);

  // إعادة تعيين الحقول عند فتح/إغلاق المودال
  useEffect(() => {
    if (isOpen) {
      setTemplateType(null);
      setTitle('');
      setCustomerName('');
      if (!templateType || (templateType === 'private' && !customerName))
        return;
      setDepartment('');
      setIconType('gear');
      setNotes(''); // تصفير الملاحظات
      setFormData(initialSpecs);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSpecsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'temperature' ? Number(value) : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateType) return; // منع الإرسال إذا لم يتم تحديد النوع

    setSaving(true);
    try {
      const saved = await onSave({
        type: templateType,
        customerName: templateType === 'private' ? customerName : undefined,
        title,
        department,
        iconType,
        notes,
        specs: formData,
      });
      if (saved) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto font-cairo">
      {/* Background Overlay */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Content */}
      <div className="relative bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-primary/20 w-full max-w-2xl rounded-2xl shadow-2xl transition-all scale-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-secondaryLighter dark:border-primary/20 flex justify-between items-center bg-secondaryLighter/10 dark:bg-primary/20 rounded-t-2xl">
          <div>
            <h3 className="text-lg font-black text-primary dark:text-surface">
              {t('molds.create.title')}
            </h3>
            <p className="text-xs text-secondary dark:text-secondaryLight mt-1">
              {t('molds.create.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-2 rounded-xl text-secondary dark:text-secondaryLight hover:bg-secondaryLighter dark:hover:bg-primary/50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Form Container */}
        <form
          onSubmit={handleSubmit}
          className="p-6 overflow-y-auto space-y-6 flex-1 text-right"
        >
          {/* الخطوة 1: تحديد نوع القالب (عام أم خاص) */}
          <div className="bg-background dark:bg-primary/40 p-4 rounded-xl border border-dashed border-secondaryLighter dark:border-primary/30">
            <label className="block text-sm font-black text-primary dark:text-surface mb-3">
              {t('molds.create.classification')}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTemplateType('public')}
                className={`p-4 rounded-xl border-2 text-right transition-all flex flex-col justify-between cursor-pointer ${
                  templateType === 'public'
                    ? 'border-primary bg-primary/10 dark:border-primaryLight dark:bg-primaryLight/10'
                    : 'border-secondaryLighter dark:border-primary/20 hover:bg-secondaryLighter/30 dark:hover:bg-primary/20'
                }`}
              >
                <span className="font-bold text-primary dark:text-surface text-sm">
                  {t('molds.public_mold')}
                </span>
                <span className="text-xs text-secondary dark:text-secondaryLight mt-1">
                  {t('molds.create.public_desc')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTemplateType('private')}
                className={`p-4 rounded-xl border-2 text-right transition-all flex flex-col justify-between cursor-pointer ${
                  templateType === 'private'
                    ? 'border-secondary bg-secondary/10 dark:border-secondaryLight dark:bg-secondaryLight/10'
                    : 'border-secondaryLighter dark:border-primary/20 hover:bg-secondaryLighter/30 dark:hover:bg-primary/20'
                }`}
              >
                <span className="font-bold text-primary dark:text-surface text-sm">
                  {t('molds.private_mold')}
                </span>
                <span className="text-xs text-secondary dark:text-secondaryLight mt-1">
                  {t('molds.create.private_desc')}
                </span>
              </button>
            </div>
          </div>

          {/* تظهر بقية الأسئلة والحقول فقط بعد اختيار نوع القالب */}
          {templateType && (
            <div className="space-y-4 animate-fadeIn">
              <hr className="border-secondaryLighter dark:border-primary/20" />
              <h4 className="text-sm font-black text-primary dark:text-surface">
                {t('molds.create.basic_info')}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {templateType === 'private' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                      مالك القالب
                    </label>
                    <CustomerSelect
                      required
                      value={customerName}
                      customers={customers}
                      onChange={setCustomerName}
                      disabled={customers.length === 0}
                      placeholder="اختر العميل المالك"
                    />
                  </div>
                )}
                disabled=
                {!templateType ||
                  saving ||
                  (templateType === 'private' && !customerName)}
                {/* اسم القالب */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.create.name_label')}
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t('molds.create.name_placeholder')}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* خط الماكينة / القسم */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.create.dept_label')}
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder={t('molds.create.dept_placeholder')}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* ضغط قفل القالب */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.clamp_force')}
                  </label>
                  <input
                    type="text"
                    name="clampForce"
                    value={formData.clampForce}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* الحرارة */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.temperature')}
                  </label>
                  <input
                    type="number"
                    name="temperature"
                    value={formData.temperature || ''}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* سماكة القالب */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.thickness')}
                  </label>
                  <input
                    type="text"
                    name="moldThickness"
                    value={formData.moldThickness}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* ضغط الحقن */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.injection_pressure')}
                  </label>
                  <input
                    type="text"
                    name="injectionPressure"
                    value={formData.injectionPressure}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* نوع المواد المستخدمة */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.material_type')}
                  </label>
                  <input
                    type="text"
                    name="materialType"
                    value={formData.materialType}
                    onChange={handleSpecsChange}
                    placeholder={t('molds.specs.material_placeholder')}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* كمية المواد */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.material_amount')}
                  </label>
                  <input
                    type="text"
                    name="materialAmount"
                    value={formData.materialAmount}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* زمن التبريد */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.cooling_time')}
                  </label>
                  <input
                    type="text"
                    name="coolingTime"
                    value={formData.coolingTime}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* زمن الهواء */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.air_time')}
                  </label>
                  <input
                    type="text"
                    name="airTime"
                    value={formData.airTime}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* طول الدفاش */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.ejector')}
                  </label>
                  <input
                    type="text"
                    name="ejectorStroke"
                    value={formData.ejectorStroke}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* تقدم العربة */}
                <div>
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.carriage')}
                  </label>
                  <input
                    type="text"
                    name="carriageStroke"
                    value={formData.carriageStroke}
                    onChange={handleSpecsChange}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                    required
                  />
                </div>
                {/* حقل الملاحظات الإضافية */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                    {t('molds.specs.extra_notes')}
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t('molds.specs.notes_placeholder')}
                    className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right resize-none h-24"
                  />
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Action Buttons */}
        <div className="p-4 border-t border-secondaryLighter dark:border-primary/20 bg-secondaryLighter/10 dark:bg-primary/20 flex justify-end gap-3 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl border border-secondaryLighter dark:border-primary/20 text-secondary dark:text-secondaryLight text-sm font-semibold hover:bg-secondaryLighter/40 dark:hover:bg-primary/40 transition-all cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={!templateType || saving}
            onClick={handleSubmit}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold shadow-md transition-all cursor-pointer ${
              templateType
                ? 'bg-linear-to-r from-primary to-primaryHover dark:from-primaryLight dark:to-primary text-white dark:text-primaryDark active:scale-95'
                : 'bg-secondaryLighter text-secondary dark:bg-primary/40 dark:text-secondary cursor-not-allowed'
            }`}
          >
            <FiPlusCircle size={16} />
            <span>{saving ? 'جارٍ الحفظ...' : t('molds.add_mold')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
