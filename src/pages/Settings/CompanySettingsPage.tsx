import { normalizeEnglishNumerals } from '../../utils/format';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { FaSignOutAlt } from 'react-icons/fa';
import MemberPermissions from './MemberPermissions';
import CreateCompanyUser, { type MemberRow } from './CreateCompanyUser';
import { LuLanguages, LuMoon, LuSun } from 'react-icons/lu';
import { useLang } from '../../shared/hooks/useLang';
import { useAuthUser } from '../../shared/hooks/useAuthUser';
import LogoutConfirmModal from '../../shared/components/LogoutConfirmModal';
import { BrandImage } from '../../shared/CompanyBrand';
import {
  accountLabel,
  getBrand,
  useTenant,
} from '../../shared/contexts/tenantState';
import { useDarkMode } from '../../shared/hooks/useDarkMode';
import { SkeletonShimmer } from '../../shared/components/PageSkeleton';
import { supabase } from '../../utils/supabaseClient';
import QRCode from 'qrcode';
import {
  readInvoiceQrSettings,
  writeInvoiceQrSettings,
} from '../../utils/invoiceQrSettings';

interface MachineRow {
  id: string;
  company_id: string;
  name: string;
  default_hourly_rate: number;
}

type SettingsTab = 'appearance' | 'machines' | 'account';

const CompanySettingsPage = () => {
  const {
    company,
    appSettings,
    companyId,
    membership,
    isDemoGuest,
    isDemoInteractive,
    updateCompany,
    refreshTenant,
  } = useTenant();
  const { t, isArabic, toggleLang, tr } = useLang();
  const { email: userEmail, isLoading: isLoadingUser } = useAuthUser();
  const canManage =
    membership.role === 'ADMIN' || membership.role === 'SUPER_ADMIN';
  const brand = getBrand(
    company,
    appSettings.logo_url,
    isDemoGuest,
    t('demo.company_name')
  );
  const [name, setName] = useState(company?.name ?? '');
  const [settingsReady, setSettingsReady] = useState(false);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [machines, setMachines] = useState<MachineRow[]>([]);
  const [newMachineName, setNewMachineName] = useState('');
  const [newMachineHourlyRate, setNewMachineHourlyRate] = useState('');
  const [editingMachineId, setEditingMachineId] = useState<string | null>(null);
  const [editingMachine, setEditingMachine] = useState({
    name: '',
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
  const currency = appSettings.currency_symbol || '$';

  useEffect(() => {
    if (!canManage || (isDemoGuest && !isDemoInteractive)) return;
    let active = true;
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
            .select('*')
            .eq('company_id', companyId)
            .neq('role', 'SUPER_ADMIN')
            .order('created_at'),
          supabase
            .from('machines')
            .select('id, company_id, name, default_hourly_rate')
            .eq('company_id', companyId)
            .order('name'),
        ]);
      if (!active) return;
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
            isArabic ? 'تعذر تحميل الإعدادات.' : 'Unable to load settings.'
        );
        return;
      }
      const appData = appResult.data as Record<string, unknown> | null;
      const invoiceData = invoiceResult.data as Record<string, unknown> | null;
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
      setMembers((memberResult.data ?? []) as unknown as MemberRow[]);
      setSettingsReady(true);
      setMachines((machineResult.data ?? []) as unknown as MachineRow[]);
    };
    void loadSettings().catch(() => {
      if (active)
        setError(isArabic ? 'تعذر تحميل الإعدادات.' : 'Unable to load settings.');
    });
    return () => {
      active = false;
    };
  }, [canManage, companyId, isDemoGuest, isDemoInteractive, isArabic]);

  const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest && !isDemoInteractive) return;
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
          })
          .eq('id', 1)
          .eq('company_id', companyId),
      ]);
      const failed = results.find((result) => result.error);
      if (failed?.error) throw new Error(failed.error.message);
      updateCompany({ name: name.trim(), logo_url: logoUrl });
      await refreshTenant();
      setNotice(tr('تم حفظ إعدادات الشركة بنجاح.', 'Company settings saved.'));
      window.dispatchEvent(new Event('company-settings-updated'));
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر حفظ الإعدادات.', 'Unable to save settings.')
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
      setError(tr('أدخل رابطاً أو نصاً لإنشاء رمز QR.', 'Enter a URL or text to create a QR code.'));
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
      setNotice(tr('تم إنشاء رمز QR وحفظه.', 'QR code created and saved.'));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : tr('تعذر إنشاء رمز QR.', 'Unable to create QR code.'));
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
      setError(tr('اختر صورة بصيغة PNG أو JPG أو SVG أو WebP.', 'Choose a PNG, JPG, SVG, or WebP image.'));
      return;
    }
    if (file.size > 1024 * 1024) {
      setError(tr('يجب ألا يتجاوز حجم صورة QR ميغابايت واحداً.', 'QR image size must not exceed 1 MB.'));
      return;
    }
    setQrBusy(true);
    setError('');
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error(tr('تعذرت قراءة الصورة.', 'Unable to read the image.')));
        };
        reader.onerror = () => reject(new Error(tr('تعذرت قراءة الصورة.', 'Unable to read the image.')));
        reader.readAsDataURL(file);
      });
      await saveQrSettings(data, qrEnabled);
      setNotice(tr('تم حفظ صورة رمز QR.', 'QR code image saved.'));
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : tr('تعذر حفظ صورة QR.', 'Unable to save QR image.'));
    } finally {
      setQrBusy(false);
    }
  };

  const uploadLogo = async (file: File) => {
    if (isDemoGuest && !isDemoInteractive) return;
    if (!company) {
      setError(tr('تعذر تحديد الشركة الحالية.', 'Unable to identify the current company.'));
      return;
    }
    if (!file.type.startsWith('image/')) {
      setError(tr('يرجى اختيار ملف صورة صالح.', 'Choose a valid image file.'));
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
        throw new Error(`${tr('تعذر حفظ شعار الشركة:', 'Unable to save company logo:')} ${companyUpdateError.message}`);
      }

      const { error: settingsUpsertError } = await supabase
        .from('app_settings')
        .upsert({ id: 1, company_id: company.id, logo_url: freshUrl });
      if (settingsUpsertError) {
        throw new Error(
          `${tr('تعذر حفظ إعداد الشعار:', 'Unable to save logo settings:')} ${settingsUpsertError.message}`
        );
      }

      updateCompany({ logo_url: freshUrl });
      await refreshTenant();
      setNotice(tr('تم تحديث شعار الشركة بنجاح.', 'Company logo updated.'));
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر تحديث شعار الشركة.', 'Unable to update company logo.')
      );
    } finally {
      setLogoBusy(false);
    }
  };

  const updateMember = async (
    member: MemberRow,
    patch: Partial<Pick<MemberRow, 'role' | 'is_active' | 'permissions'>>
  ) => {
    if (!canManage || (brand.demo && patch.permissions)) return false;
    setNotice('');
    setError('');
    const query = supabase
      .from('company_users')
      .update(patch)
      .eq('id', member.id)
      .eq('company_id', companyId);
    if (patch.permissions) query.eq('role', 'OPERATOR');
    const { data, error: updateError } = await query.select('*').single();
    if (updateError) {
      setError(updateError.message);
      return false;
    }
    setMembers((current) =>
      current.map((item) => item.id === member.id ? (data as MemberRow) : item)
    );
    if (patch.permissions) setNotice(tr('تم حفظ صلاحيات العامل.', 'Operator permissions saved.'));
    return true;
  };

  const addMachine = async () => {
    if (!canManage || (isDemoGuest && !isDemoInteractive)) return;
    const hourlyRate = Number(newMachineHourlyRate || 0);
    if (
      !newMachineName.trim() ||
      !Number.isFinite(hourlyRate) ||
      hourlyRate < 0
    ) {
      setError(tr('أدخل اسم الماكينة وأجرة ساعة غير سالبة.', 'Enter a machine name and a non-negative hourly rate.'));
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
        default_hourly_rate: hourlyRate,
      })
      .select('id, company_id, name, default_hourly_rate')
      .single();
    if (insertError) {
      setError(insertError.message);
    } else if (data) {
      setMachines((current) =>
        [...current, data as unknown as MachineRow].sort(
          (left, right) => left.name.localeCompare(right.name, 'ar')
        )
      );
      setNewMachineName('');
      setNewMachineHourlyRate('');
      setNotice(tr('تمت إضافة الماكينة.', 'Machine added.'));
    }
    setSavingMachine(false);
  };

  const deleteMachine = async (machine: MachineRow) => {
    if (
      !canManage ||
      (isDemoGuest && !isDemoInteractive) ||
      !window.confirm(tr(`هل تريد حذف «${machine.name}»؟`, `Delete "${machine.name}"?`))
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
      setNotice(tr('تم حذف الماكينة.', 'Machine deleted.'));
    }
  };

  const saveMachineEdit = async (machine: MachineRow) => {
    if (!canManage || (isDemoGuest && !isDemoInteractive)) return;
    const hourlyRate = Number(editingMachine.hourlyRate);
    if (
      !editingMachine.name.trim() ||
      !Number.isFinite(hourlyRate) ||
      hourlyRate < 0
    ) {
      setError(tr('أدخل اسم الماكينة وأجرة ساعة غير سالبة.', 'Enter a machine name and a non-negative hourly rate.'));
      return;
    }
    setSavingMachine(true);
    setError('');
    const { data, error: updateError } = await supabase
      .from('machines')
      .update({
        name: editingMachine.name.trim(),
        default_hourly_rate: hourlyRate,
      })
      .eq('id', machine.id)
      .eq('company_id', companyId)
      .select('id, company_id, name, default_hourly_rate')
      .single();
    if (updateError) {
      setError(updateError.message);
    } else if (data) {
      setMachines((current) =>
        current
          .map((item) => (item.id === machine.id ? (data as MachineRow) : item))
          .sort((left, right) => left.name.localeCompare(right.name, 'ar'))
      );
      setEditingMachineId(null);
      setNotice(tr('تم تحديث بيانات الماكينة.', 'Machine details updated.'));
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
          role="tablist"
          aria-label={tr('أقسام الإعدادات', 'Settings sections')}
          className="mb-4 grid min-w-0 grid-cols-3 gap-1.5 sm:gap-3"
        >
          {(
            [
              [
                'appearance',
                isArabic ? 'المظهر وهوية الشركة' : 'Appearance and company identity',
              ],
              ['machines', isArabic ? 'ماكينات المعمل' : 'Factory machines'],
              ['account', isArabic ? 'الحساب والصلاحيات' : 'Account and permissions'],
            ] as const
          ).map(([tab, label]) => {
            const disabled =
              (!canManage || (isDemoGuest && !isDemoInteractive)) &&
              tab === 'machines';
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                disabled={disabled}
                onClick={() => setActiveTab(tab)}
                className={`flex min-h-[48px] min-w-0 items-center justify-center rounded-2xl border px-1 py-3 text-center text-xs leading-relaxed transition-transform duration-150 ease-out enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:text-sm ${
                  activeTab === tab
                    ? 'border-brand bg-brand font-bold text-white shadow-md'
                    : 'border-slate-200/90 bg-white font-semibold text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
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

          {canManage &&
            (!isDemoGuest || isDemoInteractive) &&
            !settingsReady &&
            !error && (
            <div role="status" aria-label={t('common.loading')}>
              <SkeletonShimmer className="h-48 w-full" />
            </div>
          )}
          {canManage &&
            (!isDemoGuest || isDemoInteractive) &&
            settingsReady && (
            <form onSubmit={saveSettings} className="grid gap-4">
              {activeTab === 'appearance' && !brand.demo && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                  <h2 className="mb-5 text-lg font-bold text-slate-800">
                    {tr('هوية الشركة والفواتير', 'Company and invoice identity')}
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-bold text-slate-700">
                      {tr('اسم الشركة', 'Company name')}
                      <input
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm font-bold text-slate-700">
                      {tr('عنوان الفاتورة', 'Invoice address')}
                      <input
                        value={address}
                        onChange={(event) => setAddress(event.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-sm font-bold text-slate-700">
                      {tr('رقم الهاتف', 'Phone number')}
                      <input
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        dir="ltr"
                        className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      />
                    </label>
                    <div className="sm:col-span-2">
                      <p className="mb-2 text-sm font-bold text-slate-700">
                        {tr('شعار الشركة', 'Company logo')}
                      </p>
                      <div className="flex flex-wrap items-center gap-4">
                        <BrandImage
                          brand={brand}
                          fallback={
                            <span className="text-sm text-slate-600">
                              {tr('لا يوجد شعار', 'No logo')}
                            </span>
                          }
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
                          {logoBusy
                            ? tr('جارٍ رفع الشعار...', 'Uploading logo...')
                            : tr('تغيير اللوغو', 'Change logo')}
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
                      {busy
                        ? tr('جارٍ الحفظ...', 'Saving...')
                        : tr('حفظ الإعدادات', 'Save settings')}
                    </button>
                  </div>
                </section>
              )}

              {activeTab === 'appearance' && !brand.demo && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                  <h2 className="mb-4 text-lg font-bold text-slate-800">
                    {tr('رمز الاستجابة السريعة (QR Code) للفواتير', 'Invoice QR code')}
                  </h2>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-24 w-24 items-center justify-center border border-dashed border-slate-300 bg-white p-2">
                      {qrCodeData ? (
                        <img
                          src={qrCodeData}
                          alt={tr('معاينة رمز QR', 'QR code preview')}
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
                                    : tr('تعذر حفظ حالة رمز QR.', 'Unable to save QR code status.')
                                )
                            );
                          }}
                          className="h-4 w-4 accent-[#0044AA]"
                        />
                        {tr('إظهار مكان QR في الفواتير', 'Show QR code area on invoices')}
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
                          {tr('رفع صورة / استبدال', 'Upload / replace image')}
                        </button>
                        {qrCodeData && (
                          <button
                            type="button"
                            disabled={qrBusy}
                            onClick={() => {
                              void saveQrSettings(null, qrEnabled)
                                .then(() =>
                                  setNotice(tr('تم حذف رمز QR.', 'QR code removed.'))
                                )
                                .catch((caught: unknown) =>
                                  setError(
                                    caught instanceof Error
                                      ? caught.message
                                      : tr('تعذر حذف رمز QR.', 'Unable to remove QR code.')
                                  )
                                );
                            }}
                            className="h-10 rounded-lg border border-rose-200 px-3 text-sm font-bold text-rose-700 disabled:opacity-50"
                          >
                            {tr('حذف', 'Delete')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={qrText}
                      onChange={(event) => setQrText(event.target.value)}
                      placeholder={tr(
                        'أدخل رابطاً أو نصاً لإنشاء QR',
                        'Enter a URL or text to create a QR code'
                      )}
                      dir="auto"
                      className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={qrBusy}
                      onClick={() => void generateQrCode()}
                      className="h-10 rounded-lg bg-brand px-4 text-sm font-bold text-white disabled:opacity-50"
                    >
                      {qrBusy
                        ? tr('جارٍ الحفظ...', 'Saving...')
                        : tr('إنشاء رمز QR', 'Create QR code')}
                    </button>
                  </div>
                </section>
              )}

              {activeTab === 'machines' && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                  <div className="mb-4">
                    <h2 className="text-lg font-bold text-slate-800">
                      {isArabic ? 'ماكينات المعمل' : 'Factory machines'}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      {tr(
                        'سجّل اسم الماكينة وأجرة الساعة الافتراضية لاستخدامها في عروض الأسعار وتجارب القوالب.',
                        'Enter machine names and default hourly rates for quotes and mold trials.'
                      )}
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="text-xs font-bold text-slate-600">
                      {tr('اسم الماكينة', 'Machine name')}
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
                      {tr('أجرة الساعة الافتراضية', 'Default hourly rate')}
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
                      {savingMachine
                        ? tr('جارٍ الإضافة...', 'Adding...')
                        : tr('إضافة ماكينة', 'Add machine')}
                    </button>
                  </div>
                  {machines.length === 0 ? (
                    <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-500">
                      {tr('لا توجد ماكينات مسجلة حتى الآن.', 'No machines registered yet.')}
                    </p>
                  ) : (
                    <ul className="mt-4 divide-y divide-slate-100">
                      {machines.map((machine) => (
                        <li key={machine.id} className="py-2">
                          {editingMachineId === machine.id ? (
                            <div className="grid gap-2 sm:grid-cols-[1fr_150px_auto_auto]">
                              <input
                                aria-label={tr('اسم الماكينة', 'Machine name')}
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
                                aria-label={`${tr('أجرة الساعة', 'Hourly rate')} ${currency}`}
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
                                {tr('حفظ', 'Save')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMachineId(null)}
                                className="h-9 rounded-lg px-3 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                              >
                                {tr('إلغاء', 'Cancel')}
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="text-sm">
                                <span className="font-bold text-slate-800">
                                  {normalizeEnglishNumerals(machine.name)}
                                </span>
                                <span className="ms-2 text-xs text-slate-500">
                                  {tr('أجرة الساعة:', 'Hourly rate:')} {machine.default_hourly_rate}{' '}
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
                                      hourlyRate: String(
                                        machine.default_hourly_rate
                                      ),
                                    });
                                  }}
                                  className="h-8 rounded-lg px-3 text-xs font-bold text-primary-700 hover:bg-primary-50"
                                >
                                  {tr('تعديل', 'Edit')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteMachine(machine)}
                                  aria-label={`${tr('حذف', 'Delete')} ${machine.name}`}
                                  className="h-8 rounded-lg px-3 text-xs font-bold text-rose-700 hover:bg-rose-50"
                                >
                                  {tr('حذف', 'Delete')}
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
            </form>
          )}
          {activeTab === 'account' &&
            (brand.demo || (canManage && settingsReady)) && (
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                <h2 className="mb-3 text-lg font-bold text-slate-800 dark:text-slate-100">
                  {tr('موظفو الشركة', 'Company employees')}
                </h2>
                {brand.demo && (
                  <p className="text-sm dark:text-slate-200">
                    {tr(
                      'إنشاء حسابات حقيقية غير متاح في وضع التجربة.',
                      'Creating real user accounts is unavailable in demo mode.'
                    )}
                  </p>
                )}
                {membership.role === 'ADMIN' && !brand.demo && (
                  <CreateCompanyUser
                    key={companyId}
                    companyId={companyId}
                    onCreated={(member) => setMembers((current) => [...current, member])}
                  />
                )}
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  {members.map((member) => (
                    <div
                      key={member.id}
                      className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 break-words">
                        <p className="font-bold text-slate-800 dark:text-slate-100">
                          {accountLabel(member.full_name, brand.demo)}
                        </p>
                        <p
                          dir="ltr"
                          className="text-start text-xs text-slate-500 dark:text-slate-300"
                        >
                          {accountLabel(member.email, brand.demo)}
                        </p>
                        <MemberPermissions
                          key={member.role}
                          member={member}
                          canEdit={canManage && !brand.demo}
                          save={(permissions) => updateMember(member, { permissions })}
                        />
                      </div>
                      <div className="flex items-center gap-3">
                        <select
                          aria-label={
                            `${tr('صلاحية', 'Role')}: ` +
                            accountLabel(member.full_name, brand.demo)
                          }
                          value={member.role}
                          onChange={(event) =>
                            void updateMember(member, {
                              role: event.target.value as 'ADMIN' | 'STAFF' | 'OPERATOR',
                            })
                          }
                          className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="STAFF">STAFF</option>
                          <option value="OPERATOR">{tr('عامل المعمل', 'Factory operator')}</option>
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
                          {tr('نشط', 'Active')}
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
        </div>
        {activeTab === 'account' && (
          <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-800">
                  {tr('الحساب والجلسة', 'Account and session')}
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
                  ) : brand.demo ? (
                    tr('حساب تجريبي', 'Demo account')
                  ) : (
                    userEmail || t('settings.no_email')
                  )}
                </p>
              </div>
            </div>
            {(!isDemoGuest || isDemoInteractive) && (
              <div className="mt-4 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsLogoutModalOpen(true)}
                  className="flex h-10 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700"
                >
                  <FaSignOutAlt aria-hidden="true" />
                  {tr('تسجيل الخروج', 'Sign out')}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
      />
    </main>
  );
};

export default CompanySettingsPage;
