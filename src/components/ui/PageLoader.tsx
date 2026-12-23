import type { Company } from '../../shared/contexts/tenantState';

interface PageLoaderProps {
  company?: Pick<Company, 'name' | 'slug' | 'logo_url' | 'is_demo'> | null;
  isDemo?: boolean;
}

const getCachedLogo = (): { logoUrl: string | null; isOfficial: boolean } => {
  try {
    return {
      logoUrl: localStorage.getItem('company_logo_url'),
      isOfficial: localStorage.getItem('company_is_official') === 'true',
    };
  } catch {
    return { logoUrl: null, isOfficial: false };
  }
};

const PageLoader = ({ company, isDemo = false }: PageLoaderProps) => {
  const cachedLogo = getCachedLogo();
  const isDemoCompany = isDemo || company?.is_demo === true;
  const logoUrl = isDemoCompany
    ? null
    : company
      ? company.logo_url || (company.slug === 'al-aws' ? '/logo1.png' : null)
      : cachedLogo.logoUrl || (cachedLogo.isOfficial ? '/logo1.png' : null);

  return (
    <main
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-screen items-center justify-center bg-transparent p-4 font-cairo"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-brand/15 bg-white/90 p-6 text-center shadow-lg backdrop-blur-md dark:bg-[#0D1B30]/90">
        <div
          aria-hidden="true"
          className="flex h-16 w-full items-center justify-center"
        >
          {!isDemoCompany && logoUrl && (
            <img
              src={logoUrl}
              alt={company?.name || 'AL-AWS'}
              className="h-full w-auto max-w-[10rem] object-contain"
            />
          )}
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
};

export default PageLoader;
