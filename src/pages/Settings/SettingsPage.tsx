import React, { useEffect, useState } from 'react';
import { FaSignOutAlt, FaUser } from 'react-icons/fa';
import { LuMoon, LuSun, LuLanguages } from 'react-icons/lu';
import { useLang } from '../../shared/hooks/useLang';
import { useAuthUser } from '../../shared/hooks/useAuthUser';
import LogoutConfirmModal from '../../shared/components/LogoutConfirmModal';

const SettingsPage: React.FC = () => {
  const { t, isArabic, toggleLang } = useLang();
  const {
    email: userEmail,
    initial: userInitial,
    isLoading: isLoadingUser,
  } = useAuthUser();

  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('darkMode') === 'true'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('darkMode', String(darkMode));
  }, [darkMode]);

  return (
    <div className="min-h-screen bg-background dark:bg-primary p-4 md:p-8 font-cairo transition-colors duration-300">
      <div className="w-full max-w-3xl mx-auto">
        {/* ترويسة الصفحة */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-xl sm:text-2xl font-black text-primary dark:text-surface">
            {t('settings.page_title')}
          </h1>
          <p className="text-secondary dark:text-secondaryLight mt-1 text-sm sm:text-base">
            {t('settings.page_subtitle')}
          </p>
        </div>

        {/* ------- قسم الحساب ------- */}
        <section className="bg-surface dark:bg-primaryDark rounded-2xl border border-secondaryLighter dark:border-primary/40 shadow-sm p-5 sm:p-6 mb-6">
          <h2 className="text-base font-black text-primary dark:text-surface mb-4">
            {t('settings.account_title')}
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {/* الأفاتار + الإيميل */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-12 h-12 shrink-0 rounded-full bg-primary/10 dark:bg-primaryLight/20 text-primary dark:text-primaryLight flex items-center justify-center font-black">
                {isLoadingUser ? (
                  <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                ) : userEmail ? (
                  userInitial
                ) : (
                  <FaUser className="w-5 h-5" />
                )}
              </div>

              {/* min-w-0 ضرورية ليعمل التقصير داخل flex */}
              <div className="min-w-0 flex-1 text-start">
                <p className="text-[11px] uppercase tracking-wide text-secondary dark:text-secondaryLight/70">
                  {t('settings.signed_in_as')}
                </p>
                <p
                  dir="ltr"
                  title={userEmail || undefined}
                  className={`truncate text-sm font-bold ${
                    isArabic ? 'text-right' : 'text-left'
                  } ${
                    userEmail
                      ? 'text-primary dark:text-surface'
                      : 'text-secondary dark:text-secondaryLight/70'
                  }`}
                >
                  {isLoadingUser
                    ? t('common.loading')
                    : userEmail || t('settings.no_email')}
                </p>
              </div>
            </div>

            {/* زر تسجيل الخروج */}
            <button
              type="button"
              onClick={() => setIsLogoutModalOpen(true)}
              className="shrink-0 flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl transition active:scale-95 shadow-sm cursor-pointer"
            >
              <FaSignOutAlt />
              {t('settings.logout')}
            </button>
          </div>
        </section>

        {/* ------- قسم التفضيلات ------- */}
        <section className="bg-surface dark:bg-primaryDark rounded-2xl border border-secondaryLighter dark:border-primary/40 shadow-sm p-5 sm:p-6">
          <h2 className="text-base font-black text-primary dark:text-surface mb-4">
            {t('settings.preferences_title')}
          </h2>

          <div className="flex flex-col divide-y divide-secondaryLighter/60 dark:divide-primary/30">
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="flex items-center justify-between gap-3 py-3 text-start hover:bg-secondaryLighter/20 dark:hover:bg-primary/30 rounded-lg px-2 -mx-2 transition cursor-pointer"
            >
              <span className="flex items-center gap-3 text-sm font-bold text-primary dark:text-surface">
                <span className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-primaryLight/15 text-primary dark:text-primaryLight flex items-center justify-center">
                  {darkMode ? <LuSun size={16} /> : <LuMoon size={16} />}
                </span>
                {t('settings.dark_mode')}
              </span>
              <span className="text-xs font-bold text-secondary dark:text-secondaryLight">
                {darkMode ? t('settings.on') : t('settings.off')}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="flex items-center justify-between gap-3 py-3 text-start hover:bg-secondaryLighter/20 dark:hover:bg-primary/30 rounded-lg px-2 -mx-2 transition cursor-pointer"
            >
              <span className="flex items-center gap-3 text-sm font-bold text-primary dark:text-surface">
                <span className="w-9 h-9 rounded-xl bg-primary/10 dark:bg-primaryLight/15 text-primary dark:text-primaryLight flex items-center justify-center">
                  <LuLanguages size={16} />
                </span>
                {t('settings.language')}
              </span>
              <span className="text-xs font-bold text-secondary dark:text-secondaryLight">
                {isArabic ? 'العربية' : 'English'}
              </span>
            </button>
          </div>
        </section>
      </div>

      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
      />
    </div>
  );
};

export default SettingsPage;
