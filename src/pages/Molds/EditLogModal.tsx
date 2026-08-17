import React, { useState, useEffect } from 'react';
import { useLang } from '../../shared/hooks/useLang';
import { FiX, FiCheck, FiCalendar, FiClock, FiFileText } from 'react-icons/fi';

interface UsageLogItem {
  id: string;
  date: string;
  duration: string;
  note: string;
}

interface EditLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  logItem: UsageLogItem | null;
  onSave: (updatedLog: UsageLogItem) => void;
}

export const EditLogModal: React.FC<EditLogModalProps> = ({
  isOpen,
  onClose,
  logItem,
  onSave,
}) => {
  const { t } = useLang();
  const [date, setDate] = useState('');
  const [duration, setDuration] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (logItem) {
      const formattedDate = logItem.date.replace(/\//g, '-');
      setDate(formattedDate);
      setDuration(logItem.duration);
      setNote(logItem.note);
    }
  }, [logItem, isOpen]);

  // إغلاق النافذة عند الضغط على زر Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !logItem) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...logItem,
      date,
      duration,
      note,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 font-cairo"
    >
      {/* الخلفية المظلمة الشفافة */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* جسم المودال الرئيسي */}
      <div className="bg-surface dark:bg-primaryDark w-full max-w-md rounded-2xl shadow-xl border border-secondaryLighter dark:border-primary/20 transform transition-all overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* رأس النافذة */}
        <div className="p-5 border-b border-secondaryLighter dark:border-primary/20 flex items-center justify-between bg-secondaryLighter/10 dark:bg-primary/20">
          <h3 className="font-black text-lg text-primary dark:text-surface">
            تعديل السجل التشغيلي
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full text-secondary hover:bg-secondaryLighter dark:hover:bg-primary transition-colors cursor-pointer"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* نموذج الإدخال */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* حقل التاريخ المطور */}
          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5 flex items-center gap-1">
              <FiCalendar size={14} />
              <span>{t('molds.log.date')}</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full px-3 py-2.5 rounded-lg border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-hidden focus:border-primary dark:focus:border-primaryLight transition-colors font-mono"
            />
          </div>
          {/* حقل مدة الاستخدام */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-bold text-secondary dark:text-secondaryLight">
              <FiClock size={14} />
              <span>{t('molds.log.duration')}</span>
            </label>

            <div className="relative">
              <input
                type="number"
                min="0"
                step="0.5"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                required
                placeholder={t('molds.log.duration_placeholder')}
                className=" w-full rounded-xl border border-secondaryLighter dark:border-primary/30
                 bg-background dark:bg-primary px-4 py-3 pr-14 text-sm font-medium text-primary
                 dark:text-surface outline-hidde transition-all duration-200
                 focus:border-primary focus:ring-4 focus:ring-primary/10
                 dark:focus:border-primaryLight dark:focus:ring-primaryLight/10 placeholder:text-secondary/50 "
              />
              <span
                className=" absolute right-4 top-1/2 -translate-y-1/2  text-xs font-semibold
                   text-secondary dark:text-secondaryLight"
              >
                ساعة
              </span>
            </div>
          </div>

          {/* حقل الملاحظات التشغيلية */}
          <div>
            <label className="block text-xs font-bold text-secondary dark:text-secondaryLight mb-1.5 flex items-center gap-1">
              <FiFileText size={14} />
              <span>{t('molds.log.notes')}</span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              className="w-full px-3 py-2.5 rounded-lg border border-secondaryLighter dark:border-primary/30 bg-background dark:bg-primary text-sm text-primary dark:text-surface focus:outline-hidden focus:border-primary dark:focus:border-primaryLight transition-colors resize-none leading-relaxed"
              placeholder={t('molds.log.notes_placeholder')}
            />
          </div>

          {/* أزرار التحكم بالأسفل */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-secondaryLighter dark:border-primary/20">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-bold text-secondary dark:text-secondaryLight bg-secondaryLighter/40 dark:bg-primary/50 hover:bg-secondaryLighter/70 transition-all cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-bold bg-primary dark:bg-primaryLight text-white dark:text-primary flex items-center gap-1.5 hover:opacity-90 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <FiCheck size={16} />
              <span>{t('molds.log.save')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
