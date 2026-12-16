import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FaSignOutAlt } from 'react-icons/fa';
import { LuLanguages, LuMoon, LuSun } from 'react-icons/lu';
import { useLang } from '../../shared/hooks/useLang';
import { useAuthUser } from '../../shared/hooks/useAuthUser';
import LogoutConfirmModal from '../../shared/components/LogoutConfirmModal';
import { useTenant } from '../../shared/contexts/TenantContext';
import { useDarkMode } from '../../shared/hooks/useDarkMode';
import { SkeletonShimmer } from '../../shared/components/PageSkeleton';
import { supabase } from '../../utils/supabaseClient';
import QRCode from 'qrcode';
import {
  readInvoiceQrSettings,
  writeInvoiceQrSettings,
} from '../../utils/invoiceQrSettings';

interface MemberRow {
  id: string;
  user_id: string;
  company_id: string;
  role: 'ADMIN' | 'STAFF';
  full_name: string;
  email: string;
  is_active: boolean;
}

interface MachineRow {
  id: string;
  company_id: string;
  name: string;
  tonnage: number;
  default_hourly_rate: number;
}

type SettingsTab = 'appearance' | 'machines' | 'categories' | 'account';

const readStringList = (value: unknown, fallback: string[]): string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')
    ? value
    : fallback;

const CompanySettingsPage = () => {
  const {
    company,
    appSettings,
    companyId,
    membership,
    isDemoGuest,
    updateCompany,
    refreshTenant,
  } = useTenant();
  const { t, isArabic, toggleLang } = useLang();
  const { email: userEmail, isLoading: isLoadingUser } = useAuthUser();
  const canManage =
    membership.role === 'ADMIN' || membership.role === 'SUPER_ADMIN';
  const [name, setName] = useState(company?.name ?? '');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [invoicePrefix, setInvoicePrefix] = useState('');
  const [invoiceCounter, setInvoiceCounter] = useState('1');
  const [currency, setCurrency] = useState('$');
  const [expenseCategories, setExpenseCategories] = useState<string[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);
  const [newCategory, setNewCategory] = useState('');
  const [newMethod, setNewMethod] = useState('');
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [machines, setMachines] = useState<MachineRow[]>([]);
  const [newMachineName, setNewMachineName] = useState('ماكينة');
  const [newMachineTonnage, setNewMachineTonnage] = useState('');
  const [newMachineHourlyRate, setNewMachineHourlyRate] = useState('');
  const [editingMachineId, setEditingMachineId] = useState<string | null>(null);
  const [editingMachine, setEditingMachine] = useState({
    name: '',
    tonnage: '',
    hourlyRate: '',
  });
  const [savingMachine, setSavingMachine] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);
  const [qrEnabled, setQrEnabled] = useState(true);
  const [qrText, setQrText] = useState('');
  const [qrBusy, setQrBusy] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [darkMode, toggleDarkMode] = useDarkMode();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);
  const logoSrc = company?.logo_url || appSettings.logo_url || '/logo1.png';

  useEffect(() => {
    if (!canManage || isDemoGuest) return;
    const loadSettings = async () => {
      const [appResult, invoiceResult, memberResult, machineResult] =
        await Promise.all([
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
            .select(
              'id, user_id, company_id, role, full_name, email, is_active'
            )
            .eq('company_id', companyId)
            .neq('role', 'SUPER_ADMIN')
            .order('created_at'),
          supabase
            .from('machines')
            .select('id, company_id, name, tonnage, default_hourly_rate')
            .eq('company_id', companyId)
            .order('tonnage'),
        ]);
      if (
        appResult.error ||
        invoiceResult.error ||
        memberResult.error ||
        machineResult.error
      ) {
        setError(
          appResult.error?.message ??
            invoiceResult.error?.message ??
            memberResult.error?.message ??
            machineResult.error?.message ??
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
          : '$'
      );
      const qrCache = readInvoiceQrSettings(companyId);
      const loadedQrData =
        typeof appData?.qr_code_data === 'string'
          ? appData.qr_code_data
          : qrCache.data;
      const loadedQrEnabled =
        typeof appData?.qr_code_enabled === 'boolean'
          ? appData.qr_code_enabled
          : qrCache.enabled;
      setQrCodeData(loadedQrData);
      setQrEnabled(loadedQrEnabled);
      writeInvoiceQrSettings(companyId, {
        data: loadedQrData,
        enabled: loadedQrEnabled,
      });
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
      setMachines((machineResult.data ?? []) as unknown as MachineRow[]);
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
      const logoUrl = company?.logo_url || appSettings.logo_url || null;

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
            qr_code_data: qrCodeData,
            qr_code_enabled: qrEnabled,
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
      await refreshTenant();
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

  const saveQrSettings = async (
    data: string | null,
    enabled: boolean
  ): Promise<void> => {
    setQrCodeData(data);
    setQrEnabled(enabled);
    writeInvoiceQrSettings(companyId, { data, enabled });
    const { error: saveError } = await supabase
      .from('app_settings')
      .update({ qr_code_data: data, qr_code_enabled: enabled })
      .eq('id', 1)
      .eq('company_id', companyId);
    if (saveError) {
      throw new Error(
        `تعذر حفظ الإعداد في قاعدة البيانات: ${saveError.message}`
      );
    }
    await refreshTenant();
  };

  const generateQrCode = async () => {
    const value = qrText.trim();
    if (!value) {
      setError('أدخل رابطاً أو نصاً لإنشاء رمز QR.');
      return;
    }
    setQrBusy(true);
    setError('');
    try {
      const data = await QRCode.toDataURL(value, {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 256,
      });
      await saveQrSettings(data, qrEnabled);
      setNotice('تم إنشاء رمز QR وحفظه.');
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'تعذر إنشاء رمز QR.');
    } finally {
      setQrBusy(false);
    }
  };

  const uploadQrImage = async (file: File) => {
    const supportedTypes = [
      'image/png',
      'image/jpeg',
      'image/svg+xml',
      'image/webp',
    ];
    if (!supportedTypes.includes(file.type)) {
      setError('اختر صورة بصيغة PNG أو JPG أو SVG أو WebP.');
      return;
    }
    if (file.size > 1024 * 1024) {
      setError('يجب ألا يتجاوز حجم صورة QR ميغابايت واحداً.');
      return;
    }
    setQrBusy(true);
    setError('');
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('تعذرت قراءة الصورة.'));
        };
        reader.onerror = () => reject(new Error('تعذرت قراءة الصورة.'));
        reader.readAsDataURL(file);
      });
      await saveQrSettings(data, qrEnabled);
      setNotice('تم حفظ صورة رمز QR.');
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'تعذر حفظ صورة QR.');
    } finally {
      setQrBusy(false);
    }
  };

  const uploadLogo = async (file: File) => {
    if (isDemoGuest) return;
    if (!company) {
      setError('تعذر تحديد الشركة الحالية.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setError('يرجى اختيار ملف صورة صالح.');
      return;
    }

    setLogoBusy(true);
    setError('');
    setNotice('');
    try {
      const extension =
        file.name
          .split('.')
          .pop()
          ?.toLowerCase()
          .replace(/[^a-z0-9]/g, '') || 'png';
      const path = `companies/${companyId}/${crypto.randomUUID()}.${extension}`;
      const buckets = ['app-assets', 'product-images'] as const;
      let uploadedBucket: (typeof buckets)[number] | null = null;
      const uploadErrors: string[] = [];

      for (const bucket of buckets) {
        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(path, file, { upsert: true });
        if (!uploadError) {
          uploadedBucket = bucket;
          break;
        }
        uploadErrors.push(`${bucket}: ${uploadError.message}`);
      }

      if (!uploadedBucket) {
        throw new Error(`تعذر رفع الشعار. ${uploadErrors.join(' | ')}`);
      }

      const publicUrl = supabase.storage.from(uploadedBucket).getPublicUrl(path)
        .data.publicUrl;
      const freshUrl = `${publicUrl}?t=${Date.now()}`;
      const { error: companyUpdateError } = await supabase
        .from('companies')
        .update({ logo_url: freshUrl })
        .eq('id', company.id);
      if (companyUpdateError) {
        throw new Error(`تعذر حفظ شعار الشركة: ${companyUpdateError.message}`);
      }

      const { error: settingsUpsertError } = await supabase
        .from('app_settings')
        .upsert({ id: 1, company_id: company.id, logo_url: freshUrl });
      if (settingsUpsertError) {
        throw new Error(
          `تعذر حفظ إعداد الشعار: ${settingsUpsertError.message}`
        );
      }

      updateCompany({ logo_url: freshUrl });
      await refreshTenant();
      setNotice('تم تحديث شعار الشركة بنجاح.');
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : 'تعذر تحديث شعار الشركة.'
      );
    } finally {
      setLogoBusy(false);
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

  const addMachine = async () => {
    if (!canManage || isDemoGuest) return;
    const tonnage = Number(newMachineTonnage);
    const hourlyRate = Number(newMachineHourlyRate || 0);
    if (
      !newMachineName.trim() ||
      !Number.isFinite(tonnage) ||
      tonnage <= 0 ||
      !Number.isFinite(hourlyRate) ||
      hourlyRate < 0
    ) {
      setError('أدخل اسم الماكينة وحمولة صحيحة وأجرة ساعة غير سالبة.');
      return;
    }

    setSavingMachine(true);
    setError('');
    setNotice('');
    const { data, error: insertError } = await supabase
      .from('machines')
      .insert({
        company_id: companyId,
        name: newMachineName.trim(),
        tonnage,
        default_hourly_rate: hourlyRate,
      })
      .select('id, company_id, name, tonnage, default_hourly_rate')
      .single();
    if (insertError) {
      setError(insertError.message);
    } else if (data) {
      setMachines((current) =>
        [...current, data as unknown as MachineRow].sort(
          (left, right) => left.tonnage - right.tonnage
        )
      );
      setNewMachineTonnage('');
      setNewMachineHourlyRate('');
      setNotice('تمت إضافة الماكينة.');
    }
    setSavingMachine(false);
  };

  const deleteMachine = async (machine: MachineRow) => {
    if (
      !canManage ||
      isDemoGuest ||
      !window.confirm(`هل تريد حذف «${machine.name} ${machine.tonnage} طن»؟`)
    )
      return;
    const { error: deleteError } = await supabase
      .from('machines')
      .delete()
      .eq('id', machine.id)
      .eq('company_id', companyId);
    if (deleteError) setError(deleteError.message);
    else {
      setMachines((current) =>
        current.filter((item) => item.id !== machine.id)
      );
      setNotice('تم حذف الماكينة.');
    }
  };

  const saveMachineEdit = async (machine: MachineRow) => {
    if (!canManage || isDemoGuest) return;
    const tonnage = Number(editingMachine.tonnage);
    const hourlyRate = Number(editingMachine.hourlyRate);
    if (
      !editingMachine.name.trim() ||
      !Number.isFinite(tonnage) ||
      tonnage <= 0 ||
      !Number.isFinite(hourlyRate) ||
      hourlyRate < 0
    ) {
      setError('أدخل اسم الماكينة وحمولة صحيحة وأجرة ساعة غير سالبة.');
      return;
    }
    setSavingMachine(true);
    setError('');
    const { data, error: updateError } = await supabase
      .from('machines')
      .update({
        name: editingMachine.name.trim(),
        tonnage,
        default_hourly_rate: hourlyRate,
      })
      .eq('id', machine.id)
      .eq('company_id', companyId)
      .select('id, company_id, name, tonnage, default_hourly_rate')
      .single();
    if (updateError) {
      setError(updateError.message);
    } else if (data) {
      setMachines((current) =>
        current
          .map((item) => (item.id === machine.id ? (data as MachineRow) : item))
          .sort((left, right) => left.tonnage - right.tonnage)
      );
      setEditingMachineId(null);
      setNotice('تم تحديث بيانات الماكينة.');
    }
    setSavingMachine(false);
  };

  return (
    <main className="min-h-screen bg-transparent p-4 font-cairo sm:p-5">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6 hidden md:block">
          <h1 className="text-2xl font-black text-primary-800">
            {t('settings.page_title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t('settings.page_subtitle')}
          </p>
        </header>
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

        <nav
          aria-label="أقسام الإعدادات"
          className="sticky top-16 z-30 mb-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:grid-cols-4 lg:top-0"
        >
          {(
            [
              ['appearance', 'المظهر وهوية الشركة'],
              ['machines', 'ماكينات المعمل'],
              ['categories', 'التصنيفات وطرق الدفع'],
              ['account', 'الحساب والصلاحيات'],
            ] as const
          ).map(([tab, label]) => {
            const disabled =
              (!canManage || isDemoGuest) &&
              (tab === 'machines' || tab === 'categories');
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                disabled={disabled}
                onClick={() => setActiveTab(tab)}
                className={`min-h-11 rounded-lg px-2 py-2 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${activeTab === tab ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <div className="grid gap-4">
          {activeTab === 'appearance' && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
              <h2 className="mb-3 text-lg font-bold text-slate-800">
                {t('settings.preferences_title')}
              </h2>
              <div className="divide-y divide-slate-100">
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-3 text-start hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  <span className="flex items-center gap-3 text-sm font-bold text-slate-800">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700 dark:bg-slate-700 dark:text-slate-100">
                      {darkMode ? <LuSun size={16} /> : <LuMoon size={16} />}
                    </span>
                    {t('settings.dark_mode')}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {darkMode ? t('settings.on') : t('settings.off')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleLang}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-3 text-start hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  <span className="flex items-center gap-3 text-sm font-bold text-slate-800">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700 dark:bg-slate-700 dark:text-slate-100">
                      <LuLanguages size={16} />
                    </span>
                    {t('settings.language')}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {isArabic ? 'العربية' : 'English'}
                  </span>
                </button>
              </div>
            </section>
          )}

          {canManage && !isDemoGuest && (
            <form onSubmit={saveSettings} className="grid gap-4">
              {activeTab === 'appearance' && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                  <h2 className="mb-5 text-lg font-bold text-slate-800">
                    هوية الشركة والفواتير
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-bold text-slate-700">
                      اسم الشركة
                      <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm font-bold text-slate-700">
                      عنوان الفاتورة
                      <input
                        value={address}
                        onChange={(event) => setAddress(event.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm font-bold text-slate-700">
                      رقم الهاتف
                      <input
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        dir="ltr"
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm font-bold text-slate-700">
                      بادئة الفاتورة
                      <input
                        value={invoicePrefix}
                        onChange={(event) =>
                          setInvoicePrefix(event.target.value)
                        }
                        dir="ltr"
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm font-bold text-slate-700">
                      رقم الفاتورة التالي
                      <input
                        type="number"
                        min="1"
                        value={invoiceCounter}
                        onChange={(event) =>
                          setInvoiceCounter(event.target.value)
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm font-bold text-slate-700">
                      رمز العملة
                      <input
                        value={currency}
                        onChange={(event) => setCurrency(event.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <div className="sm:col-span-2">
                      <p className="mb-2 text-sm font-bold text-slate-700">
                        شعار الشركة
                      </p>
                      <div className="flex flex-wrap items-center gap-4">
                        <img
                          src={logoSrc}
                          onError={(event) => {
                            event.currentTarget.src = '/logo1.png';
                          }}
                          alt={name || 'شعار الشركة'}
                          className="h-20 w-36 rounded-xl border border-slate-200 bg-white object-contain p-2 dark:border-slate-700"
                        />
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void uploadLogo(file);
                            event.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          disabled={logoBusy}
                          onClick={() => logoInputRef.current?.click()}
                          className="h-10 rounded-xl border border-primary-200 bg-primary-50 px-4 text-sm font-bold text-primary-700 hover:bg-primary-100 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
                        >
                          {logoBusy ? 'جارٍ رفع الشعار...' : 'تغيير اللوغو'}
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="mt-6 flex justify-end">
                    <button
                      type="submit"
                      disabled={busy}
                      className="h-10 rounded-xl bg-primary-600 px-5 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
                    >
                      {busy ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
                    </button>
                  </div>
                </section>
              )}

              {activeTab === 'appearance' && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                  <h2 className="mb-4 text-lg font-bold text-slate-800">
                    رمز الاستجابة السريعة (QR Code) للفواتير
                  </h2>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-24 w-24 items-center justify-center border border-dashed border-slate-300 bg-white p-2">
                      {qrCodeData ? (
                        <img
                          src={qrCodeData}
                          alt="معاينة رمز QR"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-xs text-slate-400">QR Code</span>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-3">
                      <label className="flex items-center gap-3 text-sm font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={qrEnabled}
                          onChange={(event) => {
                            const enabled = event.target.checked;
                            void saveQrSettings(qrCodeData, enabled).catch(
                              (caught: unknown) =>
                                setError(
                                  caught instanceof Error
                                    ? caught.message
                                    : 'تعذر حفظ حالة رمز QR.'
                                )
                            );
                          }}
                          className="h-4 w-4 accent-[#0044AA]"
                        />
                        إظهار مكان QR في الفواتير
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={qrInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/svg+xml,image/webp"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void uploadQrImage(file);
                            event.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          disabled={qrBusy}
                          onClick={() => qrInputRef.current?.click()}
                          className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-bold text-slate-700 disabled:opacity-50"
                        >
                          رفع صورة / استبدال
                        </button>
                        {qrCodeData && (
                          <button
                            type="button"
                            disabled={qrBusy}
                            onClick={() => {
                              void saveQrSettings(null, qrEnabled)
                                .then(() => setNotice('تم حذف رمز QR.'))
                                .catch((caught: unknown) =>
                                  setError(
                                    caught instanceof Error
                                      ? caught.message
                                      : 'تعذر حذف رمز QR.'
                                  )
                                );
                            }}
                            className="h-10 rounded-lg border border-rose-200 px-3 text-sm font-bold text-rose-700 disabled:opacity-50"
                          >
                            حذف
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={qrText}
                      onChange={(event) => setQrText(event.target.value)}
                      placeholder="أدخل رابطاً أو نصاً لإنشاء QR"
                      dir="auto"
                      className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={qrBusy}
                      onClick={() => void generateQrCode()}
                      className="h-10 rounded-lg bg-brand px-4 text-sm font-bold text-white disabled:opacity-50"
                    >
                      {qrBusy ? 'جارٍ الحفظ...' : 'إنشاء رمز QR'}
                    </button>
                  </div>
                </section>
              )}

              {activeTab === 'categories' && (
                <div className="grid gap-4 md:grid-cols-2">
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <h2 className="mb-4 text-lg font-bold text-slate-800">
                      تصنيفات المصاريف
                    </h2>
                    <div className="flex items-center gap-3">
                      <input
                        value={newCategory}
                        onChange={(event) => setNewCategory(event.target.value)}
                        aria-label="تصنيف مصروف جديد"
                        className="h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                        className="h-10 shrink-0 rounded-xl bg-primary-600 px-4 text-sm font-medium text-white hover:bg-primary-700"
                      >
                        إضافة
                      </button>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {expenseCategories.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1.5 pe-2 ps-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {item}
                          <button
                            type="button"
                            aria-label={`حذف ${item}`}
                            onClick={() =>
                              setExpenseCategories(
                                expenseCategories.filter(
                                  (entry) => entry !== item
                                )
                              )
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-full text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="mt-6 flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="h-10 rounded-xl bg-primary-600 px-5 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
                      >
                        {busy ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
                      </button>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                    <h2 className="mb-4 text-lg font-bold text-slate-800">
                      طرق الدفع
                    </h2>
                    <div className="flex items-center gap-3">
                      <input
                        value={newMethod}
                        onChange={(event) => setNewMethod(event.target.value)}
                        aria-label="طريقة دفع جديدة"
                        className="h-10 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                        className="h-10 shrink-0 rounded-xl bg-primary-600 px-4 text-sm font-medium text-white hover:bg-primary-700"
                      >
                        إضافة
                      </button>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {paymentMethods.map((item) => (
                        <span
                          key={item}
                          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1.5 pe-2 ps-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {item}
                          <button
                            type="button"
                            aria-label={`حذف ${item}`}
                            onClick={() =>
                              setPaymentMethods(
                                paymentMethods.filter((entry) => entry !== item)
                              )
                            }
                            className="flex h-6 w-6 items-center justify-center rounded-full text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="mt-6 flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="h-10 rounded-xl bg-primary-600 px-5 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
                      >
                        {busy ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}
                      </button>
                    </div>
                  </section>
                </div>
              )}

              {activeTab === 'machines' && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                  <div className="mb-4">
                    <h2 className="text-lg font-bold text-slate-800">
                      ماكينات المعمل
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      سجّل الحمولة وأجرة الساعة الافتراضية لاستخدامها في عروض
                      الأسعار وتجارب القوالب.
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-4">
                    <label className="text-xs font-bold text-slate-600">
                      اسم الماكينة
                      <input
                        required
                        value={newMachineName}
                        onChange={(event) =>
                          setNewMachineName(event.target.value)
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600">
                      الحمولة (طن)
                      <input
                        required
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={newMachineTonnage}
                        onChange={(event) =>
                          setNewMachineTonnage(event.target.value)
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600">
                      أجرة الساعة الافتراضية
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={newMachineHourlyRate}
                        onChange={(event) =>
                          setNewMachineHourlyRate(event.target.value)
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void addMachine()}
                      disabled={savingMachine}
                      className="mt-auto h-10 rounded-lg bg-primary-600 px-4 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
                    >
                      {savingMachine ? 'جارٍ الإضافة...' : 'إضافة ماكينة'}
                    </button>
                  </div>
                  {machines.length === 0 ? (
                    <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                      لا توجد ماكينات مسجلة حتى الآن.
                    </p>
                  ) : (
                    <ul className="mt-4 divide-y divide-slate-100">
                      {machines.map((machine) => (
                        <li key={machine.id} className="py-2">
                          {editingMachineId === machine.id ? (
                            <div className="grid gap-2 sm:grid-cols-[1fr_130px_150px_auto_auto]">
                              <input
                                aria-label="اسم الماكينة"
                                value={editingMachine.name}
                                onChange={(event) =>
                                  setEditingMachine((current) => ({
                                    ...current,
                                    name: event.target.value,
                                  }))
                                }
                                className="h-9 rounded-lg border border-slate-300 px-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                              />
                              <input
                                aria-label="الحمولة بالطن"
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={editingMachine.tonnage}
                                onChange={(event) =>
                                  setEditingMachine((current) => ({
                                    ...current,
                                    tonnage: event.target.value,
                                  }))
                                }
                                className="h-9 rounded-lg border border-slate-300 px-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                              />
                              <input
                                aria-label={`أجرة الساعة ${currency}`}
                                type="number"
                                min="0"
                                step="0.01"
                                value={editingMachine.hourlyRate}
                                onChange={(event) =>
                                  setEditingMachine((current) => ({
                                    ...current,
                                    hourlyRate: event.target.value,
                                  }))
                                }
                                className="h-9 rounded-lg border border-slate-300 px-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                disabled={savingMachine}
                                onClick={() => void saveMachineEdit(machine)}
                                className="h-9 rounded-lg bg-primary-600 px-3 text-xs font-bold text-white disabled:opacity-50"
                              >
                                حفظ
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMachineId(null)}
                                className="h-9 rounded-lg px-3 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="text-sm">
                                <span className="font-bold text-slate-800">
                                  {machine.name} · {machine.tonnage} طن
                                </span>
                                <span className="ms-2 text-xs text-slate-500">
                                  أجرة الساعة: {machine.default_hourly_rate}{' '}
                                  {currency}
                                </span>
                              </div>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingMachineId(machine.id);
                                    setEditingMachine({
                                      name: machine.name,
                                      tonnage: String(machine.tonnage),
                                      hourlyRate: String(
                                        machine.default_hourly_rate
                                      ),
                                    });
                                  }}
                                  className="h-8 rounded-lg px-3 text-xs font-bold text-primary-700 hover:bg-primary-50"
                                >
                                  تعديل
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteMachine(machine)}
                                  aria-label={`حذف ${machine.name} ${machine.tonnage} طن`}
                                  className="h-8 rounded-lg px-3 text-xs font-bold text-rose-700 hover:bg-rose-50"
                                >
                                  حذف
                                </button>
                              </div>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {activeTab === 'account' && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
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
                          <p
                            dir="ltr"
                            className="text-start text-xs text-slate-500"
                          >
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
                            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                            />
                            نشط
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </form>
          )}
        </div>
        {activeTab === 'account' && (
          <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  الحساب والجلسة
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {t('settings.signed_in_as')}
                </p>
                <p
                  dir="ltr"
                  className={`mt-1 text-sm font-bold text-slate-800 ${
                    isArabic ? 'text-right' : 'text-left'
                  }`}
                >
                  {isLoadingUser ? (
                    <span
                      role="status"
                      aria-label={t('common.loading')}
                      className="inline-flex align-middle"
                    >
                      <SkeletonShimmer className="h-4 w-40" />
                    </span>
                  ) : (
                    userEmail || t('settings.no_email')
                  )}
                </p>
              </div>
            </div>
          </section>
        )}
      </div>
      {!isDemoGuest && (
        <div className="mx-auto mt-8 flex max-w-5xl justify-end border-t border-slate-200 pt-5">
          <button
            type="button"
            onClick={() => setIsLogoutModalOpen(true)}
            className="flex h-10 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700"
          >
            <FaSignOutAlt aria-hidden="true" />
            تسجيل الخروج
          </button>
        </div>
      )}
      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
      />
    </main>
  );
};

export default CompanySettingsPage;
