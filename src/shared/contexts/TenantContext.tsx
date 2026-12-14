import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import PageLoader from '../../components/ui/PageLoader';
import { supabase } from '../../utils/supabaseClient';
import { readInvoiceQrSettings } from '../../utils/invoiceQrSettings';

export type CompanyRole = 'SUPER_ADMIN' | 'ADMIN' | 'STAFF' | 'DEMO_VIEWER';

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
  user_id: string;
  company_id: string | null;
  role: CompanyRole;
  full_name: string;
  email: string;
  is_active: boolean;
}

interface JoinedMembership extends CompanyMembership {
  companies: Company | Company[] | null;
}

interface TenantContextValue {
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
  notifyDemoBlocked: () => void;
  updateCompany: (updates: Partial<Pick<Company, 'name' | 'logo_url'>>) => void;
  refreshTenant: () => Promise<void>;
}

const TenantContext = createContext<TenantContextValue | null>(null);

interface TenantProviderProps {
  userId: string;
  isDemoGuest?: boolean;
  children: ReactNode;
}

export function TenantProvider({
  userId,
  isDemoGuest = false,
  children,
}: TenantProviderProps) {
  const [tenant, setTenant] = useState<TenantContextValue | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenant) return;
    try {
      const logoUrl = tenant.company?.logo_url || tenant.appSettings.logo_url;
      if (logoUrl) {
        localStorage.setItem('company_logo_url', logoUrl);
      } else {
        localStorage.removeItem('company_logo_url');
      }
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }, [tenant]);

  const updateCompany = (
    updates: Partial<Pick<Company, 'name' | 'logo_url'>>
  ) => {
    setTenant((current) =>
      current && current.company
        ? { ...current, company: { ...current.company, ...updates } }
        : current
    );
  };
  const refreshTenant = async () => {
    const targetCompanyId = tenant?.companyId;
    if (!targetCompanyId) throw new Error('تعذر تحديد الشركة الحالية.');
    const [companyResult, appSettingsResult, invoiceSettingsResult] =
      await Promise.all([
        supabase
          .from('companies')
          .select('name, logo_url')
          .eq('id', targetCompanyId)
          .maybeSingle(),
        supabase
          .from('app_settings')
          .select('logo_url, currency_symbol, qr_code_data, qr_code_enabled')
          .eq('id', 1)
          .eq('company_id', targetCompanyId)
          .maybeSingle(),
        supabase
          .from('invoice_settings')
          .select('address, phone')
          .eq('id', 1)
          .eq('company_id', targetCompanyId)
          .maybeSingle(),
      ]);
    if (companyResult.error) throw new Error(companyResult.error.message);
    if (appSettingsResult.error)
      throw new Error(appSettingsResult.error.message);
    if (invoiceSettingsResult.error)
      throw new Error(invoiceSettingsResult.error.message);
    if (!companyResult.data) throw new Error('تعذر تحديث بيانات الشركة.');
    const refreshedCompany = companyResult.data;
    const qrCache = readInvoiceQrSettings(targetCompanyId);

    setTenant((current) =>
      current && current.companyId === targetCompanyId
        ? {
            ...current,
            company: current.company
              ? {
                  ...current.company,
                  name: refreshedCompany.name,
                  logo_url: refreshedCompany.logo_url,
                }
              : current.company,
            appSettings: {
              logo_url: appSettingsResult.data?.logo_url ?? null,
              currency_symbol: appSettingsResult.data?.currency_symbol ?? '$',
              qr_code_data:
                appSettingsResult.data?.qr_code_data ?? qrCache.data,
              qr_code_enabled:
                appSettingsResult.data?.qr_code_enabled ?? qrCache.enabled,
            },
            invoiceSettings: {
              address: invoiceSettingsResult.data?.address ?? null,
              phone: invoiceSettingsResult.data?.phone ?? null,
            },
          }
        : current
    );
  };

  useEffect(() => {
    let active = true;

    if (isDemoGuest) {
      const loadDemoCompany = async () => {
        setTenant(null);
        setError(null);
        const { data, error: queryError } = await supabase
          .from('companies')
          .select('id, name, slug, logo_url, is_active, is_demo, created_at')
          .eq('slug', 'demo-factory')
          .eq('is_demo', true)
          .maybeSingle();

        if (!active) return;
        if (queryError || !data) {
          setError(queryError?.message ?? 'شركة العرض غير موجودة.');
          return;
        }

        const demoCompany = data as unknown as Company;
        if (!demoCompany.is_active) {
          setError('معاينة الشركة متوقفة حالياً.');
          return;
        }
        const { data: appSettings } = await supabase
          .from('app_settings')
          .select('logo_url, currency_symbol, qr_code_data, qr_code_enabled')
          .eq('id', 1)
          .eq('company_id', demoCompany.id)
          .maybeSingle();
        const { data: invoiceSettings } = await supabase
          .from('invoice_settings')
          .select('address, phone')
          .eq('id', 1)
          .eq('company_id', demoCompany.id)
          .maybeSingle();
        const companyWithLogo = {
          ...demoCompany,
          logo_url: demoCompany.logo_url ?? appSettings?.logo_url ?? null,
        };
        const qrCache = readInvoiceQrSettings(demoCompany.id);

        setTenant({
          membership: {
            user_id: 'demo-guest',
            company_id: companyWithLogo.id,
            role: 'DEMO_VIEWER',
            full_name: 'زائر تجريبي',
            email: '',
            is_active: true,
          },
          company: companyWithLogo,
          appSettings: {
            logo_url: appSettings?.logo_url ?? null,
            currency_symbol: appSettings?.currency_symbol ?? '$',
            qr_code_data: appSettings?.qr_code_data ?? qrCache.data,
            qr_code_enabled: appSettings?.qr_code_enabled ?? qrCache.enabled,
          },
          invoiceSettings: {
            address: invoiceSettings?.address ?? null,
            phone: invoiceSettings?.phone ?? null,
          },
          companyId: companyWithLogo.id,
          isDemoGuest: true,
          notifyDemoBlocked: () =>
            window.dispatchEvent(new Event('demo-action-blocked')),
          updateCompany,
          refreshTenant,
        });
      };

      void loadDemoCompany();
      return () => {
        active = false;
      };
    }

    const loadMembership = async () => {
      setTenant(null);
      setError(null);

      const { data: superAdminData } = await supabase
        .from('company_users')
        .select('user_id, company_id, role, full_name, email, is_active')
        .eq('user_id', userId)
        .eq('role', 'SUPER_ADMIN')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();

      if (!active) return;
      if (superAdminData) {
        const superAdmin = superAdminData as unknown as CompanyMembership;
        const requestedCompanyId = sessionStorage.getItem(
          'super-admin-company'
        );
        let companyQuery = supabase
          .from('companies')
          .select('id, name, slug, logo_url, is_active, is_demo, created_at');
        if (requestedCompanyId) {
          companyQuery = companyQuery.eq('id', requestedCompanyId);
        } else {
          companyQuery = companyQuery.eq('slug', 'al-aws');
        }
        let { data: selectedCompany } = await companyQuery.maybeSingle();
        if (!selectedCompany) {
          const fallback = await supabase
            .from('companies')
            .select('id, name, slug, logo_url, is_active, is_demo, created_at')
            .eq('slug', 'al-aws')
            .maybeSingle();
          selectedCompany = fallback.data;
          sessionStorage.removeItem('super-admin-company');
        }
        if (!selectedCompany) {
          setError('لا توجد شركة متاحة لهذا الحساب.');
          return;
        }
        const company = selectedCompany as unknown as Company;
        if (!company.is_active) {
          setError('اشتراك هذه الشركة متوقف حالياً.');
          return;
        }
        if (superAdmin.company_id !== company.id) {
          const { error: switchError } = await supabase
            .from('company_users')
            .update({ company_id: company.id })
            .eq('user_id', userId)
            .eq('role', 'SUPER_ADMIN');
          if (switchError) {
            setError(switchError.message);
            return;
          }
        }
        const { data: appSettings } = await supabase
          .from('app_settings')
          .select('logo_url, currency_symbol, qr_code_data, qr_code_enabled')
          .eq('id', 1)
          .eq('company_id', company.id)
          .maybeSingle();
        const qrCache = readInvoiceQrSettings(company.id);
        const { data: invoiceSettings } = await supabase
          .from('invoice_settings')
          .select('address, phone')
          .eq('id', 1)
          .eq('company_id', company.id)
          .maybeSingle();
        setTenant({
          membership: { ...superAdmin, company_id: company.id },
          company,
          appSettings: {
            logo_url: appSettings?.logo_url ?? null,
            currency_symbol: appSettings?.currency_symbol ?? '$',
            qr_code_data: appSettings?.qr_code_data ?? qrCache.data,
            qr_code_enabled: appSettings?.qr_code_enabled ?? qrCache.enabled,
          },
          invoiceSettings: {
            address: invoiceSettings?.address ?? null,
            phone: invoiceSettings?.phone ?? null,
          },
          companyId: company.id,
          isDemoGuest: false,
          notifyDemoBlocked: () =>
            window.dispatchEvent(new Event('demo-action-blocked')),
          updateCompany,
          refreshTenant,
        });
        return;
      }

      const { data, error: queryError } = await supabase
        .from('company_users')
        .select(
          'user_id, company_id, role, full_name, email, is_active, companies (id, name, slug, logo_url, is_active, is_demo, created_at)'
        )
        .eq('user_id', userId)
        .eq('is_active', true)
        .not('company_id', 'is', null)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (!active) return;
      if (queryError) {
        setError(queryError.message);
        return;
      }

      const joined = data as unknown as JoinedMembership | null;
      if (!joined) {
        setError(
          'لا توجد عضوية نشطة لهذا الحساب. يرجى التواصل مع مدير النظام.'
        );
        return;
      }
      if (!joined.company_id) {
        setError('هذا الحساب غير مرتبط بشركة تشغيلية.');
        return;
      }

      const joinedCompany = Array.isArray(joined.companies)
        ? (joined.companies[0] ?? null)
        : joined.companies;
      if (joined.company_id && (!joinedCompany || !joinedCompany.is_active)) {
        setError('الشركة المرتبطة بهذا الحساب غير متاحة حالياً.');
        return;
      }

      const { data: appSettings } = await supabase
        .from('app_settings')
        .select('logo_url, currency_symbol, qr_code_data, qr_code_enabled')
        .eq('id', 1)
        .eq('company_id', joined.company_id)
        .maybeSingle();
      const { data: invoiceSettings } = await supabase
        .from('invoice_settings')
        .select('address, phone')
        .eq('id', 1)
        .eq('company_id', joined.company_id)
        .maybeSingle();
      const companyWithLogo = joinedCompany
        ? {
            ...joinedCompany,
            logo_url: joinedCompany.logo_url ?? appSettings?.logo_url ?? null,
          }
        : null;
      const qrCache = readInvoiceQrSettings(joined.company_id);

      setTenant({
        membership: {
          user_id: joined.user_id,
          company_id: joined.company_id,
          role: joined.role,
          full_name: joined.full_name,
          email: joined.email,
          is_active: joined.is_active,
        },
        company: companyWithLogo,
        appSettings: {
          logo_url: appSettings?.logo_url ?? null,
          currency_symbol: appSettings?.currency_symbol ?? '$',
          qr_code_data: appSettings?.qr_code_data ?? qrCache.data,
          qr_code_enabled: appSettings?.qr_code_enabled ?? qrCache.enabled,
        },
        invoiceSettings: {
          address: invoiceSettings?.address ?? null,
          phone: invoiceSettings?.phone ?? null,
        },
        companyId: joined.company_id,
        isDemoGuest: false,
        notifyDemoBlocked: () =>
          window.dispatchEvent(new Event('demo-action-blocked')),
        updateCompany,
        refreshTenant,
      });
    };

    void loadMembership();
    return () => {
      active = false;
    };
  }, [userId, isDemoGuest]);

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-center">
        <p role="alert" className="max-w-lg text-red-700 dark:text-red-300">
          تعذر تحميل بيانات الشركة: {error}
        </p>
      </main>
    );
  }

  if (!tenant) return <PageLoader />;

  return (
    <TenantContext.Provider value={tenant}>{children}</TenantContext.Provider>
  );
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
