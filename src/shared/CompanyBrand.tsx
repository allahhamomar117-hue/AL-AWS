import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Factory } from 'lucide-react';
import { getBrand, useTenant } from './contexts/tenantState';

interface CompanyBrandProps {
  imageClassName: string;
  fallbackClassName: string;
  iconSize: number;
}

export function BrandImage({
  brand,
  className,
  fallback = null,
  decorative = false,
}: {
  brand: ReturnType<typeof getBrand>;
  className?: string;
  fallback?: React.ReactNode;
  decorative?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = brand.logo === failed ? brand.fallbackLogo : brand.logo;
  const [fallbackFailed, setFallbackFailed] = useState(false);
  if (!src || (src === brand.fallbackLogo && fallbackFailed)) return fallback;
  return (
    <img
      src={src}
      alt={decorative ? '' : brand.name}
      className={className}
      onError={() => {
        if (src === brand.fallbackLogo) setFallbackFailed(true);
        else setFailed(src);
      }}
    />
  );
}

export default function CompanyBrand({
  imageClassName,
  fallbackClassName,
  iconSize,
}: CompanyBrandProps) {
  const { company, appSettings, isDemoGuest } = useTenant();
  const { t } = useTranslation();
  const brand = getBrand(
    company,
    appSettings.logo_url,
    isDemoGuest,
    t('demo.company_name')
  );
  return (
    <BrandImage
      brand={brand}
      className={imageClassName}
      fallback={
        <span className={fallbackClassName}>
          <Factory aria-hidden="true" size={iconSize} />
          <span>{brand.name || 'المعمل'}</span>
        </span>
      }
    />
  );
}
