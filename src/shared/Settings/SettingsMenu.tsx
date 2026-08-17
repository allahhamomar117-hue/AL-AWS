import { useState, useEffect } from "react";
import { FaSignOutAlt } from "react-icons/fa";
import LogoutConfirmModal from "../components/LogoutConfirmModal";
import { useLang } from "../hooks/useLang";

export default function SettingsMenu() {
  const { t, isArabic, toggleLang } = useLang();

  const [openPopupLogOut, setOpenPopupLogOut] = useState(false);
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("darkMode") === "true"
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("darkMode", String(darkMode));
  }, [darkMode]);

  return (
    <>
      <div
        className={`
          absolute mt-3 w-56 rounded-xl shadow-xl border overflow-hidden
          bg-bg dark:bg-bg-dark
          text-text dark:text-text-dark
          border-border dark:border-border-dark
          ${isArabic ? "left-0 text-right" : "right-0 text-left"}
        `}
      >

        {/* Dark mode toggle */}
        <button
          onClick={() => setDarkMode(!darkMode)}
          className={`
            w-full px-4 py-2 flex justify-between items-center
            ${isArabic ? "flex-row-reverse" : "flex-row"}
            hover:bg-surface dark:hover:bg-surface-dark
            transition
          `}
        >
          <span>{t("settings.dark_mode")}</span>
          <span>{darkMode ? "☀️" : "🌙"}</span>
        </button>

        {/* Language */}
        <button
          onClick={toggleLang}
          className={`
            w-full px-4 py-2 flex justify-between items-center
            ${isArabic ? "flex-row-reverse" : "flex-row"}
            hover:bg-surface dark:hover:bg-surface-dark
            transition
          `}
        >
          <span>{t("settings.language")}</span>
          <span>{isArabic ? "EN" : "AR"}</span>
        </button>

        {/* Divider */}
        <div className="h-px bg-border dark:bg-border-dark my-1" />

        {/* Logout */}
        <button
          onClick={() => setOpenPopupLogOut(true)}
          className={`
            w-full px-4 py-2 flex items-center gap-2
            ${isArabic ? "flex-row-reverse" : "flex-row"}
            text-red-500
            hover:bg-red-50 dark:hover:bg-red-900/20
            transition
          `}
        >
          <FaSignOutAlt />
          {t("settings.logout")}
        </button>
      </div>

      <LogoutConfirmModal
        isOpen={openPopupLogOut}
        onClose={() => setOpenPopupLogOut(false)}
      />
    </>
  );
}