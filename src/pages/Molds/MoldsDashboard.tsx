import React, { useState, useEffect, useCallback } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import {
  PAGE_CONTENT_CLASS,
  PAGE_PRIMARY_ACTION_CLASS,
  PAGE_SEARCH_CLASS,
  PAGE_SHELL_CLASS,
  PageActionBar,
  PageTabs,
} from '../../shared/components/PageDesignSystem';
import { useLang } from '../../shared/hooks/useLang';
import { useNavigate } from 'react-router-dom';
import { TemplateCard } from './TemplateCard';
import { CreateTemplateModal } from './CreateTemplateModal';
import { supabase } from '../../utils/supabaseClient';
import type { TemplateCardProps } from './types';
import { useTenant } from '../../shared/contexts/tenantState';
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
  const { t, routePrefix } = useLang();
  const navigate = useNavigate();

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
  const [customerNames, setCustomerNames] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const loadCustomers = async () => {
      const { data, error } = await supabase
        .from('customers')
        .select('name')
        .eq('company_id', companyId)
        .order('name');
      if (active) {
        if (error) setErrorMessage('تعذر تحميل أسماء العملاء.');
        setCustomerNames(
          (data ?? []).map((customer) => customer.name).filter(Boolean)
        );
      }
    };
    void loadCustomers();
    return () => {
      active = false;
    };
  }, [companyId]);

  const fetchMolds = useCallback(async () => {
    const { data, error } = await supabase
      .from('molds')
      .select('*')
      .eq('company_id', companyId);
    if (error) throw error;
    if (!data) {
      return { publicTemplates: [], privateTemplates: [] };
    }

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
          typeof item.code === 'string' && item.code ? item.code : undefined;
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
            typeof item.title === 'string' ? item.title : t('molds.untitled'),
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

    return {
      publicTemplates: formattedMolds.filter((m) =>
        (m.type ?? '').includes('public')
      ),
      privateTemplates: formattedMolds.filter((m) =>
        (m.type ?? '').includes('private')
      ),
    };
  }, [companyId, t]);

  useEffect(() => {
    let active = true;
    void fetchMolds()
      .then(({ publicTemplates, privateTemplates }) => {
        if (!active) return;
        setPublicTemplates(publicTemplates);
        setPrivateTemplates(privateTemplates);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setErrorMessage('تعذر تحميل القوالب. أعد المحاولة.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchMolds]);

  const handleCardClick = (id: string) => {
    navigate(`${routePrefix}/molds/${id}`);
  };

  const handleCreateTemplate = async (newTemplate: {
    type: 'public' | 'private';
    customerName?: string;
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
      customer_name: newTemplate.customerName ?? null,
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

  if (loading) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div className={PAGE_SHELL_CLASS}>
      <div className={`${PAGE_CONTENT_CLASS} text-right`}>
        <PageActionBar
          title={
            <div className="hidden items-center gap-2 md:flex">
              <h1 className="ui-page-title">{t('molds.title')}</h1>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-bold text-[#0044AA]">
                {totalTemplates}
              </span>
            </div>
          }
          actions={
            activeTab !== 'trials' ? (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className={PAGE_PRIMARY_ACTION_CLASS}
              >
                <span>{t('molds.add_mold')}</span>
              </button>
            ) : null
          }
        />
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

        <PageTabs
          items={[
            { id: 'public', label: t('molds.tabs.public') },
            { id: 'private', label: t('molds.tabs.private') },
            { id: 'trials', label: t('molds.tabs.trials') },
          ]}
          activeId={activeTab}
          onChange={setActiveTab}
          label={t('molds.title')}
          className="sm:grid-cols-3"
        />

        {activeTab !== 'trials' && (
          <>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px]">
              <label className="relative block">
                <LuSearch className="absolute inset-s-3 top-3 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={t('molds.search_placeholder')}
                  className={`${PAGE_SEARCH_CLASS} ps-10`}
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
                    className="interactive-card cursor-pointer rounded-xl"
                  >
                    <TemplateCard
                      {...item}
                      statusText={t(
                        STATUS_CONFIG[item.status]?.key || 'molds.status_ready'
                      )}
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
                    className="interactive-card cursor-pointer rounded-xl"
                  >
                    <TemplateCard
                      {...item}
                      statusText={t(
                        STATUS_CONFIG[item.status]?.key || 'molds.status_ready'
                      )}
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
        customers={customerNames}
        onSave={handleCreateTemplate}
      />
    </div>
  );
};

export default MoldsDashboard;
