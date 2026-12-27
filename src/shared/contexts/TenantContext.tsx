import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import PageLoader from '../../components/ui/PageLoader';
import { supabase } from '../../utils/supabaseClient';
import { readInvoiceQrSettings } from '../../utils/invoiceQrSettings';
import { DEMO_COMPANY_ID } from '../../utils/demoDatabase';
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

const demoTenant: TenantContextValue = {
  membership: {
    user_id: 'demo-visitor',
    company_id: DEMO_COMPANY_ID,
    role: 'ADMIN',
    full_name: 'Demo visitor',
    email: '',
    is_active: true,
  },
  company: {
    id: DEMO_COMPANY_ID,
    name: 'Sample Plastics Factory',
    slug: 'demo-factory',
    logo_url: null,
    is_active: true,
    is_demo: true,
    created_at: '2026-01-01T08:00:00.000Z',
  },
  appSettings: {
    logo_url: null,
    currency_symbol: '$',
    qr_code_data: null,
    qr_code_enabled: false,
  },
  invoiceSettings: {
    address: 'Industrial Zone, Aleppo',
    phone: '+963 21 555 0142',
  },
  companyId: DEMO_COMPANY_ID,
  isDemoGuest: true,
  isDemoInteractive: true,
  notifyDemoBlocked: () => {},
  updateCompany: () => {},
  refreshTenant: async () => {},
};

export function TenantProvider({
  userId,
  isDemoGuest = false,
  children,
}: TenantProviderProps) {
  const { t } = useTranslation();
  const [tenant, setTenant] = useState<TenantContextValue | null>(
    () => (isDemoGuest ? demoTenant : null)
  );
  const [loadingCompany, setLoadingCompany] = useState<Pick<
    Company,
    'name' | 'slug' | 'logo_url' | 'is_demo'
  > | null>(null);
  const [error, setError] = useState<string | null>(null);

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
            .select('name, slug, logo_url, is_demo')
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
                    slug: refreshedCompany.slug,
                    is_demo: refreshedCompany.is_demo,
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

    const handleLoadError = (reason: unknown) => {
      if (active)
        setError(
          reason instanceof Error ? reason.message : 'تعذر الاتصال بالخادم.'
        );
    };

    if (isDemoGuest) {
      return () => {
        active = false;
      };
    }

    const loadMembership = async () => {
      setTenant(null);
      setLoadingCompany(null);
      setError(null);

      const { data: superAdminData, error: roleError } = await supabase
        .from('company_users')
        .select('user_id, company_id, role, full_name, email, is_active')
        .eq('user_id', userId)
        .eq('role', 'SUPER_ADMIN')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();

      if (!active) return;
      if (roleError) throw new Error(roleError.message);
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
        const selection = await companyQuery.maybeSingle();
        if (!active) return;
        if (selection.error) throw new Error(selection.error.message);
        let selectedCompany = selection.data;
        if (!selectedCompany) {
          const fallback = await supabase
            .from('companies')
            .select('id, name, slug, logo_url, is_active, is_demo, created_at')
            .eq('slug', 'al-aws')
            .maybeSingle();
          if (!active) return;
          if (fallback.error) throw new Error(fallback.error.message);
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
        if (company.logo_url) setLoadingCompany(company);
        if (superAdmin.company_id !== company.id) {
          const { error: switchError } = await supabase
            .from('company_users')
            .update({ company_id: company.id })
            .eq('user_id', userId)
            .eq('role', 'SUPER_ADMIN');
          if (!active) return;
          if (switchError) {
            setError(switchError.message);
            return;
          }
        }
        const { data: appSettings, error: appSettingsError } = await supabase
          .from('app_settings')
          .select('logo_url, currency_symbol, qr_code_data, qr_code_enabled')
          .eq('id', 1)
          .eq('company_id', company.id)
          .maybeSingle();
        if (!active) return;
        if (appSettingsError) throw new Error(appSettingsError.message);
        setLoadingCompany({
          ...company,
          logo_url: company.logo_url ?? appSettings?.logo_url ?? null,
        });
        const qrCache = readInvoiceQrSettings(company.id);
        const { data: invoiceSettings, error: invoiceSettingsError } =
          await supabase
            .from('invoice_settings')
            .select('address, phone')
            .eq('id', 1)
            .eq('company_id', company.id)
            .maybeSingle();
        if (!active) return;
        if (invoiceSettingsError) throw new Error(invoiceSettingsError.message);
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
          isDemoInteractive: false,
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
          '*, companies (id, name, slug, logo_url, is_active, is_demo, created_at)'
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
      if (joined.role === 'OPERATOR') {
        setTenant({
          membership: joined,
          company: joinedCompany,
          companyId: joinedCompanyId,
          isDemoGuest: false,
          isDemoInteractive: false,
          appSettings: {
            logo_url: null,
            currency_symbol: '',
            qr_code_data: null,
            qr_code_enabled: false,
          },
          invoiceSettings: { address: null, phone: null },
          notifyDemoBlocked: () => {},
          updateCompany: () => {},
          refreshTenant: async () => {},
        });
        return;
      }
      if (joinedCompany.logo_url) setLoadingCompany(joinedCompany);

      const { data: appSettings, error: appSettingsError } = await supabase
        .from('app_settings')
        .select('logo_url, currency_symbol, qr_code_data, qr_code_enabled')
        .eq('id', 1)
        .eq('company_id', joinedCompanyId)
        .maybeSingle();
      if (!active) return;
      if (appSettingsError) throw new Error(appSettingsError.message);
      const companyWithLogo = {
        ...joinedCompany,
        logo_url: joinedCompany.logo_url || appSettings?.logo_url || null,
      };
      setLoadingCompany(companyWithLogo);
      const { data: invoiceSettings, error: invoiceSettingsError } =
        await supabase
          .from('invoice_settings')
          .select('address, phone')
          .eq('id', 1)
          .eq('company_id', joinedCompanyId)
          .maybeSingle();
      if (!active) return;
      if (invoiceSettingsError) throw new Error(invoiceSettingsError.message);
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
        isDemoInteractive: false,
        notifyDemoBlocked: () =>
          window.dispatchEvent(new Event('demo-action-blocked')),
        updateCompany,
        refreshTenant: () => refreshTenantForCompany(joinedCompanyId),
      });
    };

    void loadMembership().catch(handleLoadError);
    return () => {
      active = false;
    };
  }, [userId, isDemoGuest, refreshTenantForCompany, updateCompany]);

  // Database checks take effect immediately. Refresh open operator tabs as well.
  const operator =
    tenant?.membership.role === 'OPERATOR' ? tenant.membership : null;
  useEffect(() => {
    if (!operator?.company_id || isDemoGuest) return;
    const companyId = operator.company_id;
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      const { data, error } = await supabase
        .from('company_users')
        .select('*')
        .eq('company_id', companyId)
        .eq('user_id', operator.user_id)
        .maybeSingle();
      pending = false;
      if (!active || error) return;
      if (!data?.is_active || data.role !== 'OPERATOR') {
        window.location.reload();
        return;
      }
      if (
        JSON.stringify(data.permissions) !==
        JSON.stringify(operator.permissions)
      ) {
        setTenant((current) =>
          current?.membership === operator
            ? {
                ...current,
                membership: { ...operator, permissions: data.permissions },
              }
            : current
        );
      }
    };
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [operator, isDemoGuest]);

  if (error) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert" className="max-w-lg text-red-700 dark:text-red-300">
          تعذر تحميل بيانات الشركة: {error}
        </p>
        <button
          type="button"
          className="ui-button ui-button-primary"
          onClick={() => window.location.reload()}
        >
          إعادة المحاولة
        </button>
      </main>
    );
  }

  if (!tenant)
    return <PageLoader company={loadingCompany} isDemo={isDemoGuest} />;

  return (
    <TenantContext.Provider
      value={
        isDemoGuest
          ? {
              ...tenant,
              membership: {
                ...tenant.membership,
                full_name: t('demo.visitor_name'),
              },
              company: tenant.company
                ? { ...tenant.company, name: t('demo.company_name') }
                : null,
              updateCompany,
              refreshTenant: async () => {},
            }
          : tenant
      }
    >
      {children}
    </TenantContext.Provider>
  );
}
