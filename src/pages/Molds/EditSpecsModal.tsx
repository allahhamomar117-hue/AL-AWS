import React, { useState, useEffect } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { FiX, FiSave } from 'react-icons/fi';

// داخل ملف EditSpecsModal.tsx
export interface TechnicalSpecs {
  clampForce: string;
  temperature: number;
  moldThickness: string;
  injectionPressure: string;
  materialAmount: string;
  materialType: string;
  coolingTime: string;
  airTime: string;
  ejectorStroke: string;
  carriageStroke: string;
  notes?: string; // تمت إضافة حقل الملاحظات هنا (اختياري لكي لا يتعارض مع البيانات القديمة)
}

interface EditSpecsModalProps {
  isOpen: boolean;
  onClose: () => void;
  specs: TechnicalSpecs;
  title: string;
  department: string;
  onSave: (updatedTemplate: {
    title: string;
    department: string;
    specs: TechnicalSpecs;
  }) => void;
}

export const EditSpecsModal: React.FC<EditSpecsModalProps> = ({
  isOpen,
  onClose,
  specs,
  title,
  department,
  onSave,
}) => {
  const { t } = useLang();
  // حالة داخلية لإدارة قيم المدخلات قبل الحفظ
  const [formData, setFormData] = useState<TechnicalSpecs>(specs);
  const [templateTitle, setTemplateTitle] = useState(title);
  const [templateDepartment, setTemplateDepartment] = useState(department);

  // تحديث البيانات الداخلية للمودال عند فتحه ببيانات جديدة
  useEffect(() => {
    if (isOpen) {
      setFormData(specs);
      setTemplateTitle(title);
      setTemplateDepartment(department);
    }
  }, [isOpen, specs, title, department]);

  if (!isOpen) return null;

  // تم تحديث النوع ليشمل HTMLTextAreaElement لدعم مربع الملاحظات
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'temperature' ? Number(value) : value,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      title: templateTitle,
      department: templateDepartment,
      specs: formData,
    });
    onClose();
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
            <h3 className="text-lg font-semibold text-primary dark:text-surface">
              {t('molds.edit_mold')}
            </h3>
            <p className="text-xs text-secondary dark:text-secondaryLight mt-1">
              البيانات الأساسية والمواصفات الفنية
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-secondary dark:text-secondaryLight hover:bg-secondaryLighter dark:hover:bg-primary/50 transition-colors cursor-pointer"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="p-6 overflow-y-auto space-y-4 flex-1 text-right"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                اسم القالب
              </label>
              <input
                type="text"
                value={templateTitle}
                onChange={(event) => setTemplateTitle(event.target.value)}
                className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                القسم الفني / الماكينة
              </label>
              <input
                type="text"
                value={templateDepartment}
                onChange={(event) => setTemplateDepartment(event.target.value)}
                className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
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
                onChange={handleChange}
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
                value={formData.temperature}
                onChange={handleChange}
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
                onChange={handleChange}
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
                onChange={handleChange}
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
                value={formData.materialType || ''}
                onChange={handleChange}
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
                onChange={handleChange}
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
                onChange={handleChange}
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
                onChange={handleChange}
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
                onChange={handleChange}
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
                onChange={handleChange}
                className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right"
                required
              />
            </div>

            {/* حقل الملاحظات (يأخذ مساحة عمودين) */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5">
                {t('molds.specs.extra_notes')}
              </label>
              <textarea
                name="notes"
                value={formData.notes || ''}
                onChange={handleChange}
                placeholder={t('molds.specs.notes_placeholder')}
                className="w-full p-3 rounded-xl border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-all text-right resize-none h-24"
              />
            </div>
          </div>
        </form>

        {/* Action Buttons */}
        <div className="p-4 border-t border-secondaryLighter dark:border-primary/20 bg-secondaryLighter/10 dark:bg-primary/20 flex justify-end gap-3 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-secondaryLighter dark:border-primary/20 text-secondary dark:text-secondaryLight text-sm font-semibold hover:bg-secondaryLighter/40 dark:hover:bg-primary/40 transition-all cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-linear-to-r from-primary to-primaryHover dark:from-primaryLight dark:to-primary text-white dark:text-primaryDark text-sm font-semibold shadow-md hover:shadow-lg active:scale-95 transition-all cursor-pointer"
          >
            <FiSave size={16} />
            <span>{t('molds.edit_specs.save')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
