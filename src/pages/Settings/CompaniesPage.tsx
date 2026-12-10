import { useEffect, useState, type FormEvent } from 'react';
import {
  useTenant,
  type Company,
  type CompanyRole,
} from '../../shared/contexts/TenantContext';
import { supabase } from '../../utils/supabaseClient';

interface ManagedCompany extends Company {
  user_count: number;
}

interface ManagedUser {
  id: string;
  user_id: string;
  company_id: string | null;
  role: CompanyRole;
  full_name: string;
  email: string;
  is_active: boolean;
}

const CompaniesPage = () => {
  const { membership, companyId } = useTenant();
  const [companies, setCompanies] = useState<ManagedCompany[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [managerIdentifier, setManagerIdentifier] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState('');
  const [expandedCompanyId, setExpandedCompanyId] = useState<string | null>(
    null
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadCompanies = async () => {
    const [companyResult, userResult] = await Promise.all([
      supabase
        .from('companies')
        .select('id, name, slug, logo_url, is_active, is_demo, created_at')
        .order('created_at', { ascending: false }),
      supabase
        .from('company_users')
        .select('id, user_id, company_id, role, full_name, email, is_active')
        .order('created_at', { ascending: true }),
    ]);
    if (companyResult.error || userResult.error) {
      setError(
        companyResult.error?.message ??
          userResult.error?.message ??
          'تعذر تحميل بيانات المعامل.'
      );
      return;
    }
    const loadedUsers = (userResult.data ?? []) as unknown as ManagedUser[];
    setUsers(loadedUsers);
    setCompanies(
      ((companyResult.data ?? []) as unknown as Company[]).map((company) => ({
        ...company,
        user_count: loadedUsers.filter(
          (user) => user.company_id === company.id
        ).length,
      }))
    );
  };

  useEffect(() => {
    if (membership.role === 'SUPER_ADMIN') void loadCompanies();
  }, [membership.role]);

  const uploadLogo = async (file: File): Promise<string> => {
    const extension = file.name.split('.').pop() || 'png';
    const path = `companies/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from('app-assets')
      .upload(path, file, { upsert: true });
    if (uploadError) throw new Error(uploadError.message);
    return supabase.storage.from('app-assets').getPublicUrl(path).data
      .publicUrl;
  };

  const createCompany = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const finalLogoUrl = logoFile
        ? await uploadLogo(logoFile)
        : logoUrl.trim() || null;
      const { error: createError } = await supabase.rpc(
        'super_admin_create_company',
        {
          p_name: name.trim(),
          p_slug: slug.trim(),
          p_user_identifier: managerIdentifier.trim() || null,
          p_logo_url: finalLogoUrl,
        }
      );
      if (createError) throw new Error(createError.message);

      setName('');
      setSlug('');
      setManagerIdentifier('');
      setLogoFile(null);
      setLogoUrl('');
      await loadCompanies();
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'تعذر إنشاء الشركة.');
    } finally {
      setBusy(false);
    }
  };

  const toggleCompany = async (company: Company) => {
    if (company.slug === 'demo-factory') return;
    const action = company.is_active ? 'إيقاف' : 'تفعيل';
    if (!window.confirm(`هل تريد ${action} المعمل «${company.name}»؟`)) return;
    const { error: updateError } = await supabase
      .from('companies')
      .update({ is_active: !company.is_active })
      .eq('id', company.id);
    if (updateError) setError(updateError.message);
    else await loadCompanies();
  };

  const updateUser = async (
    user: ManagedUser,
    updates: { role?: 'ADMIN' | 'STAFF'; is_active?: boolean }
  ) => {
    if (user.role === 'SUPER_ADMIN') return;
    const { error: updateError } = await supabase
      .from('company_users')
      .update(updates)
      .eq('id', user.id);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setUsers((current) =>
      current.map((item) =>
        item.id === user.id ? { ...item, ...updates } : item
      )
    );
  };

  const switchCompany = async (id: string) => {
    const { error: switchError } = await supabase
      .from('company_users')
      .update({ company_id: id })
      .eq('user_id', membership.user_id)
      .eq('role', 'SUPER_ADMIN');
    if (switchError) {
      setError(switchError.message);
      return;
    }
    sessionStorage.setItem('super-admin-company', id);
    window.location.reload();
  };

  if (membership.role !== 'SUPER_ADMIN') {
    return (
      <p className="p-8 text-center text-rose-700">
        هذه الصفحة مخصصة للسوبر أدمن.
      </p>
    );
  }

  return (
    <main className="min-h-screen bg-background p-4 font-cairo sm:p-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="mb-6 text-2xl font-black text-primary-800">
          إدارة المعامل (Super Admin)
        </h1>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
          >
            {error}
          </p>
        )}

        <form
          onSubmit={createCompany}
          className="mb-8 grid gap-3 border-b border-slate-200 pb-6 sm:grid-cols-2"
        >
          <label className="text-sm font-bold text-slate-700">
            اسم الشركة
            <input
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="text-sm font-bold text-slate-700">
            المعرّف (slug)
            <input
              required
              pattern="[a-z0-9-]+"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              dir="ltr"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="text-sm font-bold text-slate-700">
            بريد المدير أو معرّف المستخدم (اختياري)
            <input
              value={managerIdentifier}
              onChange={(event) => setManagerIdentifier(event.target.value)}
              placeholder="admin@example.com أو UUID"
              dir="ltr"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="text-sm font-bold text-slate-700">
            رابط اللوغو
            <input
              type="url"
              value={logoUrl}
              onChange={(event) => setLogoUrl(event.target.value)}
              dir="ltr"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </label>
          <label className="text-sm font-bold text-slate-700">
            أو رفع اللوغو
            <input
              type="file"
              accept="image/*"
              onChange={(event) => setLogoFile(event.target.files?.[0] ?? null)}
              className="mt-1 block w-full text-sm"
            />
          </label>
          <button
            disabled={busy}
            className="rounded-lg bg-primary-600 px-4 py-2 font-bold text-white hover:bg-primary-700 disabled:opacity-50 sm:col-span-2"
          >
            {busy ? 'جارٍ الإنشاء...' : 'إضافة شركة/معمل'}
          </button>
        </form>

        <div className="divide-y divide-slate-200">
          {companies.map((company) => (
            <article
              key={company.id}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={company.logo_url || '/logo.png'}
                  onError={(event) => {
                    event.currentTarget.src = '/logo.png';
                  }}
                  alt=""
                  className="h-11 w-11 rounded-md border border-slate-200 object-contain"
                />
                <div className="min-w-0">
                  <h2 className="truncate font-bold text-slate-900">
                    {company.name}
                  </h2>
                  <p dir="ltr" className="text-start text-xs text-slate-500">
                    {company.slug}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    أُنشئ في{' '}
                    {new Intl.DateTimeFormat('ar', {
                      dateStyle: 'medium',
                    }).format(new Date(company.created_at))}
                    {' · '}
                    {company.user_count} مستخدم
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    <span
                      className={`rounded px-2 py-0.5 ${company.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
                    >
                      {!company.is_active
                        ? 'موقوف'
                        : company.is_demo
                          ? 'حساب تجريبي'
                          : 'نشط'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() =>
                    setExpandedCompanyId((current) =>
                      current === company.id ? null : company.id
                    )
                  }
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700"
                >
                  المستخدمون
                </button>
                <button
                  onClick={() => void switchCompany(company.id)}
                  className="rounded-md border border-primary-200 px-3 py-2 text-sm font-bold text-primary-700 hover:bg-primary-50"
                >
                  {company.id === companyId
                    ? 'الشركة الحالية'
                    : 'تبديل ومعاينة'}
                </button>
                <button
                  onClick={() => void toggleCompany(company)}
                  disabled={company.slug === 'demo-factory'}
                  title={
                    company.slug === 'demo-factory'
                      ? 'لا يمكن إيقاف حساب العرض التجريبي'
                      : undefined
                  }
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700"
                >
                  {company.slug === 'demo-factory'
                    ? 'حساب تجريبي محمي'
                    : company.is_active
                      ? 'إيقاف المعمل'
                      : 'تفعيل المعمل'}
                </button>
              </div>
              {expandedCompanyId === company.id && (
                <div className="w-full border-t border-slate-200 pt-3 sm:col-span-2">
                  {users
                    .filter((user) => user.company_id === company.id)
                    .map((user) => (
                      <div
                        key={user.id}
                        className="flex flex-col gap-2 border-b border-slate-100 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-bold text-slate-800">
                            {user.full_name}
                          </p>
                          <p dir="ltr" className="text-start text-xs text-slate-500">
                            {user.email}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {user.role === 'SUPER_ADMIN' ? (
                            <span className="text-sm font-bold text-primary-700">
                              SUPER_ADMIN
                            </span>
                          ) : (
                            <>
                              <select
                                aria-label={`صلاحية ${user.full_name}`}
                                value={user.role}
                                onChange={(event) =>
                                  void updateUser(user, {
                                    role: event.target.value as 'ADMIN' | 'STAFF',
                                  })
                                }
                                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
                              >
                                <option value="ADMIN">ADMIN</option>
                                <option value="STAFF">STAFF</option>
                              </select>
                              <button
                                onClick={() =>
                                  void updateUser(user, {
                                    is_active: !user.is_active,
                                  })
                                }
                                className="rounded-md border border-slate-300 px-3 py-1 text-sm font-bold"
                              >
                                {user.is_active ? 'إيقاف المستخدم' : 'تفعيل المستخدم'}
                              </button>
                            </>
                          )}
                          <span
                            className={`text-xs ${user.is_active ? 'text-emerald-700' : 'text-rose-700'}`}
                          >
                            {user.is_active ? 'نشط' : 'موقوف'}
                          </span>
                        </div>
                      </div>
                    ))}
                  {users.every((user) => user.company_id !== company.id) && (
                    <p className="py-3 text-sm text-slate-500">
                      لا يوجد مستخدمون مرتبطون بهذا المعمل.
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </main>
  );
};

export default CompaniesPage;
