import type { Company } from '../../shared/contexts/tenantState';

interface PageLoaderProps {
  company?: Pick<Company, 'name' | 'slug' | 'logo_url' | 'is_demo'> | null;
  isDemo?: boolean;
}

const PageLoader = ({ company, isDemo = false }: PageLoaderProps) => {
  const logoUrl =
    isDemo || company?.is_demo
      ? null
      : (company?.logo_url ?? (company?.slug === 'al-aws' ? '/logo1.png' : null));

  return (
    <main
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-screen items-center justify-center bg-transparent p-4 font-cairo"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-brand/15 bg-white/90 p-6 text-center shadow-lg backdrop-blur-md dark:bg-[#0D1B30]/90">
        {logoUrl && (
          <img
            src={logoUrl}
            alt={company?.name || 'AL-AWS'}
            className="h-16 w-auto max-w-[10rem] object-contain"
          />
        )}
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
};

export default PageLoader;
