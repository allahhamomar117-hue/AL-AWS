import { useEffect, useState, type FormEvent } from 'react';
import { useTenant, type Company } from '../../shared/contexts/TenantContext';
import { supabase } from '../../utils/supabaseClient';

const CompaniesPage = () => {
  const { membership, companyId } = useTenant();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadCompanies = async () => {
    const { data, error: queryError } = await supabase
      .from('companies')
      .select('id, name, slug, logo_url, is_active, is_demo, created_at')
      .order('created_at', { ascending: false });
    if (queryError) setError(queryError.message);
    else setCompanies((data ?? []) as unknown as Company[]);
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
      const { data, error: insertError } = await supabase
        .from('companies')
        .insert({
          name: name.trim(),
          slug: slug.trim(),
          logo_url: finalLogoUrl,
        })
        .select('id')
        .single();
      if (insertError) throw new Error(insertError.message);

      const { error: appSettingsError } = await supabase
        .from('app_settings')
        .insert({ id: 1, company_id: data.id });
      if (appSettingsError) throw new Error(appSettingsError.message);

      const { error: invoiceSettingsError } = await supabase
        .from('invoice_settings')
        .insert({
          id: 1,
          company_id: data.id,
          title: 'فاتورة مبيعات',
          factory_name: name.trim(),
          address: '',
          phone: '',
          invoice_counter: 1,
          invoice_prefix: '',
        });
      if (invoiceSettingsError) throw new Error(invoiceSettingsError.message);

      setName('');
      setSlug('');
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
    const { error: updateError } = await supabase
      .from('companies')
      .update({ is_active: !company.is_active })
      .eq('id', company.id);
    if (updateError) setError(updateError.message);
    else await loadCompanies();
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
          إدارة الشركات والمعامل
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
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    <span
                      className={`rounded px-2 py-0.5 ${company.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
                    >
                      {company.is_active ? 'نشط' : 'موقوف'}
                    </span>
                    {company.is_demo && (
                      <span className="rounded bg-primary-50 px-2 py-0.5 text-primary-700">
                        تجريبي Demo
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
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
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700"
                >
                  {company.is_active ? 'إيقاف الاشتراك' : 'تفعيل الاشتراك'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
};

export default CompaniesPage;
