import { useEffect, useState, type FormEvent } from 'react';
import { useTenant } from '../../shared/contexts/TenantContext';
import { supabase } from '../../utils/supabaseClient';

interface MemberRow {
  id: string;
  user_id: string;
  company_id: string;
  role: 'ADMIN' | 'STAFF';
  full_name: string;
  email: string;
  is_active: boolean;
}

const readStringList = (value: unknown, fallback: string[]): string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')
    ? value
    : fallback;

const CompanySettingsPage = () => {
  const { company, companyId, membership, isDemoGuest, updateCompany } =
    useTenant();
  const canManage =
    membership.role === 'ADMIN' || membership.role === 'SUPER_ADMIN';
  const [name, setName] = useState(company?.name ?? '');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('');
  const [invoiceCounter, setInvoiceCounter] = useState('1');
  const [currency, setCurrency] = useState('ل.س');
  const [expenseCategories, setExpenseCategories] = useState<string[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);
  const [newCategory, setNewCategory] = useState('');
  const [newMethod, setNewMethod] = useState('');
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!canManage || isDemoGuest) return;
    const loadSettings = async () => {
      const [appResult, invoiceResult, memberResult] = await Promise.all([
        supabase
          .from('app_settings')
          .select('*')
          .eq('id', 1)
          .eq('company_id', companyId)
          .maybeSingle(),
        supabase
          .from('invoice_settings')
          .select('*')
          .eq('id', 1)
          .eq('company_id', companyId)
          .maybeSingle(),
        supabase
          .from('company_users')
          .select('id, user_id, company_id, role, full_name, email, is_active')
          .eq('company_id', companyId)
          .neq('role', 'SUPER_ADMIN')
          .order('created_at'),
      ]);
      if (appResult.error || invoiceResult.error || memberResult.error) {
        setError(
          appResult.error?.message ??
            invoiceResult.error?.message ??
            memberResult.error?.message ??
            'تعذر تحميل الإعدادات.'
        );
        return;
      }
      const appData = appResult.data as Record<string, unknown> | null;
      const invoiceData = invoiceResult.data as Record<string, unknown> | null;
      setExpenseCategories(
        readStringList(appData?.expense_categories, [
          'كهرباء وصيانة',
          'رواتب وأجور',
          'مواد أولية',
          'نقل وشحن',
          'مصاريف عامة',
        ])
      );
      setPaymentMethods(
        readStringList(appData?.payment_methods, [
          'نقدي',
          'تحويل بنكي',
          'آجل / ذمم',
        ])
      );
      setCurrency(
        typeof appData?.currency_symbol === 'string'
          ? appData.currency_symbol
          : 'ل.س'
      );
      setAddress(
        typeof invoiceData?.address === 'string' ? invoiceData.address : ''
      );
      setPhone(typeof invoiceData?.phone === 'string' ? invoiceData.phone : '');
      setInvoicePrefix(
        typeof invoiceData?.invoice_prefix === 'string'
          ? invoiceData.invoice_prefix
          : ''
      );
      setInvoiceCounter(String(invoiceData?.invoice_counter ?? 1));
      setMembers((memberResult.data ?? []) as unknown as MemberRow[]);
    };
    void loadSettings();
  }, [canManage, companyId, isDemoGuest]);

  const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      let logoUrl = company?.logo_url ?? null;
      if (logoFile) {
        const extension = logoFile.name.split('.').pop() || 'png';
        const path = `companies/${companyId}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from('app-assets')
          .upload(path, logoFile, { upsert: true });
        if (uploadError) throw new Error(uploadError.message);
        logoUrl = supabase.storage.from('app-assets').getPublicUrl(path)
          .data.publicUrl;
      }

      const results = await Promise.all([
        supabase
          .from('companies')
          .update({ name: name.trim(), logo_url: logoUrl })
          .eq('id', companyId),
        supabase
          .from('app_settings')
          .update({
            logo_url: logoUrl,
            currency_symbol: currency.trim(),
            expense_categories: expenseCategories,
            payment_methods: paymentMethods,
          })
          .eq('id', 1)
          .eq('company_id', companyId),
        supabase
          .from('invoice_settings')
          .update({
            factory_name: name.trim(),
            address,
            phone,
            invoice_prefix: invoicePrefix,
            invoice_counter: Number(invoiceCounter),
          })
          .eq('id', 1)
          .eq('company_id', companyId),
      ]);
      const failed = results.find((result) => result.error);
      if (failed?.error) throw new Error(failed.error.message);
      updateCompany({ name: name.trim(), logo_url: logoUrl });
      setNotice('تم حفظ إعدادات الشركة بنجاح.');
      window.dispatchEvent(new Event('company-settings-updated'));
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : 'تعذر حفظ الإعدادات.'
      );
    } finally {
      setBusy(false);
    }
  };

  const updateMember = async (
    member: MemberRow,
    patch: { role?: 'ADMIN' | 'STAFF'; is_active?: boolean }
  ) => {
    if (membership.role !== 'ADMIN' && membership.role !== 'SUPER_ADMIN')
      return;
    const { error: updateError } = await supabase
      .from('company_users')
      .update(patch)
      .eq('id', member.id)
      .eq('company_id', companyId);
    if (updateError) setError(updateError.message);
    else
      setMembers((current) =>
        current.map((item) =>
          item.id === member.id ? { ...item, ...patch } : item
        )
      );
  };

  if (!canManage || isDemoGuest) {
    return (
      <p className="p-8 text-center text-rose-700">
        لا تملك صلاحية الوصول إلى إعدادات الشركة.
      </p>
    );
  }

  const appendEntry = (
    value: string,
    setValue: (next: string) => void,
    list: string[],
    setList: (next: string[]) => void
  ) => {
    const cleaned = value.trim();
    if (cleaned && !list.includes(cleaned)) setList([...list, cleaned]);
    setValue('');
  };

  return (
    <main className="min-h-screen bg-background p-4 font-cairo sm:p-8">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-6 text-2xl font-black text-primary-800">
          إعدادات الشركة والنظام
        </h1>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
          >
            {error}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
          >
            {notice}
          </p>
        )}

        <form onSubmit={saveSettings} className="space-y-7">
          <section className="grid gap-4 border-b border-slate-200 pb-7 sm:grid-cols-2">
            <h2 className="text-lg font-bold text-slate-800 sm:col-span-2">
              هوية الشركة والفواتير
            </h2>
            <label className="text-sm font-bold text-slate-700">
              اسم الشركة
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm font-bold text-slate-700">
              عنوان الفاتورة
              <input
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm font-bold text-slate-700">
              رقم الهاتف
              <input
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm font-bold text-slate-700">
              بادئة الفاتورة
              <input
                value={invoicePrefix}
                onChange={(event) => setInvoicePrefix(event.target.value)}
                dir="ltr"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm font-bold text-slate-700">
              رقم الفاتورة التالي
              <input
                type="number"
                min="1"
                value={invoiceCounter}
                onChange={(event) => setInvoiceCounter(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm font-bold text-slate-700">
              رمز العملة
              <input
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm font-bold text-slate-700 sm:col-span-2">
              رفع لوغو الشركة
              <input
                type="file"
                accept="image/*"
                onChange={(event) =>
                  setLogoFile(event.target.files?.[0] ?? null)
                }
                className="mt-1 block w-full text-sm"
              />
            </label>
          </section>

          <section className="grid gap-5 border-b border-slate-200 pb-7 sm:grid-cols-2">
            <h2 className="text-lg font-bold text-slate-800 sm:col-span-2">
              القوائم الثابتة
            </h2>
            <div>
              <h3 className="mb-2 font-bold text-slate-700">
                تصنيفات المصاريف
              </h3>
              <div className="mb-3 flex gap-2">
                <input
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() =>
                    appendEntry(
                      newCategory,
                      setNewCategory,
                      expenseCategories,
                      setExpenseCategories
                    )
                  }
                  className="rounded-lg bg-primary-600 px-3 font-bold text-white"
                >
                  إضافة
                </button>
              </div>
              <ul className="space-y-2">
                {expenseCategories.map((item) => (
                  <li
                    key={item}
                    className="flex items-center justify-between border-b border-slate-100 py-2 text-sm"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpenseCategories(
                          expenseCategories.filter((entry) => entry !== item)
                        )
                      }
                      className="text-rose-700"
                    >
                      حذف
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 font-bold text-slate-700">طرق الدفع</h3>
              <div className="mb-3 flex gap-2">
                <input
                  value={newMethod}
                  onChange={(event) => setNewMethod(event.target.value)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() =>
                    appendEntry(
                      newMethod,
                      setNewMethod,
                      paymentMethods,
                      setPaymentMethods
                    )
                  }
                  className="rounded-lg bg-primary-600 px-3 font-bold text-white"
                >
                  إضافة
                </button>
              </div>
              <ul className="space-y-2">
                {paymentMethods.map((item) => (
                  <li
                    key={item}
                    className="flex items-center justify-between border-b border-slate-100 py-2 text-sm"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentMethods(
                          paymentMethods.filter((entry) => entry !== item)
                        )
                      }
                      className="text-rose-700"
                    >
                      حذف
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="border-b border-slate-200 pb-7">
            <h2 className="mb-3 text-lg font-bold text-slate-800">
              موظفو الشركة
            </h2>
            <div className="divide-y divide-slate-100">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-bold text-slate-800">
                      {member.full_name}
                    </p>
                    <p dir="ltr" className="text-start text-xs text-slate-500">
                      {member.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <select
                      value={member.role}
                      onChange={(event) =>
                        void updateMember(member, {
                          role: event.target.value as 'ADMIN' | 'STAFF',
                        })
                      }
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="STAFF">STAFF</option>
                    </select>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={member.is_active}
                        onChange={(event) =>
                          void updateMember(member, {
                            is_active: event.target.checked,
                          })
                        }
                      />{' '}
                      نشط
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <button
            disabled={busy}
            className="rounded-lg bg-primary-600 px-5 py-3 font-bold text-white hover:bg-primary-700 disabled:opacity-50"
          >
            {busy ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
          </button>
        </form>
      </div>
    </main>
  );
};

export default CompanySettingsPage;
