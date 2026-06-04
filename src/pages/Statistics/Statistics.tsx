import { useState, useEffect } from 'react';
import { supabase } from '../../utils/supabaseClient'; // استدعاء العميل الموحد والآمن

// --- Interfaces ---
interface DBExpense {
  id: string;
  date: string;
  title: string;
  amount: number;
  type: string;
  initial: string;
  color?: string;
}

interface RecentPaymentItem {
  title: string;
  category: string;
  amount: string;
  date: string;
}

function Statistics() {
  const [payments, setPayments] = useState<DBExpense[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // إحصائيات الكروت الأربعة
  const [stats, setStats] = useState({
    todayAmount: 0,
    todayCount: 0,
    monthAmount: 0,
    monthCount: 0,
    yearAmount: 0,
    yearCount: 0,
    totalAmount: 0,
    totalCount: 0,
  });

  const [recentPayments, setRecentPayments] = useState<RecentPaymentItem[]>([]);

  useEffect(() => {
    const fetchStatsData = async () => {
      setLoading(true);
      try {
        // جلب البيانات المالية بالكامل
        const { data, error } = await supabase
          .from('expenses')
          .select('*')
          .order('date', { ascending: false });

        if (!error && data) {
          const rawExpenses: DBExpense[] = data;
          setPayments(rawExpenses);

          // الحصول على تدوينات التواريخ للمقارنة الديناميكية
          const todayStr = new Date().toISOString().split('T')[0];
          const currentMonth = new Date().toISOString().substring(0, 7); // YYYY-MM
          const currentYear = new Date().getFullYear().toString(); // YYYY

          let todaySum = 0, todayTxtCount = 0;
          let monthSum = 0, monthTxtCount = 0;
          let yearSum = 0, yearTxtCount = 0;
          let totalSum = 0;

          rawExpenses.forEach((item) => {
            const itemAmount = Number(item.amount);
            totalSum += itemAmount;

            // حسابات اليوم
            if (item.date === todayStr) {
              todaySum += itemAmount;
              todayTxtCount++;
            }
            // حسابات الشهر
            if (item.date.startsWith(currentMonth)) {
              monthSum += itemAmount;
              monthTxtCount++;
            }
            // حسابات السنة
            if (item.date.startsWith(currentYear)) {
              yearSum += itemAmount;
              yearTxtCount++;
            }
          });

          setStats({
            todayAmount: todaySum,
            todayCount: todayTxtCount,
            monthAmount: monthSum,
            monthCount: monthTxtCount,
            yearAmount: yearSum,
            yearCount: yearTxtCount,
            totalAmount: totalSum,
            totalCount: rawExpenses.length,
          });

          // صياغة آخر 4 عمليات دفع مسجلة بديناميكية
          const topFour = rawExpenses.slice(0, 4).map((p) => ({
            title: p.title,
            category: p.type, 
            amount: p.amount.toLocaleString(),
            date: p.date,
          }));
          setRecentPayments(topFour);
        }
      } catch {
        // إدارة صامتة ونظيفة للأخطاء لبيئة الإنتاج
      }
      setLoading(false);
    };

    fetchStatsData();
  }, []);

  const statsCards = [
    {
      title: 'مصروفات اليوم',
      amount: `$${stats.todayAmount.toLocaleString()}`,
      color: 'blue',
      desc: `${stats.todayCount} عمليات دفع`,
    },
    {
      title: 'مصروفات الشهر',
      amount: `$${stats.monthAmount.toLocaleString()}`,
      color: 'orange',
      desc: `${stats.monthCount} عمليات دفع`,
    },
    {
      title: 'مصروفات السنة',
      amount: `$${stats.yearAmount.toLocaleString()}`,
      color: 'green',
      desc: `${stats.yearCount} عمليات دفع`,
    },
    {
      title: 'إجمالي المدفوعات',
      amount: `$${stats.totalAmount.toLocaleString()}`,
      color: 'primary',
      desc: `كل العمليات المسجلة (${stats.totalCount})`,
    },
  ];

  const getCardStyle = (color: string) => {
    switch (color) {
      case 'blue':
        return { bg: 'bg-blue-500/10', text: 'text-blue-500', border: 'border-blue-500/20' };
      case 'orange':
        return { bg: 'bg-orange-500/10', text: 'text-orange-500', border: 'border-orange-500/20' };
      case 'green':
        return { bg: 'bg-green-500/10', text: 'text-green-500', border: 'border-green-500/20' };
      default:
        return { bg: 'bg-primary/10', text: 'text-primary', border: 'border-primary/20' };
    }
  };

  if (loading) {
    return (
      <div className="text-center p-20 font-cairo text-primary dark:text-surface">
        جاري معالجة البيانات وتحليل الإحصائيات الحية للمعمل...
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-background dark:bg-primary p-4 sm:p-6 lg:p-8 font-cairo">
      {/* Header */}
      <div className="mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-primary dark:text-surface mb-2">
            الإحصائيات المالية
          </h1>
          <p className="text-secondary dark:text-secondaryLight text-sm sm:text-base">
            تحليل شامل وديناميكي لجميع المصروفات والدفعات الموثقة داخل المعمل الصناعي.
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-lg active:scale-95"
        >
          تصدير التقرير الحالي
        </button>
      </div>

      {/* Hero Card */}
      <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary to-primary/80 p-6 sm:p-8 mb-8 text-white shadow-2xl">
        <div className="absolute top-0 left-0 w-72 h-72 bg-white/10 rounded-full blur-3xl"></div>
        <div className="relative z-10">
          <p className="text-white/70 text-sm mb-3">إجمالي المصروفات الحالية بالكامل</p>
          <h2 className="text-4xl sm:text-6xl font-black mb-4">
            ${stats.totalAmount.toLocaleString()}
          </h2>
          <div className="flex flex-wrap gap-3">
            <div className="px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm text-sm font-bold">
              {payments.length} عمليات دفع مدرجة
            </div>
            <div className="px-4 py-2 rounded-xl bg-white/10 backdrop-blur-sm text-sm font-bold">
              محدث حياً من السيرفر الآمن
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
        {statsCards.map((card, index) => {
          const style = getCardStyle(card.color);
          return (
            <div
              key={index}
              className={`relative overflow-hidden rounded-3xl border ${style.border} bg-surface dark:bg-primaryDark p-5 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 group`}
            >
              <div className={`absolute top-0 left-0 w-32 h-32 ${style.bg} rounded-full blur-3xl group-hover:scale-150 transition-all duration-700`}></div>
              <div className="relative z-10">
                <div className={`w-14 h-14 rounded-2xl ${style.bg} ${style.text} flex items-center justify-center text-xl font-black mb-5`}>
                  $
                </div>
                <p className="text-secondary text-sm mb-2">{card.title}</p>
                <h3 className="text-2xl sm:text-3xl font-black text-primary dark:text-surface mb-2">
                  {card.amount}
                </h3>
                <p className="text-xs text-secondary">{card.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="xl:col-span-2 rounded-[2rem] bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-primary/30 p-6">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-2xl font-black text-primary dark:text-surface mb-1">
                تحليل وتوزيع المصروفات
              </h2>
              <p className="text-secondary text-sm">مخطط تناسبي بياني تقريبي للعمليات</p>
            </div>
            <div className="flex gap-2">
              <button className="px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold">
                تتبع دوري
              </button>
            </div>
          </div>

          <div className="h-[320px] flex items-end justify-between gap-4">
            {[40, 70, 55, 90, 60, 80, 50].map((height, index) => (
              <div key={index} className="flex-1 flex flex-col items-center gap-3">
                <div
                  className="w-full rounded-t-3xl bg-gradient-to-t from-primary to-primary/50 hover:opacity-80 transition-all duration-300"
                  style={{ height: `${height}%` }}
                ></div>
                <span className="text-xs text-secondary font-bold">
                  {['س', 'أ', 'ث', 'ر', 'خ', 'ج', 'ح'][index]}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Payments */}
        <div className="rounded-[2rem] bg-surface dark:bg-primaryDark border border-secondaryLighter dark:border-primary/30 p-6">
          <div className="mb-6">
            <h2 className="text-2xl font-black text-primary dark:text-surface mb-1">
              آخر العمليات المضافة
            </h2>
            <p className="text-secondary text-sm">أحدث 4 عمليات دفع سُجلت مؤخراً</p>
          </div>

          <div className="space-y-4">
            {recentPayments.length === 0 ? (
              <p className="text-center text-sm text-secondary py-10">لا توجد عمليات مسجلة حتى الآن.</p>
            ) : (
              recentPayments.map((payment, index) => (
                <div
                  key={index}
                  className="rounded-2xl border border-secondaryLighter dark:border-primary/20 p-4 hover:bg-background dark:hover:bg-primary/30 transition-all duration-300"
                >
                  <div className="flex items-start justify-between mb-3 gap-3">
                    <div>
                      <h3 className="font-black text-primary dark:text-surface mb-1 text-sm sm:text-base">
                        {payment.title}
                      </h3>
                      <p className="text-xs text-secondary">{payment.date}</p>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-primary/10 text-primary text-xs font-bold whitespace-nowrap">
                      {payment.category}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-sm text-secondary">قيمة الدفعة</p>
                    <h4 className="font-black text-base sm:text-lg text-primary dark:text-surface">
                      ${payment.amount}
                    </h4>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Statistics;