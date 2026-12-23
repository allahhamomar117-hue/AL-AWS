import { useState } from 'react';
import { Factory } from 'lucide-react';
import { useTenant } from './contexts/tenantState';

interface CompanyBrandProps {
  imageClassName: string;
  fallbackClassName: string;
  fallbackLabel: string;
  iconSize: number;
}

export default function CompanyBrand({
  imageClassName,
  fallbackClassName,
  fallbackLabel,
  iconSize,
}: CompanyBrandProps) {
  const { company, appSettings, isDemoGuest } = useTenant();
  const logoSrc = isDemoGuest
    ? ''
    : company?.logo_url ||
      appSettings.logo_url ||
      (company?.slug === 'al-aws' ? '/logo1.png' : '');
  const [failedLogoSrc, setFailedLogoSrc] = useState('');

  if (logoSrc && failedLogoSrc !== logoSrc) {
    return (
      <img
        key={logoSrc}
        src={logoSrc}
        onError={() => setFailedLogoSrc(logoSrc)}
        alt={company?.name || 'AL-AWS'}
        className={imageClassName}
      />
    );
  }

  return (
    <span className={fallbackClassName}>
      <Factory aria-hidden="true" size={iconSize} />
      <span>{fallbackLabel}</span>
    </span>
  );
}
