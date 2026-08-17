// MainLayout.tsx
import { Outlet, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FaBars } from 'react-icons/fa';
import { isLang } from './i18n';
import Sidebar from './shared/Sidebar';

const MainLayout = () => {
  const { lang } = useParams();
  const { i18n, t } = useTranslation();

  // درج الجوال — مغلق افتراضياً
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (isLang(lang) && lang !== i18n.language) {
      i18n.changeLanguage(lang);
    }
  }, [lang, i18n]);

  // منع تمرير الصفحة خلف الدرج وهو مفتوح
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    // الاتجاه يأتي من <html dir> — لا حاجة لـ flex-row-reverse
    <div className="flex min-h-screen bg-gray-100 dark:bg-primaryDarker">
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />

      <div className="flex flex-col flex-1 min-w-0">
        {/* شريط علوي للجوال فقط */}
        <header
          className="
            lg:hidden sticky top-0 z-30
            flex items-center gap-3 px-4 h-14
            bg-primaryHover dark:bg-primary text-surface
            shadow-md
          "
        >
          <button
            onClick={() => setMobileOpen(true)}
            aria-label={t('nav.menu')}
            className="p-2 -ms-2 rounded-lg hover:bg-primaryDark transition cursor-pointer"
          >
            <FaBars className="text-xl" />
          </button>

          <img src="/logo.png" alt="Al-Aws" className="h-8 w-auto object-contain" />
        </header>

        {/* min-w-0 يمنع الجداول العريضة من تمديد الصفحة أفقياً */}
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default MainLayout;
