import React from 'react';
import { LuCircleCheck, LuTriangleAlert, LuTruck, LuChevronLeft } from 'react-icons/lu';
import { FaBox, FaMoneyBill, FaUsers, FaClipboardList, FaCubes } from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';

// --- Types ---
interface StatCardProps {
  title: string;
  subtitle: string;
  icon: React.ElementType;
  path?: string;
  currentLang: string;
}

interface ActivityItemProps {
  title: string;
  description: string;
  time: string;
  icon: React.ElementType;
  iconBgColor: string;
  iconColor: string;
}

interface InventoryItemProps {
  name: string;
  percentage: number;
}

// --- Helpers (COLOR LOGIC) ---
const getInventoryColor = (percentage: number) => {
  if (percentage >= 75) return { text: "text-success", bar: "bg-success" };
  if (percentage >= 40) return { text: "text-secondary", bar: "bg-secondary" };
  return { text: "text-error", bar: "bg-error" };
};

// --- Components ---
const StatCard: React.FC<StatCardProps> = ({
  title,
  subtitle,
  icon: Icon,
  path,
  currentLang,
}) => {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => path && navigate(`/${currentLang}/${path}`)}
      className="
        bg-surface dark:bg-primaryDark 
        p-5 rounded-2xl shadow-sm border border-secondaryLighter/60
        flex items-center gap-4 text-right 
        cursor-pointer group relative overflow-hidden
        transition-all duration-300
        hover:shadow-md hover:-translate-y-1
        hover:border-primaryLight/40 dark:hover:border-primary/60
        active:scale-[0.98]
      "
    >
      <div className="bg-secondaryLighter/60 dark:bg-primary p-3 rounded-xl transition-all duration-300 group-hover:bg-primaryLight/20 group-hover:scale-110">
        <Icon className="w-6 h-6 text-primary dark:text-primaryLight" />
      </div>
      <div>
        <h4 className="font-bold text-primary dark:text-surface text-base transition-colors group-hover:text-primaryLight">
          {title}
        </h4>
        <p className="text-xs text-secondary dark:text-secondaryLight mt-0.5">
          {subtitle}
        </p>
      </div>
    </div>
  );
};

const InventoryItem: React.FC<InventoryItemProps> = ({ name, percentage }) => {
  const color = getInventoryColor(percentage);
  return (
    <div className="mb-5 last:mb-2">
      <div className="flex justify-between text-sm mb-1.5">
        <span className="font-semibold text-primary dark:text-surface">{name}</span>
        <span className={`font-bold ${color.text}`}>{percentage}%</span>
      </div>
      <div className="w-full h-2.5 bg-secondaryLighter dark:bg-primary/50 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color.bar} transition-all duration-700 ease-out`} style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
};

const ActivityRow: React.FC<ActivityItemProps> = ({ title, description, time, icon: Icon, iconBgColor, iconColor }) => (
  <div className="flex items-start gap-4 group p-3 rounded-xl transition-all duration-200 hover:bg-secondaryLighter/30 dark:hover:bg-primary/30">
    <div className={`${iconBgColor} ${iconColor} p-2.5 rounded-xl shrink-0 transition-all duration-300 group-hover:scale-110`}>
      <Icon className="w-5 h-5" />
    </div>
    <div className="flex-1 min-w-0">
      <div className="flex justify-between items-center gap-2 mb-1">
        <h5 className="font-bold text-primary dark:text-surface text-sm md:text-base truncate">{title}</h5>
        <span className="text-xs text-secondary dark:text-secondaryLight shrink-0">{time}</span>
      </div>
      <p className="text-secondary dark:text-secondaryLight text-xs md:text-sm leading-relaxed">{description}</p>
    </div>
  </div>
);

const DashboardContent: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // 🌍 جلب اللغة الحالية لتضمينها في الملاحة عند كبس الكروت
  const segments = location.pathname.split('/').filter(Boolean);
  const currentLang = ['ar', 'en'].includes(segments[0]) ? segments[0] : 'ar';

  return (
    <div className="min-h-screen bg-background dark:bg-primary p-4 md:p-6 font-cairo transition-colors duration-300" dir="rtl">
      
      {/* Top Welcome & Summary Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        
        {/* Modernized Molds Header Card */}
        <div 
          onClick={() => navigate(`/${currentLang}/molds`)}
          className="
            lg:col-span-3 bg-surface dark:bg-primaryDark rounded-2xl p-6 shadow-sm 
            border border-secondaryLighter/80 flex flex-row justify-between items-center 
            cursor-pointer group overflow-hidden relative
            transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5
            hover:border-primaryLight/40
          "
        >
          <div className="absolute -right-10 -bottom-10 text-secondaryLighter dark:text-primary opacity-10 pointer-events-none transition-transform duration-500 group-hover:scale-125">
            <FaCubes className="w-40 h-40" />
          </div>

          <div className="flex items-center gap-5 relative z-10">
            <div className="bg-primaryLight/10 dark:bg-primary p-4 rounded-xl transition-all duration-300 group-hover:bg-primaryLight/20 group-hover:scale-105">
              <FaCubes className="w-10 h-10 text-primary dark:text-primaryLight" />
            </div>
            <div>
              <h3 className="text-secondary dark:text-secondaryLight text-sm font-medium mb-1">
                إجمالي قوالب المصنع المتوفرة
              </h3>
              <div className="text-4xl md:text-5xl font-black text-primary dark:text-primaryLight tracking-tight">
                14 <span className="text-sm font-normal text-secondary">قالب نشط</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 text-primary dark:text-primaryLight text-sm font-bold bg-secondaryLighter dark:bg-primary px-4 py-2 rounded-xl transition-all group-hover:bg-primaryLight group-hover:text-primaryDarker">
            <span>عرض القوالب</span>
            <LuChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          </div>
        </div>
      </div>

      {/* Main Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard title="المستودع" subtitle="إدارة المواد الخام" icon={FaBox} path="inventory" currentLang={currentLang} />
        <StatCard title="المدفوعات" subtitle="تتبع التدفقات" icon={FaMoneyBill} path="expenses" currentLang={currentLang} />
        <StatCard title="العملاء" subtitle="إدارة بيانات العملاء" icon={FaUsers} path="customers" currentLang={currentLang} />
        <StatCard title="الفواتير" subtitle="إصدار ومراجعة" icon={FaClipboardList} path="invoices" currentLang={currentLang} />
      </div>

      {/* Analytics & Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-surface dark:bg-primaryDark rounded-2xl p-6 shadow-sm border border-secondaryLighter/60 hover:shadow-md transition-all duration-300">
          <div className="flex justify-between items-center mb-6 pb-2 border-b border-secondaryLighter/40">
            <h3 className="font-bold text-lg md:text-xl text-primary dark:text-surface">آخر النشاطات في المعمل</h3>
            <button className="text-xs md:text-sm text-primary dark:text-primaryLight cursor-pointer font-bold hover:underline transition-all">عرض الكل</button>
          </div>
          <div className="space-y-4">
            <ActivityRow title="استلام شحنة إيثيلين" description="تم تفريغ 25 طن في المخزن رقم 4 تحت إشراف قسم الجودة." time="منذ ساعتين" icon={LuTruck} iconBgColor="bg-primaryLight/15" iconColor="text-primary dark:text-primaryLight" />
            <ActivityRow title="تنبيه صيانة دقيق" description="ارتفاع مؤشر حرارة الماكينة 03 تجاوز الحد المسموح، يرجى الفحص." time="منذ 5 ساعات" icon={LuTriangleAlert} iconBgColor="bg-error/10" iconColor="text-error" />
          </div>
        </div>

        <div className="bg-surface dark:bg-primaryDark rounded-2xl p-6 shadow-sm border border-secondaryLighter/60 flex flex-col hover:shadow-md transition-all duration-300">
          <div className="flex items-center gap-2.5 mb-6 pb-3 border-b border-secondaryLighter/40">
            <LuCircleCheck className="w-5 h-5 text-success" />
            <h3 className="font-bold text-lg text-primary dark:text-surface">المخزون الإستراتيجي</h3>
          </div>
          <div className="flex-1">
            <InventoryItem name="بولي إيثيلين (خام)" percentage={78} />
            <InventoryItem name="بولي بروبيلين (خام)" percentage={42} />
            <InventoryItem name="صبغات ومواد تلوين" percentage={32} />
          </div>
          <button 
            onClick={() => navigate(`/${currentLang}/inventory`)}
            className="w-full mt-6 py-3 text-sm border border-secondaryLighter rounded-xl font-bold text-primary dark:text-primaryLight transition-all duration-200 hover:bg-primary dark:hover:bg-primaryLight hover:text-surface dark:hover:text-primaryDarker shadow-sm cursor-pointer"
          >
            إدارة المخزون الكامل
          </button>
        </div>
      </div>
    </div>
  );
};

export default DashboardContent;