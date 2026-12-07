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
            const rawStatus = item.status
              ? item.status.toString().trim().toLowerCase()
              : 'ready';
            const safeStatus: LocalStatusType = [
              'ready',
              'maintenance',
              'waiting',
            ].includes(rawStatus)
              ? (rawStatus as LocalStatusType)
              : 'ready';

            const safeType = item.type
              ? item.type.toString().trim().toLowerCase()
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
  }) => {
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

    if (!error && data && data.length > 0) {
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
    }
  };

  // دالة الحذف
  const handleDeleteConfirm = async () => {
    if (!moldToDelete) return;
    setIsDeleting(true);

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
      }
    } catch (err) {
      console.error('Error deleting mold:', err);
    } finally {
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
      setMoldToDelete(null);
    }
  };

  if (loading) {
    return <PageSkeleton variant="cards" />;
  }

  return (
    <div className="flex min-h-screen bg-background dark:bg-primary font-cairo transition-colors duration-300">
      <div className="flex-1 p-4 md:p-8 overflow-y-auto text-right">
        {/* Page Title */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-black text-primary dark:text-surface">
              إدارة الطلبات
            </h1>
            <p className="text-xs text-secondary dark:text-secondaryLight mt-1">
              تتبع وإدارة قوالب الإنتاج والطلبات الصناعية من الداتابيز مباشرة.
            </p>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-linear-to-r from-primary to-primaryLight text-surface cursor-pointer
           px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all duration-300
           hover:scale-105 hover:shadow-lg hover:animate-pulse"
          >
            <span>{t('molds.add_mold')}</span>
          </button>
        </div>

        <MoldTrialsSection />

        {/* Public Templates */}
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4 border-r-4 border-primary dark:border-primaryLight pr-3">
            <h3 className="font-bold text-primary dark:text-surface text-base">
              قوالب عامة
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-secondaryLighter dark:bg-primary text-secondary dark:text-secondaryLight">
              {publicTemplates.length} قوالب
            </span>
          </div>

          {publicTemplates.length === 0 ? (
            <p className="text-sm text-secondary p-4 bg-secondaryLighter/10 rounded-xl">
              لا توجد قوالب عامة حالياً.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {publicTemplates.map((item) => (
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

        {/* Private Templates */}
        <div>
          <div className="flex items-center gap-2 mb-4 border-r-4 border-secondary dark:border-secondaryLight pr-3">
            <h3 className="font-bold text-primary dark:text-surface text-base">
              قوالب خاصة
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-secondaryLighter dark:bg-primary text-secondary dark:text-secondaryLight">
              {privateTemplates.length} قوالب
            </span>
          </div>

          {privateTemplates.length === 0 ? (
            <p className="text-sm text-secondary p-4 bg-secondaryLighter/10 rounded-xl">
              لا توجد قوالب خاصة حالياً.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {privateTemplates.map((item) => (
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
