import React, { useState } from 'react';
import { FaSignOutAlt } from 'react-icons/fa';
import ResponsiveModal from './ResponsiveModal';
import { useLang } from '../hooks/useLang';
import { supabase } from '../../utils/supabaseClient';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * مودال تأكيد تسجيل الخروج (مشترك بين القائمة الجانبية وقائمة الإعدادات).
 * ينفّذ signOut فعلياً ثم يعيد التوجيه للجذر ليكتشف النظام غياب الجلسة.
 */
const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { t } = useLang();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleConfirm = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error('Error signing out:', error.message);
        alert(t('auth.logout_error'));
        setIsLoggingOut(false);
        return;
      }

      // إعادة التوجيه للجذر: النظام سيعرض صفحة الدخول تلقائياً لغياب الجلسة
      window.location.replace('/');
    } catch (err) {
      console.error('Unexpected error while signing out:', err);
      alert(t('auth.logout_error'));
      setIsLoggingOut(false);
    }
  };

  return (
    <ResponsiveModal isOpen={isOpen} onClose={onClose} size="sm">
      <div className="flex flex-col items-center text-center mt-2">
        <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center text-rose-600 dark:text-rose-400 mb-4">
          <FaSignOutAlt className="w-5 h-5" />
        </div>

        <h3 className="text-lg font-black text-gray-900 dark:text-surface mb-2">
          {t('auth.logout_modal.title')}
        </h3>

        <p className="text-sm text-secondary dark:text-secondaryLight/80 leading-relaxed">
          {t('auth.logout_modal.message')}
        </p>
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 mt-6">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isLoggingOut}
          className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm py-2.5 rounded-xl transition active:scale-95 shadow-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isLoggingOut && (
            <span
              aria-hidden="true"
              className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
            />
          )}
          {isLoggingOut
            ? t('auth.logout_modal.logging_out')
            : t('auth.logout_modal.confirm')}
        </button>

        <button
          type="button"
          onClick={onClose}
          disabled={isLoggingOut}
          className="flex-1 border border-secondaryLighter dark:border-primary/40 text-secondary dark:text-secondaryLight font-bold text-sm py-2.5 rounded-xl hover:bg-secondaryLighter/10 dark:hover:bg-primary/50 transition active:scale-95 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {t('auth.logout_modal.cancel')}
        </button>
      </div>
    </ResponsiveModal>
  );
};

export default LogoutConfirmModal;
