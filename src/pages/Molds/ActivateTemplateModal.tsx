import React, { useState, useEffect } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { FiX, FiCalendar, FiClock, FiFileText } from 'react-icons/fi';

// 1. أرجعنا الـ duration كـ string إجباري ليتوافق مع المكون الأب تماماً
interface ActivateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (newLog: { id: string; date: string; duration: string; note: string }) => void;
}

export const ActivateTemplateModal: React.FC<ActivateTemplateModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const { t } = useLang();
  const [date, setDate] = useState('');
  const [duration, setDuration] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isOpen) {
      const dateObj = new Date();
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      
      setDate(`${yyyy}-${mm}-${dd}`);
      setDuration('');
      setNote('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    
    const generatedId = `log-${Date.now()}`;
    const formattedDateForSave = date.replace(/-/g, '/');

    onSave({ 
      id: generatedId, 
      date: formattedDateForSave, 
      // 2. هنا نرسل قيمة duration الحالية (حتى لو كانت نصاً فارغاً "") 
      // وبذلك يرضى التايب سكريبت لأنها دائماً string
      duration: duration, 
      note 
    });
    
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md bg-surface dark:bg-primaryDark rounded-2xl border border-secondaryLighter dark:border-primary/20 shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* رأس المودال */}
        <div className="flex items-center justify-between p-5 border-b border-secondaryLighter dark:border-primary/20 bg-secondaryLighter/30 dark:bg-primary/20">
          <h3 className="text-lg font-black text-primary dark:text-surface">
            تفعيل القالب وتسجيل ووردية
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-secondary hover:text-error hover:bg-secondaryLighter dark:hover:bg-primary/50 transition-colors"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* محتوى الاستمارة */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          
          {/* حقل التاريخ */}
          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5 flex items-center gap-1.5">
              <FiCalendar size={14} />
              التاريخ
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-4 py-3 text-sm rounded-xl border border-secondaryLighter dark:border-primary/20 bg-background dark:bg-primary text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-colors font-mono text-right cursor-pointer"
            />
          </div>

          {/* حقل عدد الساعات */}
          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5 flex items-center gap-1.5">
              <FiClock size={14} />
              {t('molds.activate.duration')}{' '}
              <span className="text-xs font-normal opacity-60">
                {t('molds.activate.optional')}
              </span>
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder={t('molds.activate.duration_placeholder')}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full px-4 py-3 text-sm rounded-xl border border-secondaryLighter dark:border-primary/20 bg-background dark:bg-primary text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-colors font-mono text-right"
            />
          </div>

          {/* حقل الملاحظات */}
          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5 flex items-center gap-1.5">
              <FiFileText size={14} />
              الملاحظات التشغيلية
            </label>
            <textarea
              rows={3}
              placeholder={t('molds.activate.notes_placeholder')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-4 py-3 text-sm rounded-xl border border-secondaryLighter dark:border-primary/20 bg-background dark:bg-primary text-primary dark:text-surface focus:outline-none focus:border-primary dark:focus:border-primaryLight transition-colors resize-none leading-relaxed"
            />
          </div>

          {/* أزرار التحكم */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 bg-gradient-to-r from-primary to-primaryHover dark:from-primaryLight dark:to-primary text-white dark:text-primaryDark font-bold text-sm py-3 px-4 rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98]"
            >
              حفظ وتفعيل
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-secondaryLighter dark:bg-primary text-secondary dark:text-secondaryLight font-bold text-sm py-3 px-4 rounded-xl border border-secondaryLighter/50 dark:border-primary/10 hover:opacity-90 transition-all active:scale-[0.98]"
            >
              إلغاء
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};