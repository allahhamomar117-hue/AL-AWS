import { Factory } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BrandImage } from '../../shared/CompanyBrand';
import { getBrand, type BrandCompany } from '../../shared/contexts/tenantState';

interface PageLoaderProps {
  company?: BrandCompany | null;
  isDemo?: boolean;
}

const PageLoader = ({ company, isDemo = false }: PageLoaderProps) => {
  const { t } = useTranslation();
  const brand = getBrand(company, null, isDemo, t('demo.company_name'));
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
          <BrandImage
            brand={brand}
            decorative
            fallback={
              brand.demo ? (
                <Factory size={36} className="text-slate-500" />
              ) : null
            }
            className="h-full w-auto max-w-[10rem] object-contain rounded-md dark:bg-white"
          />
        </div>
        <div
          aria-hidden="true"
          className="h-10 w-10 animate-spin rounded-full border-4 border-brand/15 border-t-[#0044AA]"
        />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          جارٍ تجهيز البيانات…
        </p>
      </div>
    </main>
  );
};

export default PageLoader;
