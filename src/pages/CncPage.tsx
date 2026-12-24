import { useTenant } from '../shared/contexts/tenantState';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ClipboardList, Cog, Factory, PauseCircle, Wrench } from 'lucide-react';
import { useLang } from '../shared/hooks/useLang';
import { cncTabs } from '../shared/workspace';

function PreviewTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: string[][];
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <table className="w-full whitespace-nowrap text-start text-sm">
        <thead className="bg-slate-50 text-slate-600 dark:bg-slate-900 dark:text-slate-300">
          <tr>
            {columns.map((column) => (
              <th scope="col" key={column} className="px-5 py-4 text-start">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, index) => (
                <td key={columns[index]} className="px-5 py-4 first:font-bold">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function CncPage() {
  const { membership } = useTenant();
  const { tab = 'dashboard' } = useParams();
  const { isArabic, routePrefix } = useLang();
  const tr = (ar: string, en: string) => (isArabic ? ar : en);
  const page = cncTabs(!isArabic).find((item) => item.key === tab);
  if (!page) return <Navigate replace to={routePrefix + '/cnc'} />;

  const stages = [
    tr('تصميم CAD', 'CAD design'),
    tr('برمجة CAM', 'CAM programming'),
    tr('تشغيل CNC', 'CNC machining'),
    tr('تجميع وتجربة', 'Assembly & trial'),
  ];
  const molds = [
    [
      tr('غطاء عبوة', 'Bottle cap'),
      tr('مشروع التعبئة', 'Packaging'),
      stages[0],
      tr('قيد المراجعة', 'In review'),
      '2027-01-28',
    ],
    [
      tr('مقبض', 'Handle'),
      tr('أدوات منزلية', 'Housewares'),
      stages[1],
      tr('قيد التنفيذ', 'In progress'),
      '2027-01-20',
    ],
    [
      tr('علبة توصيل', 'Junction box'),
      tr('مشروع الكهرباء', 'Electrical'),
      stages[2],
      tr('قيد التنفيذ', 'In progress'),
      '2027-01-14',
    ],
    [
      tr('صينية', 'Tray'),
      tr('أدوات منزلية', 'Housewares'),
      stages[3],
      tr('بانتظار التجربة', 'Awaiting trial'),
      '2027-01-08',
    ],
  ];
  const inRepair = tr('بالصيانة', 'In repair');
  const repairs = [
    [
      'M-024',
      tr('تآكل الجلبة', 'Bushing wear'),
      tr('جلبة توجيه', 'Guide bushing'),
      inRepair,
      tr('فحص الخلوص بعد التركيب', 'Check clearance after fitting'),
    ],
    [
      'M-018',
      tr('كسر بنش', 'Broken punch'),
      tr('بنش', 'Punch'),
      tr('جاهز للإنتاج', 'Ready for production'),
      tr('اجتاز التجربة', 'Trial passed'),
    ],
  ];
  const states = {
    running: [tr('قيد التشغيل', 'Running'), 'bg-emerald-500'],
    available: [tr('متاحة', 'Available'), 'bg-blue-500'],
    maintenance: [tr('صيانة', 'Maintenance'), 'bg-amber-500'],
  };
  const machines = [
    [
      tr('فريزة CNC', 'CNC mill'),
      'running',
      tr('تفريز تجويف علبة التوصيل', 'Milling junction box cavity'),
    ],
    [tr('مخرطة CNC', 'CNC lathe'), 'available', '—'],
    [
      tr('شرارة كهربائية EDM', 'EDM machine'),
      'maintenance',
      tr('فحص منظومة التبريد', 'Cooling system check'),
    ],
    [
      tr('تجليخ', 'Surface grinder'),
      'running',
      tr('تجليخ جلبة التوجيه', 'Grinding guide bushing'),
    ],
  ] as const;
  const metrics = [
    {
      label: tr('قوالب قيد التصنيع', 'Molds in production'),
      count: molds.length,
      Icon: Factory,
      color: 'text-blue-500',
    },
    {
      label: tr('قوالب قيد الصيانة', 'Molds in repair'),
      count: repairs.filter((row) => row[3] === inRepair).length,
      Icon: Wrench,
      color: 'text-violet-500',
    },
    {
      label: tr('ماكينات شغالة', 'Running machines'),
      count: machines.filter((machine) => machine[1] === 'running').length,
      Icon: Cog,
      color: 'text-emerald-500',
    },
    {
      label: tr('أعطال / انتظار', 'Downtime / waiting'),
      count: machines.filter((machine) => machine[1] === 'maintenance').length,
      Icon: PauseCircle,
      color: 'text-amber-500',
    },
  ];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="ui-page-title">{page.label}</h1>
        <span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200">
          {tr('بيانات توضيحية للمعاينة فقط', 'Sample data · Preview only')}
        </span>
      </div>
      {tab === 'dashboard' && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map(({ label, count, Icon, color }) => (
            <div className="ui-stat-card" key={label}>
              <div className="flex items-center justify-between">
                <strong className="text-3xl">{count}</strong>
                <Icon className={color} aria-hidden />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
                {label}
              </p>
            </div>
          ))}
        </div>
      )}
      {(tab === 'dashboard' || tab === 'manufacturing') && (
        <>
          {tab === 'dashboard' && (
            <h2 className="text-lg font-bold">
              {tr('مراحل تصنيع القوالب', 'Manufacturing progress')}
            </h2>
          )}
          <PreviewTable
            columns={
              isArabic
                ? [
                    'اسم القالب',
                    'العميل / المشروع',
                    'المرحلة',
                    'الحالة',
                    'التسليم المتوقع',
                  ]
                : [
                    'Mold',
                    'Customer / project',
                    'Stage',
                    'Status',
                    'Expected delivery',
                  ]
            }
            rows={molds}
          />
        </>
      )}
      {tab === 'maintenance' && (
        <>
          <PreviewTable
            columns={
              isArabic
                ? [
                    'رقم القالب',
                    'نوع العطل',
                    'القطع المستبدلة',
                    'حالة القالب',
                    'ملاحظات الفني',
                  ]
                : [
                    'Mold ID',
                    'Fault',
                    'Replaced parts',
                    'Status',
                    'Technician notes',
                  ]
            }
            rows={repairs}
          />
          {membership.role !== 'OPERATOR' && (
            <Link
              className="inline-flex items-center gap-2 rounded-xl bg-[#0044AA] px-4 py-3 text-sm font-bold text-white"
              to={routePrefix + '/cnc/maintenance/orders'}
            >
              <ClipboardList size={18} aria-hidden />
              {tr(
                'فتح أوامر الصيانة والفواتير المسجلة',
                'Open maintenance orders & invoices'
              )}
            </Link>
          )}
        </>
      )}
      {tab === 'machines' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {machines.map(([name, state, job]) => (
            <article key={name} className="ui-stat-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-bold">
                  <Cog aria-hidden className="text-blue-500" />
                  {name}
                </h2>
                <span className="flex items-center gap-2 text-sm">
                  <span className={'size-2 rounded-full ' + states[state][1]} />
                  {states[state][0]}
                </span>
              </div>
              <p className="mt-5 border-t border-slate-200 pt-3 text-sm dark:border-slate-700">
                <span className="me-3 text-slate-500 dark:text-slate-300">
                  {tr('العمل الحالي', 'Current job')}
                </span>
                {job}
              </p>
            </article>
          ))}
        </div>
      )}
      {tab === 'tooling' && (
        <PreviewTable
          columns={
            isArabic
              ? ['الصنف', 'الفئة', 'المواصفة', 'الرصيد', 'الوحدة']
              : ['Item', 'Category', 'Specification', 'Stock', 'Unit']
          }
          rows={[
            [
              tr('فولاذ قوالب', 'Mold steel'),
              tr('خامات', 'Raw materials'),
              'P20',
              '240',
              tr('كغ', 'kg'),
            ],
            [
              tr('إلكترودات نحاس', 'Copper electrodes'),
              tr('خامات', 'Raw materials'),
              'Cu-ETP',
              '12',
              tr('قطعة', 'pcs'),
            ],
            [
              tr('بنشات', 'Punches'),
              tr('أجزاء قياسية', 'Standard parts'),
              'Ø 6 mm',
              '24',
              tr('قطعة', 'pcs'),
            ],
            [
              tr('جلب', 'Bushings'),
              tr('أجزاء قياسية', 'Standard parts'),
              'Ø 20 mm',
              '16',
              tr('قطعة', 'pcs'),
            ],
            [
              tr('إندميل', 'End mills'),
              tr('أدوات قطع', 'Cutting tools'),
              'Ø 8 mm',
              '9',
              tr('قطعة', 'pcs'),
            ],
            [
              tr('سكاكين', 'Cutters'),
              tr('أدوات قطع', 'Cutting tools'),
              'Ø 50 mm',
              '3',
              tr('قطعة', 'pcs'),
            ],
            [
              tr('بيكات', 'Inserts'),
              tr('أدوات قطع', 'Cutting tools'),
              'CNMG 12',
              '40',
              tr('قطعة', 'pcs'),
            ],
          ]}
        />
      )}
    </section>
  );
}
