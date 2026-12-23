import { useCallback, useEffect, useState, type ReactNode } from 'react';
import PageLoader from '../../components/ui/PageLoader';
import { supabase } from '../../utils/supabaseClient';
import { readInvoiceQrSettings } from '../../utils/invoiceQrSettings';
import {
  TenantContext,
  type Company,
  type CompanyMembership,
  type TenantContextValue,
} from './tenantState';

interface JoinedMembership extends CompanyMembership {
  companies: Company | Company[] | null;
}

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
  const [loadingCompany, setLoadingCompany] = useState<
    Pick<Company, 'name' | 'slug' | 'logo_url' | 'is_demo'> | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenant) return;
    if (tenant.isDemoGuest || tenant.company?.is_demo) return;
    try {
      const logoUrl = tenant.company?.logo_url || tenant.appSettings.logo_url;
      if (logoUrl) {
        localStorage.setItem('company_logo_url', logoUrl);
      } else {
        localStorage.removeItem('company_logo_url');
      }
      localStorage.setItem(
        'company_is_official',
        String(tenant.company?.slug === 'al-aws')
      );
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
  }, [tenant]);

  const updateCompany = useCallback(
    (updates: Partial<Pick<Company, 'name' | 'logo_url'>>) => {
      setTenant((current) =>
        current && current.company
          ? { ...current, company: { ...current.company, ...updates } }
          : current
      );
    },
    []
  );
  const refreshTenantForCompany = useCallback(
    async (targetCompanyId: string) => {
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
                currency_symbol: '$',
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
    },
    []
  );

  useEffect(() => {
    let active = true;

    if (isDemoGuest) {
      const loadDemoCompany = async () => {
        setTenant(null);
        setLoadingCompany(null);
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
            currency_symbol: '$',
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
          refreshTenant: () => refreshTenantForCompany(companyWithLogo.id),
        });
      };

      void loadDemoCompany();
      return () => {
        active = false;
      };
    }

    const loadMembership = async () => {
      setTenant(null);
      setLoadingCompany(null);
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
        setLoadingCompany(company);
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
        setLoadingCompany({
          ...company,
          logo_url: company.logo_url ?? appSettings?.logo_url ?? null,
        });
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
            currency_symbol: '$',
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
          refreshTenant: () => refreshTenantForCompany(company.id),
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
      const joinedCompanyId = joined.company_id;

      const joinedCompany = Array.isArray(joined.companies)
        ? (joined.companies[0] ?? null)
        : joined.companies;
      if (!joinedCompany || !joinedCompany.is_active) {
        setError('الشركة المرتبطة بهذا الحساب غير متاحة حالياً.');
        return;
      }
      setLoadingCompany(joinedCompany);

      const { data: appSettings } = await supabase
        .from('app_settings')
        .select('logo_url, currency_symbol, qr_code_data, qr_code_enabled')
        .eq('id', 1)
        .eq('company_id', joinedCompanyId)
        .maybeSingle();
      const { data: invoiceSettings } = await supabase
        .from('invoice_settings')
        .select('address, phone')
        .eq('id', 1)
        .eq('company_id', joinedCompanyId)
        .maybeSingle();
      const companyWithLogo = joinedCompany
        ? {
            ...joinedCompany,
            logo_url: joinedCompany.logo_url ?? appSettings?.logo_url ?? null,
          }
        : null;
      setLoadingCompany(companyWithLogo);
      const qrCache = readInvoiceQrSettings(joinedCompanyId);

      setTenant({
        membership: {
          user_id: joined.user_id,
          company_id: joinedCompanyId,
          role: joined.role,
          full_name: joined.full_name,
          email: joined.email,
          is_active: joined.is_active,
        },
        company: companyWithLogo,
        appSettings: {
          logo_url: appSettings?.logo_url ?? null,
          currency_symbol: '$',
          qr_code_data: appSettings?.qr_code_data ?? qrCache.data,
          qr_code_enabled: appSettings?.qr_code_enabled ?? qrCache.enabled,
        },
        invoiceSettings: {
          address: invoiceSettings?.address ?? null,
          phone: invoiceSettings?.phone ?? null,
        },
        companyId: joinedCompanyId,
        isDemoGuest: false,
        notifyDemoBlocked: () =>
          window.dispatchEvent(new Event('demo-action-blocked')),
        updateCompany,
        refreshTenant: () => refreshTenantForCompany(joinedCompanyId),
      });
    };

    void loadMembership();
    return () => {
      active = false;
    };
  }, [userId, isDemoGuest, refreshTenantForCompany, updateCompany]);

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6 text-center">
        <p role="alert" className="max-w-lg text-red-700 dark:text-red-300">
          تعذر تحميل بيانات الشركة: {error}
        </p>
      </main>
    );
  }

  if (!tenant) return <PageLoader company={loadingCompany} isDemo={isDemoGuest} />;

  return (
    <TenantContext.Provider value={tenant}>{children}</TenantContext.Provider>
  );
}
