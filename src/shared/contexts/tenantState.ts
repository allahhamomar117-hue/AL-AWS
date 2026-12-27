import type { Permissions } from '../../../supabase/functions/_shared/permissions';
import { createContext, useContext } from 'react';

export type CompanyRole = 'SUPER_ADMIN' | 'ADMIN' | 'STAFF' | 'OPERATOR' | 'DEMO_VIEWER';

export interface Company {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface CompanyMembership {
  permissions?: Partial<Permissions>;
  user_id: string;
  company_id: string | null;
  role: CompanyRole;
  full_name: string;
  email: string;
  is_active: boolean;
}

export interface TenantContextValue {
  membership: CompanyMembership;
  company: Company | null;
  appSettings: {
    logo_url: string | null;
    currency_symbol: string;
    qr_code_data: string | null;
    qr_code_enabled: boolean;
  };
  invoiceSettings: { address: string | null; phone: string | null };
  companyId: string;
  isDemoGuest: boolean;
  isDemoInteractive: boolean;
  notifyDemoBlocked: () => void;
  updateCompany: (updates: Partial<Pick<Company, 'name' | 'logo_url'>>) => void;
  refreshTenant: () => Promise<void>;
}

export const TenantContext = createContext<TenantContextValue | null>(null);

export type BrandCompany = Pick<
  Company,
  'slug' | 'name' | 'logo_url' | 'is_demo'
>;

export function getBrand(
  company?: BrandCompany | null,
  settingsLogo?: string | null,
  guest = false,
  demoName?: string
) {
  const demo = guest || company?.is_demo === true;
  const official = !demo && company?.slug === 'al-aws';
  const fallbackLogo = official ? '/logo1.png' : null;
  return {
    demo,
    official,
    name: demo
      ? demoName || company?.name || 'Sample Plastics Factory'
      : company?.name || (official ? 'شركة الأوس' : ''),
    logo: demo ? null : company?.logo_url || settingsLogo || fallbackLogo,
    fallbackLogo,
  };
}

// Mask legacy branding in company and account labels without changing stored values.
export function accountLabel(value: string, demo = false) {
  return demo && /al[\s_-]*aws|ال[أا]وس/i.test(value) ? '—' : value;
}

export function useTenant(): TenantContextValue {
  const tenant = useContext(TenantContext);
  if (!tenant) {
    throw new Error(
      'useTenant must be used within an authenticated TenantProvider'
    );
  }
  return tenant;
}
