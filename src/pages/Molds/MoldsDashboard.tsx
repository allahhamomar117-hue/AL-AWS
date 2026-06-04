import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { TemplateCard } from './TemplateCard';
import { CreateTemplateModal } from './CreateTemplateModal';
import { supabase } from '../../utils/supabaseClient';
import type { TemplateCardProps } from './types';

type LocalStatusType = 'ready' | 'maintenance' | 'waiting';

const STATUS_CONFIG: Record<LocalStatusType, { text: string }> = {
  ready: { text: 'جاهز' },
  maintenance: { text: 'في الصيانة' },
  waiting: { text: 'قيد الانتظار' },
} as const;

interface CleanTemplateProps extends Omit<TemplateCardProps, 'statusText' | 'status'> {
  status: LocalStatusType;
}

const MoldsDashboard: React.FC = () => { 
  const navigate = useNavigate();
  const { lang } = useParams<{ lang: string }>();

  const [publicTemplates, setPublicTemplates] = useState<CleanTemplateProps[]>([]);
  const [privateTemplates, setPrivateTemplates] = useState<CleanTemplateProps[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchMolds = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('molds')
        .select('*'); 

      if (!error && data) {
        const formattedMolds = data.map((item: any) => {
          const rawStatus = item.status ? item.status.toString().trim().toLowerCase() : 'ready';
          const safeStatus: LocalStatusType = ['ready', 'maintenance', 'waiting'].includes(rawStatus)
            ? (rawStatus as LocalStatusType)
            : 'ready';

          const safeType = item.type ? item.type.toString().trim().toLowerCase() : 'public';

          return {
            id: item.id,
            title: item.title || 'قالب بدون عنوان',
            status: safeStatus,
            infoLabel: 'آخر استخدام',
            infoValue: 'اليوم',
            department: item.department || 'القسم العام',
            iconType: item.icon_type || 'gear',
            type: safeType, 
            ...(item.code && { code: item.code })
          };
        });

        setPublicTemplates(formattedMolds.filter((m) => m.type.includes('public')));
        setPrivateTemplates(formattedMolds.filter((m) => m.type.includes('private')));
      }
    } catch {
      // تم كتم الخطأ لبيئة الإنتاج النظيفة
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMolds();
  }, []);

  const handleCardClick = (id: string) => {
    navigate(`/${lang || 'ar'}/molds/${id}`);
  };

  const handleCreateTemplate = async (newTemplate: any) => {
    const moldDataForDB = {
      type: newTemplate.type,
      title: newTemplate.title,
      department: newTemplate.department,
      icon_type: newTemplate.iconType,
      status: 'ready',
      code: newTemplate.type === 'private' ? 'قالب مخصص' : null,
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
        infoLabel: 'آخر استخدام',
        infoValue: 'اليوم',
        department: savedMold.department,
        iconType: savedMold.icon_type || 'gear',
        type: savedMold.type,
        ...(savedMold.code && { code: savedMold.code })
      };

      if (savedMold.type === 'public') {
        setPublicTemplates((prev) => [formattedCard, ...prev]);
      } else {
        setPrivateTemplates((prev) => [formattedCard, ...prev]);
      }
    }
  };

  if (loading) {
    return <div className="text-center p-20 font-cairo dark:text-surface">جاري تحميل قوالب الإنتاج الحية...</div>;
  }

  return (
    <div className="flex min-h-screen bg-background dark:bg-primary font-cairo transition-colors duration-300" dir="rtl">
      <div className="flex-1 p-4 md:p-8 overflow-y-auto text-right">
        
        {/* Page Title */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-black text-primary dark:text-surface">إدارة الطلبات</h1>
            <p className="text-xs text-secondary dark:text-secondaryLight mt-1">تتبع وإدارة قوالب الإنتاج والطلبات الصناعية من الداتابيز مباشرة.</p>
          </div>

          <button onClick={() => setIsModalOpen(true)} 
          className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer
           px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all duration-300
           hover:scale-105 hover:shadow-lg hover:animate-pulse">
            <span>إضافة قالب جديد</span>
          </button>
        </div>

        {/* Public Templates */}
        <div className="mb-10">
          <div className="flex items-center gap-2 mb-4 border-r-4 border-primary dark:border-primaryLight pr-3">
            <h3 className="font-bold text-primary dark:text-surface text-base">قوالب عامة</h3>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-secondaryLighter dark:bg-primary text-secondary dark:text-secondaryLight">
              {publicTemplates.length} قوالب
            </span>
          </div>

          {publicTemplates.length === 0 ? (
            <p className="text-sm text-secondary p-4 bg-secondaryLighter/10 rounded-xl">لا توجد قوالب عامة حالياً.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {publicTemplates.map((item) => (
                <div key={item.id} onClick={() => handleCardClick(item.id)} className="cursor-pointer transform active:scale-[0.98] transition-transform duration-100">
                  <TemplateCard {...item} statusText={STATUS_CONFIG[item.status]?.text || 'جاهز'} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Private Templates */}
        <div>
          <div className="flex items-center gap-2 mb-4 border-r-4 border-secondary dark:border-secondaryLight pr-3">
            <h3 className="font-bold text-primary dark:text-surface text-base">قوالب خاصة</h3>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-secondaryLighter dark:bg-primary text-secondary dark:text-secondaryLight">
              {privateTemplates.length} قوالب
            </span>
          </div>

          {privateTemplates.length === 0 ? (
            <p className="text-sm text-secondary p-4 bg-secondaryLighter/10 rounded-xl">لا توجد قوالب خاصة حالياً.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {privateTemplates.map((item) => (
                <div key={item.id} onClick={() => handleCardClick(item.id)} className="cursor-pointer transform active:scale-[0.98] transition-transform duration-100">
                  <TemplateCard {...item} statusText={STATUS_CONFIG[item.status]?.text || 'جاهز'} />
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      <CreateTemplateModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSave={handleCreateTemplate} />
    </div>
  );
};

export default MoldsDashboard;