import { FaIndustry } from 'react-icons/fa';

const PageLoader = () => (
  <main
    role="status"
    aria-live="polite"
    aria-busy="true"
    className="flex min-h-screen items-center justify-center bg-transparent p-4 font-cairo"
  >
    <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-brand/15 bg-white/90 p-6 text-center shadow-lg backdrop-blur-md dark:bg-[#0D1B30]/90">
      <div className="flex items-center gap-2 text-brand dark:text-blue-300">
        <FaIndustry aria-hidden="true" className="text-xl" />
        <span className="text-lg font-black">AL-AWS</span>
      </div>
      <div
        aria-hidden="true"
        className="h-10 w-10 animate-spin rounded-full border-4 border-brand/15 border-t-[#0044AA]"
      />
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        جاري تجهيز البيانات...
      </p>
    </div>
  </main>
);

export default PageLoader;