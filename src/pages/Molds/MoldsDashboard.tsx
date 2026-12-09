import React, { useState, useEffect, useCallback } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { useLang } from '../../shared/hooks/useLang';
import { useNavigate, useParams } from 'react-router-dom';
import { TemplateCard } from './TemplateCard';
import { CreateTemplateModal } from './CreateTemplateModal';
import { DeleteConfirmModal } from './DeleteConfirmModal'; // تأكد من إنشاء هذا الملف كما ذكرنا سابقاً
import { supabase } from '../../utils/supabaseClient';
import type { TemplateCardProps } from './types';
import { useTenant } from '../../shared/contexts/TenantContext';
import MoldTrialsSection from './MoldTrialsSection';
import { LuSearch } from 'react-icons/lu';

type LocalStatusType = 'ready' | 'maintenance' | 'waiting';

// مفاتيح ترجمة — تُترجم وقت العرض لأن t() غير متاحة على مستوى الموديول
const STATUS_CONFIG: Record<LocalStatusType, { key: string }> = {
  ready: { key: 'molds.status_ready' },
  maintenance: { key: 'molds.status_maintenance' },
  waiting: { key: 'molds.status_waiting' },
} as const;

interface CleanTemplateProps extends Omit<
  TemplateCardProps,
  'statusText' | 'status'
> {
  status: LocalStatusType;
  iconType: TemplateCardProps['iconType'];
}

const MoldsDashboard: React.FC = () => {
  const { companyId } = useTenant();
  const { t } = useLang();
  const navigate = useNavigate();
  const { lang } = useParams<{ lang: string }>();

  const [publicTemplates, setPublicTemplates] = useState<CleanTemplateProps[]>(
    []
  );
  const [privateTemplates, setPrivateTemplates] = useState<
    CleanTemplateProps[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState<'public' | 'private' | 'trials'>(
    'public'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LocalStatusType | 'all'>(
    'all'
  );

  // حالات مودال الإضافة
  const [isModalOpen, setIsModalOpen] = useState(false);

  // حالات مودال الحذف
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [moldToDelete, setMoldToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchMolds = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('molds').select('*');

      if (!error && data) {
        const formattedMolds: CleanTemplateProps[] = data.map(
          (item: Record<string, unknown>) => {
            const rawStatus =
              typeof item.status === 'string'
                ? item.status.trim().toLowerCase()
                : 'ready';
            const safeStatus: LocalStatusType = (
              ['ready', 'maintenance', 'waiting'] as string[]
            ).includes(rawStatus)
              ? (rawStatus as LocalStatusType)
              : 'ready';

            const safeType =
              typeof item.type === 'string'
                ? item.type.trim().toLowerCase()
                : 'public';
            const code =
              typeof item.code === 'string' && item.code
                ? item.code
                : undefined;
            const id =
              typeof item.id === 'string' ? item.id : String(item.id ?? '');

            const iconType: CleanTemplateProps['iconType'] =
              typeof item.icon_type === 'string' &&
              [
                'gear',
                'pipe',
                'wrench',
                'cube',
                'layers',
                'badge',
                'diamond',
                'lock',
                'compass',
              ].includes(item.icon_type)
                ? (item.icon_type as CleanTemplateProps['iconType'])
                : 'gear';

            return {
              id,
              title:
                typeof item.title === 'string'
                  ? item.title
                  : t('molds.untitled'),
              status: safeStatus,
              infoLabel: t('molds.last_use'),
              infoValue: t('molds.today'),
              department:
                typeof item.department === 'string'
                  ? item.department
                  : t('molds.general_dept'),
              iconType,
              type: safeType,
              ...(code ? { code } : {}),
            };
          }
        );

        setPublicTemplates(
          formattedMolds.filter((m) => (m.type ?? '').includes('public'))
        );
        setPrivateTemplates(
          formattedMolds.filter((m) => (m.type ?? '').includes('private'))
        );
      }
    } catch {
      // تم كتم الخطأ لبيئة الإنتاج النظيفة
    }
    setLoading(false);
  }, [t]);

  useEffect(() => {
    fetchMolds();
  }, [fetchMolds]);

  const handleCardClick = (id: string) => {
    navigate(`/${lang || 'ar'}/molds/${id}`);
  };

  const handleCreateTemplate = async (newTemplate: {
    type: 'public' | 'private';
    title: string;
    department: string;
    iconType: string;
    notes?: string;
    specs: {
      clampForce: string;
      temperature: number;
      moldThickness: string;
      injectionPressure: string;
      materialAmount: string;
      materialType: string;
      coolingTime: string;
      airTime: string;
      ejectorStroke: string;
      carriageStroke: string;
    };
  }): Promise<boolean> => {
    setErrorMessage('');
    setNotice('');
    const moldDataForDB = {
      company_id: companyId,
      type: newTemplate.type,
      title: newTemplate.title,
      department: newTemplate.department,
      icon_type: newTemplate.iconType,
      status: 'ready',
      code: newTemplate.type === 'private' ? 'قالب مخصص' : null,
      notes: newTemplate.notes,
      clamp_force: newTemplate.specs.clampForce,
      temperature: newTemplate.specs.temperature,
      mold_thickness: newTemplate.specs.moldThickness,
      injection_pressure: newTemplate.specs.injectionPressure,
      material_amount: newTemplate.specs.materialAmount,
      material_type: newTemplate.specs.materialType,
      cooling_time: newTemplate.specs.coolingTime,
      air_time: newTemplate.specs.airTime,
      ejector_stroke: newTemplate.specs.ejectorStroke,
      carriage_stroke: newTemplate.specs.carriageStroke,
    };

    const { data, error } = await supabase
      .from('molds')
      .insert([moldDataForDB])
      .select();

    if (error) {
      setErrorMessage(error.message);
      return false;
    }
    if (data && data.length > 0) {
      const savedMold = data[0];
      const formattedCard: CleanTemplateProps = {
        id: savedMold.id,
        title: savedMold.title,
        status: (savedMold.status || 'ready') as LocalStatusType,
        infoLabel: t('molds.last_use'),
        infoValue: t('molds.today'),
        department: savedMold.department,
        iconType: savedMold.icon_type || 'gear',
        type: savedMold.type,
        ...(savedMold.code && { code: savedMold.code }),
      };

      if (savedMold.type === 'public') {
        setPublicTemplates((prev) => [formattedCard, ...prev]);
      } else {
        setPrivateTemplates((prev) => [formattedCard, ...prev]);
      }
      setNotice('تم حفظ القالب بنجاح.');
      return true;
    }
    setErrorMessage('لم تُرجع قاعدة البيانات بيانات القالب المحفوظ.');
    return false;
  };

  // دالة الحذف
  const handleDeleteConfirm = async () => {
    if (!moldToDelete) return;
    setIsDeleting(true);
    setErrorMessage('');
    setNotice('');

    try {
      const { error } = await supabase
        .from('molds')
        .delete()
        .eq('id', moldToDelete);

      if (!error) {
        setPublicTemplates((prev) => prev.filter((m) => m.id !== moldToDelete));
        setPrivateTemplates((prev) =>
          prev.filter((m) => m.id !== moldToDelete)
        );
        setNotice('تم حذف القالب بنجاح.');
        setIsDeleteModalOpen(false);
        setMoldToDelete(null);
      } else {
        setErrorMessage(error.message);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حذف القالب.');
    } finally {
      setIsDeleting(false);
    }
  };

  const visibleTemplates = (templates: CleanTemplateProps[]) =>
    templates.filter((template) => {
      const matchesSearch =
        `${template.title} ${template.department} ${template.code ?? ''}`
          .toLocaleLowerCase()
          .includes(searchQuery.trim().toLocaleLowerCase());
      return (
        matchesSearch &&
        (statusFilter === 'all' || template.status === statusFilter)
      );
    });
  const visiblePublicTemplates = visibleTemplates(publicTemplates);
  const visiblePrivateTemplates = visibleTemplates(privateTemplates);
  const totalTemplates = publicTemplates.length + privateTemplates.length;
  const readyTemplates = [...publicTemplates, ...privateTemplates].filter(
    (template) => template.status === 'ready'
  ).length;

  if (loading) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div className="min-h-screen bg-slate-50 font-cairo">
      <div className="mx-auto max-w-7xl space-y-6 p-4 text-right sm:p-6 lg:p-8">
        {/* Page Title */}
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <h1 className="text-2xl font-black text-slate-900">
            {t('molds.title')}
          </h1>

          {activeTab !== 'trials' && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex h-10 items-center gap-2 rounded-lg bg-primary-600 px-4 font-bold text-white transition-colors hover:bg-primary-700"
            >
              <span>{t('molds.add_mold')}</span>
            </button>
          )}
        </div>
        {errorMessage && (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
          >
            {errorMessage}
          </p>
        )}
        {notice && (
          <p
            role="status"
            className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700"
          >
            {notice}
          </p>
        )}

        <nav
          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          role="tablist"
          aria-label={t('molds.title')}
        >
          {(
            [
              ['public', t('molds.tabs.public')],
              ['private', t('molds.tabs.private')],
              ['trials', t('molds.tabs.trials')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              onClick={() => setActiveTab(id)}
              className={`min-h-12 rounded-lg border px-3 py-2 text-sm font-bold transition ${activeTab === id ? 'border-primary-700 bg-primary-700 text-white dark:border-primaryLight dark:bg-primaryLight dark:text-primary' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'}`}
            >
              {label}
            </button>
          ))}
        </nav>

        {activeTab !== 'trials' && (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              <article className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-500">
                  {t('molds.total')}
                </p>
                <p className="mt-1 text-2xl font-black text-slate-900">
                  {totalTemplates}
                </p>
              </article>
              <article className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-500">
                  {t('molds.ready_count')}
                </p>
                <p className="mt-1 text-2xl font-black text-emerald-700">
                  {readyTemplates}
                </p>
              </article>
              <article className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-500">
                  {t('molds.private_count')}
                </p>
                <p className="mt-1 text-2xl font-black text-slate-900">
                  {privateTemplates.length}
                </p>
              </article>
            </section>

            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px]">
              <label className="relative block">
                <LuSearch className="absolute inset-s-3 top-3 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={t('molds.search_placeholder')}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white ps-10 pe-3 text-sm text-slate-800 outline-none focus:border-primary-500"
                />
              </label>
              <select
                aria-label={t('molds.filter_label')}
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as LocalStatusType | 'all')
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800"
              >
                <option value="all">{t('molds.filter_all')}</option>
                <option value="ready">{t('molds.status_ready')}</option>
                <option value="maintenance">
                  {t('molds.status_maintenance')}
                </option>
                <option value="waiting">{t('molds.status_waiting')}</option>
              </select>
            </div>
          </>
        )}

        {/* Public Templates */}
        {activeTab === 'public' && (
          <div className="mb-10">
            <div className="mb-4 flex items-center gap-2 border-r-4 border-primary-600 pr-3">
              <h3 className="text-base font-bold text-slate-900">
                {t('molds.tabs.public')}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-secondaryLighter dark:bg-primary text-secondary dark:text-secondaryLight">
                {t('molds.templates_count', {
                  count: visiblePublicTemplates.length,
                })}
              </span>
            </div>

            {visiblePublicTemplates.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
                {t('molds.empty_public')}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {visiblePublicTemplates.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleCardClick(item.id)}
                    className="cursor-pointer transform active:scale-[0.98] transition-transform duration-100"
                  >
                    <TemplateCard
                      {...item}
                      statusText={t(
                        STATUS_CONFIG[item.status]?.key || 'molds.status_ready'
                      )}
                      onDelete={(e) => {
                        e.stopPropagation(); // يمنع الدخول لصفحة القالب عند الضغط على الحذف
                        setMoldToDelete(item.id);
                        setIsDeleteModalOpen(true);
                      }}
                      onEdit={(e) => {
                        e.stopPropagation();
                        handleCardClick(item.id); // كمثال، نعتبر زر التعديل يدخل للصفحة
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Private Templates */}
        {activeTab === 'private' && (
          <div>
            <div className="mb-4 flex items-center gap-2 border-r-4 border-slate-400 pr-3">
              <h3 className="text-base font-bold text-slate-900">
                {t('molds.tabs.private')}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-secondaryLighter dark:bg-primary text-secondary dark:text-secondaryLight">
                {t('molds.templates_count', {
                  count: visiblePrivateTemplates.length,
                })}
              </span>
            </div>

            {visiblePrivateTemplates.length === 0 ? (
              <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
                {t('molds.empty_private')}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {visiblePrivateTemplates.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleCardClick(item.id)}
                    className="cursor-pointer transform active:scale-[0.98] transition-transform duration-100"
                  >
                    <TemplateCard
                      {...item}
                      statusText={t(
                        STATUS_CONFIG[item.status]?.key || 'molds.status_ready'
                      )}
                      onDelete={(e) => {
                        e.stopPropagation();
                        setMoldToDelete(item.id);
                        setIsDeleteModalOpen(true);
                      }}
                      onEdit={(e) => {
                        e.stopPropagation();
                        handleCardClick(item.id);
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {activeTab === 'trials' && <MoldTrialsSection />}
      </div>

      <CreateTemplateModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleCreateTemplate}
      />

      {/* بوب أب تأكيد الحذف */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setMoldToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        isDeleting={isDeleting}
      />
    </div>
  );
};

export default MoldsDashboard;
