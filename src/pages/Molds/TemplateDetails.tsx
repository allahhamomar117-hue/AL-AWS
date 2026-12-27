import { displayLocale } from '../../utils/format';
import React, { useState, useEffect } from 'react';
import PageSkeleton, { LoadError } from '../../shared/components/PageSkeleton';
import { useLang } from '../../shared/hooks/useLang';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import { useTenant } from '../../shared/contexts/tenantState';
import PrintLayout from '../../components/print/PrintLayout';
import PrintButton from '../../components/ui/PrintButton';
import {
  Activity,
  BarChart3,
  SlidersHorizontal,
  Snowflake,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  FiArrowRight,
  FiSliders,
  FiActivity,
  FiWind,
  FiClock,
  FiEdit3,
  FiTrash2,
} from 'react-icons/fi';

import { EditLogModal } from './EditLogModal';
import { EditSpecsModal } from './EditSpecsModal';
import type { TechnicalSpecs } from './EditSpecsModal';
import { ActivateTemplateModal } from './ActivateTemplateModal';
import { DeleteConfirmModal } from './DeleteConfirmModal';

interface SpecCardProps {
  title: string;
  value: string | number;
  unit?: string;
  icon?: React.ElementType;
  borderColor: string;
  textColor?: string;
  showProgress?: boolean;
  progressValue?: number;
}

const SpecCard: React.FC<SpecCardProps> = ({
  title,
  value,
  unit,
  icon: Icon,
  borderColor,
  textColor = 'text-primary dark:text-surface',
  showProgress = false,
  progressValue = 0,
}) => (
  <div className="bg-surface dark:bg-primaryDark p-3 rounded-xl border border-secondaryLighter dark:border-primary/20 shadow-sm flex justify-between items-center transition-all duration-200 hover:shadow-md">
    <div className={`border-s-4 ${borderColor} ps-3 w-full`}>
      <p className="text-[11px] text-secondary dark:text-secondaryLight font-medium mb-1">
        {title}
      </p>
      <p className={`text-xl font-semibold ${textColor}`}>
        {unit && (
          <span className="text-xs font-normal text-secondary dark:text-secondaryLight ml-1">
            {unit}
          </span>
        )}
        {value}
      </p>
      {showProgress && (
        <div className="w-full bg-secondaryLighter dark:bg-primary h-1 rounded-full mt-2 overflow-hidden">
          <div
            className={`h-1 ${progressValue >= 75 ? 'bg-success' : 'bg-secondary'}`}
            style={{ width: `${progressValue}%` }}
          />
        </div>
      )}
    </div>
    {Icon && (
      <div className="text-secondary dark:text-secondaryLight p-2 bg-secondaryLighter dark:bg-primary/50 rounded-lg">
        <Icon className="w-6 h-6" />
      </div>
    )}
  </div>
);

interface PrintSpecCardProps {
  title: string;
  accentColor: string;
  className?: string;
  children: React.ReactNode;
}

const PrintSpecCard: React.FC<PrintSpecCardProps> = ({
  title,
  accentColor,
  className = '',
  children,
}) => {
  const { isArabic } = useLang();
  return (
    <div
      className={`mold-spec-card rounded-xl border border-slate-200 p-3.5 ${className}`}
      dir={isArabic ? 'rtl' : 'ltr'}
    >
      <span className={`mold-spec-accent ${accentColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="mold-spec-title">{title}</p>
        <div className="mold-spec-value">{children}</div>
      </div>
    </div>
  );
};

export const TemplateDetails: React.FC = () => {
  const { companyId } = useTenant();
  const { t, isArabic, routePrefix, tr } = useLang();
  const { id } = useParams();
  const navigate = useNavigate();
  const formatDuration = (duration: string) => {
    const amount = duration.trim().match(/^\d+(?:[.,]\d+)?/)?.[0];
    if (!amount) return duration;
    const numericAmount = Number(amount.replace(',', '.'));
    const arabicUnit =
      numericAmount === 1
        ? 'ساعة'
        : numericAmount === 2
          ? 'ساعتان'
          : numericAmount >= 3 && numericAmount <= 10
            ? 'ساعات'
            : 'ساعة';
    return `${amount} ${tr(arabicUnit, 'hours')}`;
  };

  // 1. الحالات الأساسية (تعتمد كلياً على الـ API)
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [mutationError, setMutationError] = useState('');
  const [mutationNotice, setMutationNotice] = useState('');
  const [templateHeader, setTemplateHeader] = useState<{
    title: string;
    department: string;
    id: string;
    type: string;
    code?: string;
    notes?: string;
  } | null>(null);

  const [currentSpecs, setCurrentSpecs] = useState<TechnicalSpecs>({
    clampForce: '0',
    temperature: 0,
    moldThickness: '0',
    injectionPressure: '0',
    materialAmount: '0',
    // قيمة أولية محايدة — الصفحة بتعرض الهيكل أثناء التحميل فما بينعرض هالنص أصلاً
    materialType: '—',
    coolingTime: '0',
    airTime: '0',
    ejectorStroke: '0',
    carriageStroke: '0',
    notes: '', // إضافة الملاحظات هنا لتمريرها للمودال
  });

  const [usageLog, setUsageLog] = useState<
    Array<{
      id: string;
      date: string;
      duration: string;
      note: string;
      mold_id?: string;
    }>
  >([]);

  // حالات التحكم بالمودالز
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isTemplateEditOpen, setIsTemplateEditOpen] = useState(false);
  const [isActivateModalOpen, setIsActivateModalOpen] =
    useState<boolean>(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedLog, setSelectedLog] = useState<{
    id: string;
    date: string;
    duration: string;
    note: string;
    mold_id?: string;
  } | null>(null);

  // 2. جلب البيانات الصافية من الـ API عند تحميل الصفحة
  useEffect(() => {
    let active = true;
    const loadTemplateData = async () => {
      if (!id) return;
      setLoading(true);

      try {
        const { data: moldData, error: moldError } = await supabase
          .from('molds')
          .select('*')
          .eq('id', id)
          .eq('company_id', companyId)
          .single();
        if (!active) return;

        if (moldError) throw moldError;

        if (moldData) {
          // تعبئة بيانات الهيدر (بما فيها الملاحظات)
          setTemplateHeader({
            id: moldData.id,
            title: moldData.title,
            department: moldData.department || t('molds.general_dept'),
            type: moldData.type || 'public',
            code: moldData.code,
            notes: moldData.notes,
          });

          // تعبئة البيانات الفنية والملاحظات للمودال
          if (moldData.specs) {
            setCurrentSpecs({ ...moldData.specs, notes: moldData.notes || '' });
          } else {
            setCurrentSpecs({
              clampForce: moldData.clamp_force || '0',
              temperature: Number(moldData.temperature) || 0,
              moldThickness: moldData.mold_thickness || '0',
              injectionPressure: moldData.injection_pressure || '0',
              materialAmount: moldData.material_amount || '0',
              materialType:
                moldData.material_type || t('customers.unspecified'),
              coolingTime: moldData.cooling_time || '0',
              airTime: moldData.air_time || '0',
              ejectorStroke: moldData.ejector_stroke || '0',
              carriageStroke: moldData.carriage_stroke || '0',
              notes: moldData.notes || '',
            });
          }
        }

        const { data: logsData, error: logsError } = await supabase
          .from('molds_activation_logs')
          .select('*')
          .eq('company_id', companyId)
          .eq('mold_id', id)
          .order('date', { ascending: false });

        if (!active) return;
        if (logsError) throw logsError;
        if (logsData) setUsageLog(logsData);
      } catch (err) {
        if (!active) return;
        setLoadError(true);
        console.error('خطأ غير متوقع أثناء جلب البيانات:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadTemplateData();
    return () => {
      active = false;
    };
  }, [companyId, id, t]);

  const handleSaveNewActivationLog = async (newLogItem: {
    id: string;
    date: string;
    duration: string;
    note: string;
  }) => {
    if (!id) return;

    try {
      const { data, error } = await supabase
        .from('molds_activation_logs')
        .insert([
          {
            company_id: companyId,
            mold_id: id,
            date: newLogItem.date,
            duration: newLogItem.duration,
            note: newLogItem.note,
          },
        ])
        .select()
        .single();

      if (error) throw error;
      setUsageLog((prevLogs) => [data, ...prevLogs]);
      setMutationError('');
      setMutationNotice(tr('تم حفظ سجل التفعيل بنجاح.', 'Activation log saved.'));
    } catch (err) {
      setMutationError(
        err instanceof Error
          ? err.message
          : tr('تعذر حفظ سجل التفعيل.', 'Unable to save activation log.')
      );
    }
  };

  const beginTemplateEdit = () => {
    if (!templateHeader) return;
    setIsTemplateEditOpen(true);
  };

  const handleSaveTemplate = async (updatedTemplate: {
    title: string;
    department: string;
    specs: TechnicalSpecs;
  }) => {
    if (!id || !templateHeader || !updatedTemplate.title.trim()) return;
    try {
      const updates = {
        title: updatedTemplate.title.trim(),
        department: updatedTemplate.department.trim(),
        notes: updatedTemplate.specs.notes,
        clamp_force: updatedTemplate.specs.clampForce,
        temperature: updatedTemplate.specs.temperature,
        mold_thickness: updatedTemplate.specs.moldThickness,
        injection_pressure: updatedTemplate.specs.injectionPressure,
        material_amount: updatedTemplate.specs.materialAmount,
        material_type: updatedTemplate.specs.materialType,
        cooling_time: updatedTemplate.specs.coolingTime,
        air_time: updatedTemplate.specs.airTime,
        ejector_stroke: updatedTemplate.specs.ejectorStroke,
        carriage_stroke: updatedTemplate.specs.carriageStroke,
      };
      const { error } = await supabase
        .from('molds')
        .update(updates)
        .eq('id', id)
        .eq('company_id', companyId);
      if (error) throw new Error(error.message);
      setTemplateHeader({
        ...templateHeader,
        title: updates.title,
        department: updates.department,
        notes: updates.notes,
      });
      setCurrentSpecs(updatedTemplate.specs);
      setMutationError('');
      setMutationNotice(
        tr(
          'تم تحديث بيانات ومواصفات القالب.',
          'Mold details and specifications updated.'
        )
      );
      setIsTemplateEditOpen(false);
    } catch (caught) {
      setMutationError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر تحديث بيانات القالب.', 'Unable to update mold details.')
      );
    }
  };

  const handleDeleteTemplate = async () => {
    if (!id) return;
    setIsDeleting(true);
    try {
      const { error } = await supabase
        .from('molds')
        .delete()
        .eq('id', id)
        .eq('company_id', companyId);
      if (error) throw new Error(error.message);
      navigate(`${routePrefix}/Molds`, { replace: true });
    } catch (caught) {
      setMutationError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر حذف القالب.', 'Unable to delete mold.')
      );
    } finally {
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
    }
  };

  const handleEditLog = (logId: string) => {
    const log = usageLog.find((item) => item.id === logId);
    if (log) {
      setSelectedLog(log);
      setIsModalOpen(true);
    }
  };

  const handleSaveLog = async (updatedLog: {
    id: string;
    date: string;
    duration: string;
    note: string;
  }) => {
    try {
      const { error: updateError } = await supabase
        .from('molds_activation_logs')
        .update({
          date: updatedLog.date,
          duration: updatedLog.duration,
          note: updatedLog.note,
        })
        .eq('id', updatedLog.id);
      if (updateError) throw new Error(updateError.message);
      setUsageLog((prev) =>
        prev.map((item) => (item.id === updatedLog.id ? updatedLog : item))
      );
      setMutationError('');
      setMutationNotice(tr('تم تحديث سجل التفعيل.', 'Activation log updated.'));
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : tr('تعذر تعديل السجل.', 'Unable to edit log.')
      );
    }
  };

  const handleDeleteLog = async (logId: string) => {
    try {
      const { error: deleteError } = await supabase
        .from('molds_activation_logs')
        .delete()
        .eq('id', logId);
      if (deleteError) throw new Error(deleteError.message);
      setUsageLog((prev) => prev.filter((item) => item.id !== logId));
      setMutationError('');
      setMutationNotice(tr('تم حذف سجل التفعيل.', 'Activation log deleted.'));
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : tr('تعذر حذف السجل.', 'Unable to delete log.')
      );
    }
  };

  if (loadError) return <LoadError />;
  if (loading) {
    return <PageSkeleton variant="detail" />;
  }

  if (!templateHeader) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-transparent p-8 text-center font-cairo text-secondary dark:text-secondaryLight">
        <p className="text-xl font-bold">
          {tr(
            'عذراً، هذا القالب غير موجود في النظام أو تم حذفه.',
            'Sorry, this mold does not exist or has been deleted.'
          )}
        </p>
        <button
          onClick={() => navigate(`${routePrefix}/Molds`)}
          className="mt-4 text-primary dark:text-primaryLight underline font-bold"
        >
          {tr('العودة لإدارة القوالب', 'Back to molds')}
        </button>
      </div>
    );
  }

  const airTimeLines = currentSpecs.airTime
    .split(/\r?\n|(?=ثابتة)/)
    .map((line) => line.trim())
    .filter(Boolean);
  const movingAirTime =
    airTimeLines
      .find((line) => line.startsWith('متحركة'))
      ?.replace(/^متحركة\s*/, '') ??
    (airTimeLines.length > 1 || !airTimeLines[0]?.startsWith('ثابتة')
      ? (airTimeLines[0] ?? '—')
      : '—');
  const fixedAirTime =
    airTimeLines
      .find((line) => line.startsWith('ثابتة'))
      ?.replace(/^ثابتة\s*/, '') ??
    (airTimeLines.length > 1 ? airTimeLines[1] : '—');
  const temperatureKelvin = (currentSpecs.temperature + 273.15).toFixed(2);
  const temperatureProgress = Math.min(
    Math.max(currentSpecs.temperature / 3, 0),
    100
  );

  return (
    <>
      <div
        id="printable-template-area"
        className="no-print min-h-screen bg-transparent p-4 font-cairo text-primary transition-colors duration-300 md:p-8 dark:bg-transparent dark:text-surface"
      >
        {/* شريط التنقل العلوي */}
        <div className="no-print mb-4 flex w-full flex-col justify-between gap-3 md:flex-row md:items-center">
          <button
            onClick={() => navigate(`${routePrefix}/Molds`)}
            className="flex items-center gap-2 text-primary dark:text-primaryLight cursor-pointer hover:opacity-80 transition-opacity font-bold text-sm"
          >
            <FiArrowRight size={18} />
            <span>{t('molds.details.back')}</span>
          </button>

          <div className="grid w-full grid-cols-2 gap-2 md:w-auto">
            <div className="col-span-2 flex justify-end">
              <PrintButton>
                {tr('طباعة ورقة تعيير الماكينة', 'Print machine setup sheet')}
              </PrintButton>
            </div>
            <button
              onClick={() => setIsActivateModalOpen(true)}
              className="col-span-2 flex h-10 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#003388]"
            >
              <FiActivity size={16} />
              <span>{t('molds.details.activate')}</span>
            </button>

            <button
              onClick={beginTemplateEdit}
              className="flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <span>{t('molds.edit_mold')}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="flex h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <FiTrash2 size={16} />
              <span>{t('molds.delete_mold')}</span>
            </button>
          </div>
        </div>

        {/* هيدر القالب */}
        <div className="bg-surface dark:bg-primaryDark rounded-xl p-4 shadow-sm mb-5 border border-secondaryLighter dark:border-primary/20">
          {mutationError && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
            >
              {mutationError}
            </p>
          )}
          {mutationNotice && (
            <p
              role="status"
              className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
            >
              {mutationNotice}
            </p>
          )}
          <div className="flex justify-between items-start flex-wrap gap-2 mb-2">
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${templateHeader.type === 'public' ? 'bg-brand/10 text-brand' : 'bg-slate-100 text-slate-600'}`}
            >
              {templateHeader.type === 'public'
                ? t('molds.public_mold')
                : t('molds.private_mold')}
            </span>
            {usageLog.length > 0 && (
              <span className="text-[11px] bg-primary/10 text-primary dark:text-primaryLight px-3 py-1 rounded-lg font-medium print:hidden">
                {tr('آخر استخدام:', 'Last used:')} {usageLog[0].date} (
                {formatDuration(usageLog[0].duration)})
              </span>
            )}
          </div>
          <h1 className="text-xl font-semibold text-primary dark:text-surface">
            {templateHeader.title}
          </h1>
          <p className="text-sm text-secondary dark:text-secondaryLight mt-2 max-w-2xl leading-relaxed">
            <span className="font-medium text-primary dark:text-primaryLight">
              {templateHeader.department}
            </span>
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">{tr('نوع المواد', 'Material type')}</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {currentSpecs.materialType}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">{tr('سماكة القالب', 'Mold thickness')}</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {currentSpecs.moldThickness} mm
              </p>
            </div>
          </div>

          {/* قسم الملاحظات يظهر فقط إذا كانت هناك ملاحظات مسجلة */}
          {templateHeader.notes && (
            <div className="mt-4 p-4 bg-secondaryLighter/30 dark:bg-primary/20 rounded-xl border border-dashed border-secondaryLighter dark:border-primary/30">
              <h4 className="text-xs font-bold text-primary dark:text-primaryLight mb-2 flex items-center gap-1.5">
                <FiEdit3 size={14} />
                {tr('ملاحظات القالب الإضافية:', 'Additional mold notes:')}
              </h4>
              <p className="text-sm text-secondary dark:text-secondaryLight leading-relaxed whitespace-pre-wrap">
                {templateHeader.notes}
              </p>
            </div>
          )}
        </div>

        {/* قسم شبكة البيانات الفنية الحية */}
        <div className="flex items-center gap-2 mb-4 text-primary dark:text-surface font-bold text-lg">
          <FiSliders className="text-secondary dark:text-secondaryLight" />
          <h2>{t('molds.details.live_specs')}</h2>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-2.5">
          <SpecCard
            title={t('molds.specs.clamp_force')}
            value={currentSpecs.clampForce}
            borderColor="border-secondary dark:border-secondaryLight"
            icon={FiActivity}
          />
          <SpecCard
            title={t('molds.specs.temperature_short')}
            value={currentSpecs.temperature}
            unit="C°"
            borderColor="border-error"
            textColor="text-error"
            showProgress={true}
            progressValue={75}
          />

          <div className="bg-surface dark:bg-primaryDark p-3 rounded-xl border border-secondaryLighter dark:border-primary/20 shadow-sm flex justify-between items-center">
            <div className="border-s-4 border-amber-500 dark:border-amber-400 ps-3 w-full">
              <p className="text-[11px] text-secondary dark:text-secondaryLight font-medium mb-1">
                {tr('نوع المواد المستخدمة', 'Material type')}
              </p>
              <p
                className="text-base font-semibold text-primary dark:text-surface truncate"
                title={currentSpecs.materialType}
              >
                {currentSpecs.materialType}
              </p>
            </div>
          </div>

          <SpecCard
            title={t('molds.specs.thickness_short')}
            value={currentSpecs.moldThickness}
            unit="mm"
            borderColor="border-primary dark:border-primaryLight"
          />
          <SpecCard
            title={t('molds.specs.injection_pressure_short')}
            value={currentSpecs.injectionPressure}
            unit="Bar"
            borderColor="border-secondary"
          />

          <div className="bg-surface dark:bg-primaryDark p-5 rounded-xl border border-secondaryLighter dark:border-primary/20 shadow-sm col-span-1 sm:col-span-2 flex justify-between items-center transition-all hover:shadow-md">
            <div className="border-s-4 border-success ps-3 w-full">
              <p className="text-[11px] text-secondary dark:text-secondaryLight font-medium mb-1">
                {tr('كمية المواد', 'Material amount')}
              </p>
              <div className="flex items-center justify-between mt-1">
                <div className="flex items-end gap-1 h-6">
                  <span className="w-1.5 bg-secondaryLighter dark:bg-primary h-2 rounded-sm" />
                  <span className="w-1.5 bg-secondary dark:bg-secondaryLight h-4 rounded-sm" />
                  <span className="w-1.5 bg-success h-6 rounded-sm" />
                </div>
                <p className="text-xl font-semibold text-primary dark:text-surface">
                  {currentSpecs.materialAmount}
                </p>
              </div>
            </div>
          </div>

          <SpecCard
            title={t('molds.specs.cooling_time_short')}
            value={`${currentSpecs.coolingTime} ❄️`}
            unit="SEC"
            borderColor="border-success"
          />

          <div className="bg-surface dark:bg-primaryDark p-5 rounded-xl border border-secondaryLighter dark:border-primary/20 shadow-sm flex justify-between items-center transition-all hover:shadow-md">
            <div className="border-s-4 border-success ps-3">
              <p className="text-[11px] text-secondary dark:text-secondaryLight font-medium mb-1">
                {tr('زمن الهواء', 'Air time')}
              </p>
              <p className="text-lg font-bold text-primary dark:text-surface flex items-center gap-1">
                <span className="text-xs font-normal text-secondary dark:text-secondaryLight">
                  SEC
                </span>
                {currentSpecs.airTime}
                <FiWind
                  size={16}
                  className="text-secondary dark:text-secondaryLight mr-1"
                />
              </p>
            </div>
          </div>

          <div className="bg-surface dark:bg-primaryDark p-5 rounded-xl border border-secondaryLighter dark:border-primary/20 shadow-sm col-span-2 grid grid-cols-2 divide-x rtl:divide-x-reverse divide-secondaryLighter dark:divide-primary/30 transition-all hover:shadow-md">
            <div className="ps-3">
              <p className="text-[11px] text-secondary dark:text-secondaryLight font-medium mb-1">
                {tr('طول الدفاش', 'Ejector stroke')}
              </p>
              <p className="text-xl font-semibold text-primary dark:text-surface">
                <span className="text-xs font-normal text-secondary dark:text-secondaryLight ml-1">
                  mm
                </span>
                {currentSpecs.ejectorStroke}
              </p>
            </div>
            <div className="ps-4">
              <p className="text-[11px] text-secondary dark:text-secondaryLight font-medium mb-1">
                {tr('تقدم العربة', 'Carriage stroke')}
              </p>
              <p className="text-xl font-semibold text-primary dark:text-surface">
                <span className="text-xs font-normal text-secondary dark:text-secondaryLight ml-1">
                  mm
                </span>
                {currentSpecs.carriageStroke}
              </p>
            </div>
          </div>
        </div>

        {/* جدول الحركات الفعلي النظيف */}
        <div className="bg-surface dark:bg-primaryDark rounded-2xl border border-secondaryLighter dark:border-primary/20 shadow-sm overflow-hidden transition-all hover:shadow-md print:hidden">
          <div className="p-5 border-b border-secondaryLighter dark:border-primary/20 flex justify-between items-center bg-secondaryLighter/10 dark:bg-primary/10">
            <div className="flex items-center gap-2 font-bold text-primary dark:text-surface">
              <FiClock className="text-secondary dark:text-secondaryLight" />
              <h3>{t('molds.details.usage_log')}</h3>
            </div>
          </div>

          {usageLog.length === 0 ? (
            <div className="p-8 text-sm text-secondary text-center">
              {tr(
                'لا توجد حركات تشغيل مسجلة لهذا القالب حالياً. اضغط على "تفعيل القالب" لإضافة حركات حية.',
                'No activation logs are recorded for this mold. Select "Activate mold" to add a live log.'
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm border-collapse">
                <thead>
                  <tr className="bg-background dark:bg-primary/40 text-secondary border-b border-secondaryLighter dark:border-primary/20">
                    <th className="p-4 font-bold">{t('molds.log.date')}</th>
                    <th className="p-4 font-bold">{t('molds.log.duration')}</th>
                    <th className="p-4 font-bold">{t('molds.log.notes')}</th>
                    <th className="p-4 font-bold text-center">
                      {t('common.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondaryLighter dark:divide-primary/20">
                  {usageLog.map((log, index) => (
                    <tr
                      key={log.id}
                      className={`hover:bg-secondaryLighter/20 dark:hover:bg-primary/30 transition-colors ${index === 0 ? 'bg-emerald-500/5 dark:bg-emerald-500/10 font-medium' : ''}`}
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {index === 0 && (
                            <span
                              className="w-2 h-2 rounded-full bg-emerald-500"
                              title={t('molds.last_use')}
                            />
                          )}
                          {log.date}
                        </div>
                      </td>
                      <td className="p-4 font-mono">
                        {formatDuration(log.duration)}
                      </td>
                      <td
                        className="p-4 text-xs max-w-md text-secondary dark:text-secondaryLight truncate"
                        title={log.note}
                      >
                        {log.note || tr('بدون ملاحظات', 'No notes')}
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-3">
                          <button
                            onClick={() => handleEditLog(log.id)}
                            className="text-primaryLight hover:text-primary cursor-pointer"
                          >
                            <FiEdit3 size={15} />
                          </button>
                          <button
                            onClick={() => handleDeleteLog(log.id)}
                            className="text-error hover:opacity-80 cursor-pointer"
                          >
                            <FiTrash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {isTemplateEditOpen && (
          <EditSpecsModal
            isOpen={isTemplateEditOpen}
            onClose={() => setIsTemplateEditOpen(false)}
            specs={currentSpecs}
            title={templateHeader.title}
            department={templateHeader.department}
            onSave={handleSaveTemplate}
          />
        )}
        {isModalOpen && selectedLog && (
          <EditLogModal
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            logItem={selectedLog}
            onSave={handleSaveLog}
          />
        )}
        {isActivateModalOpen && (
          <ActivateTemplateModal
            isOpen={isActivateModalOpen}
            onClose={() => setIsActivateModalOpen(false)}
            onSave={handleSaveNewActivationLog}
          />
        )}
        <DeleteConfirmModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={() => void handleDeleteTemplate()}
          isDeleting={isDeleting}
        />
      </div>
      <PrintLayout
        title={tr('ورقة تعيير الماكينة', 'Machine setup sheet')}
        englishTitle="MACHINE SETUP"
        date={new Date().toLocaleDateString(displayLocale(isArabic))}
        dateLabel={tr('تاريخ الطباعة', 'Print date')}
        notes={templateHeader.notes}
        showSignatures={false}
        className="print-only mold-info-a4 print:min-h-[297mm] print:h-[297mm] print:flex print:flex-col print:justify-between"
      >
        <div className="mold-summary mb-3 rounded-xl border border-slate-200 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 text-right">
              <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
                {templateHeader.type === 'public'
                  ? tr('قالب زبائن عام', 'Public customer mold')
                  : tr('قالب خاص', 'Private mold')}
              </span>
              <h2 className="mt-1 text-xl font-extrabold text-blue-800">
                {templateHeader.title}
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-slate-600">
                {tr('الماكينة:', 'Machine:')} {templateHeader.department}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1.5 text-[10px] font-semibold text-blue-700">
              {tr('آخر استخدام:', 'Last used:')} {usageLog[0]?.date ?? '—'} (
              {usageLog[0] ? formatDuration(usageLog[0].duration) : '—'})
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[10px] font-medium text-slate-500">
                {tr('نوع المواد', 'Material type')}
              </p>
              <p className="mt-1 text-xs font-bold text-slate-800">
                {currentSpecs.materialType}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-[10px] font-medium text-slate-500">
                {tr('سماكة القالب', 'Mold thickness')}
              </p>
              <p className="mt-1 text-xs font-bold text-slate-800">
                {currentSpecs.moldThickness} mm
              </p>
            </div>
          </div>
        </div>
        <h2 className="mold-spec-heading mb-2 flex items-center gap-2 text-base font-extrabold text-blue-800">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {tr('بيانات القالب الفنية الحية', 'Live mold specifications')}
        </h2>
        <div
          className="mold-spec-cards grid grid-cols-2 gap-2 print:gap-1.5 print:p-0"
          dir={isArabic ? 'rtl' : 'ltr'}
        >
          <PrintSpecCard title={tr('ضغط قفل القالب', 'Clamp force')} accentColor="mold-accent-navy">
            <div className="flex items-center justify-between gap-2">
              <strong>{currentSpecs.clampForce}</strong>
              <span
                className="mold-spec-icon text-slate-700"
                aria-hidden="true"
              >
                <Activity />
              </span>
            </div>
          </PrintSpecCard>
          <PrintSpecCard title={tr('الحرارة', 'Temperature')} accentColor="mold-accent-red">
            <div className="mold-temperature-value">
              <strong>{currentSpecs.temperature}</strong>
              <small>°C</small>
              <Thermometer aria-hidden="true" />
            </div>
            <div className="mold-temperature-kelvin">
              <span>{temperatureKelvin} K</span>
              <div className="mold-temperature-progress" aria-hidden="true">
                <span style={{ width: `${temperatureProgress}%` }} />
              </div>
            </div>
          </PrintSpecCard>
          <PrintSpecCard
            title={tr('نوع المواد المستخدمة', 'Material type')}
            accentColor="mold-accent-amber"
          >
            <strong>{currentSpecs.materialType}</strong>
          </PrintSpecCard>
          <PrintSpecCard title={tr('سماكة القالب', 'Mold thickness')} accentColor="mold-accent-blue">
            <strong>{currentSpecs.moldThickness}</strong> <small>mm</small>
          </PrintSpecCard>
          <PrintSpecCard title={tr('ضغط الحقن', 'Injection pressure')} accentColor="mold-accent-slate">
            <strong>{currentSpecs.injectionPressure}</strong> <small>Bar</small>
          </PrintSpecCard>
          <PrintSpecCard
            title={tr('كمية المواد', 'Material amount')}
            accentColor="mold-accent-green"
            className="col-span-2"
          >
            <div className="mold-amount-content">
              <div className="mold-amount-icon">
                <BarChart3 aria-hidden="true" />
              </div>
              <strong>{currentSpecs.materialAmount}</strong>
            </div>
          </PrintSpecCard>
          <PrintSpecCard title={tr('زمن التبريد', 'Cooling time')} accentColor="mold-accent-green">
            <div className="flex items-center gap-2">
              <strong>{currentSpecs.coolingTime}</strong> <small>SEC</small>
              <Snowflake className="text-blue-500" aria-hidden="true" />
            </div>
          </PrintSpecCard>
          <PrintSpecCard title={tr('زمن الهواء', 'Air time')} accentColor="mold-accent-green">
            <div className="mold-air-time-lines">
              <p>
                <span>{tr('متحركة', 'Moving')} {movingAirTime}</span> <small>SEC</small>
              </p>
              <p>
                <span>{tr('ثابتة', 'Fixed')} {fixedAirTime}</span> <small>SEC</small>
              </p>
              <Wind className="text-blue-500" aria-hidden="true" />
            </div>
          </PrintSpecCard>
          <PrintSpecCard
            title={tr('طول الدفاش وتقدّم العربة', 'Ejector and carriage strokes')}
            accentColor="mold-accent-blue"
            className="col-span-2"
          >
            <div className="mold-stroke-grid">
              <div>
                <span>{tr('طول الدفاش', 'Ejector stroke')}</span>
                <strong>{currentSpecs.ejectorStroke}</strong> <small>mm</small>
              </div>
              <div>
                <span>{tr('تقدّم العربة', 'Carriage stroke')}</span>
                <strong>{currentSpecs.carriageStroke}</strong> <small>mm</small>
              </div>
            </div>
          </PrintSpecCard>
        </div>
      </PrintLayout>
    </>
  );
};

export default TemplateDetails;
