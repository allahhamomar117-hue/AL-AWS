import { useState, useEffect } from 'react';
import PageSkeleton from '../../shared/components/PageSkeleton';
import { supabase } from '../../utils/supabaseClient'; // استدعاء العميل الموحد والآمن
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/TenantContext';
import PrintLayout from '../../components/print/PrintLayout';
import PrintButton from '../../components/ui/PrintButton';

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
  const { t } = useLang();
  const { appSettings, company, invoiceSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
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

          let todaySum = 0,
            todayTxtCount = 0;
          let monthSum = 0,
            monthTxtCount = 0;
          let yearSum = 0,
            yearTxtCount = 0;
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
      title: t('statistics.today'),
      amount: `${stats.todayAmount.toLocaleString()} ${currencySymbol}`,
      color: 'blue',
      desc: t('statistics.payments_count', { count: stats.todayCount }),
    },
    {
      title: t('statistics.month'),
      amount: `${stats.monthAmount.toLocaleString()} ${currencySymbol}`,
      color: 'orange',
      desc: t('statistics.payments_count', { count: stats.monthCount }),
    },
    {
      title: t('statistics.year'),
      amount: `${stats.yearAmount.toLocaleString()} ${currencySymbol}`,
      color: 'green',
      desc: t('statistics.payments_count', { count: stats.yearCount }),
    },
    {
      title: t('statistics.total'),
      amount: `${stats.totalAmount.toLocaleString()} ${currencySymbol}`,
      color: 'primary',
      desc: t('statistics.all_recorded', { count: stats.totalCount }),
    },
  ];

  const getCardStyle = (color: string) => {
    switch (color) {
      case 'blue':
        return {
          bg: 'bg-blue-500/10',
          text: 'text-blue-500',
          border: 'border-blue-500/20',
        };
      case 'orange':
        return {
          bg: 'bg-orange-500/10',
          text: 'text-orange-500',
          border: 'border-orange-500/20',
        };
      case 'green':
        return {
          bg: 'bg-green-500/10',
          text: 'text-green-500',
          border: 'border-green-500/20',
        };
      default:
        return {
          bg: 'bg-primary/10',
          text: 'text-primary',
          border: 'border-primary/20',
        };
    }
  };

  if (loading) {
    return <PageSkeleton variant="page" />;
  }

  return (
    <>
      <div className="no-print min-h-screen bg-transparent font-cairo dark:bg-transparent">
        <div className="mx-auto max-w-7xl space-y-5 px-4 py-5">
          {/* Header */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="mb-1 text-2xl font-black text-primary dark:text-surface">
                {t('statistics.title')}
              </h1>
              <p className="text-sm text-secondary dark:text-secondaryLight">
                {t('statistics.subtitle')}
              </p>
            </div>

            <PrintButton>{t('statistics.export')}</PrintButton>
          </div>

          {/* Hero Card */}
          <div className="rounded-2xl bg-linear-to-br from-primary to-primary/80 p-4 text-white shadow-lg sm:p-5">
            <div className="relative z-10">
              <p className="mb-2 text-sm text-white/75">
                {t('statistics.total_expenses')}
              </p>
              <h2 className="mb-3 wrap-break-word text-2xl font-black sm:text-3xl">
                {stats.totalAmount.toLocaleString()} {currencySymbol}
              </h2>
              <div className="flex flex-wrap gap-2">
                <div className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold">
                  {t('statistics.payments_listed', { count: payments.length })}
                </div>
                <div className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold">
                  {t('statistics.live_updated')}
                </div>
              </div>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statsCards.map((card, index) => {
              const style = getCardStyle(card.color);
              return (
                <div
                  key={index}
                  className={`rounded-xl border ${style.border} bg-surface p-4 transition-shadow duration-300 hover:shadow-lg dark:bg-primaryDark`}
                >
                  <div>
                    <div
                      className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${style.bg} ${style.text} text-xs font-black`}
                    >
                      {currencySymbol}
                    </div>
                    <p className="mb-1 text-sm text-secondary">{card.title}</p>
                    <h3 className="mb-1 wrap-break-word text-xl font-black text-primary dark:text-surface">
                      {card.amount}
                    </h3>
                    <p className="text-xs text-secondary">{card.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Main Content */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
            {/* Chart */}
            <div className="rounded-2xl border border-secondaryLighter bg-surface p-4 dark:border-primary/30 dark:bg-primaryDark sm:p-5 xl:col-span-2">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="mb-1 text-lg font-black text-primary dark:text-surface">
                    {t('statistics.distribution')}
                  </h2>
                  <p className="text-secondary text-sm">
                    {t('statistics.distribution_sub')}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button className="h-9 cursor-pointer rounded-lg bg-primary px-3 text-sm font-bold text-white">
                    {t('statistics.periodic')}
                  </button>
                </div>
              </div>

              <div className="flex h-56 items-end justify-between gap-2 sm:h-72 sm:gap-4">
                {[40, 70, 55, 90, 60, 80, 50].map((height, index) => (
                  <div
                    key={index}
                    className="flex-1 flex flex-col items-center gap-3 h-full justify-end"
                  >
                    <div
                      className="w-full rounded-t-xl bg-linear-to-t from-primary to-primary/50 transition-opacity duration-300 hover:opacity-80"
                      style={{ height: `${height}%` }}
                    ></div>
                    <span className="text-xs text-secondary font-bold">
                      {
                        (
                          t('statistics.weekdays', {
                            returnObjects: true,
                          }) as string[]
                        )[index]
                      }
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Payments */}
            <div className="rounded-2xl border border-secondaryLighter bg-surface p-4 dark:border-primary/30 dark:bg-primaryDark sm:p-5">
              <div className="mb-4">
                <h2 className="mb-1 text-lg font-black text-primary dark:text-surface">
                  {t('statistics.recent')}
                </h2>
                <p className="text-secondary text-sm">
                  {t('statistics.recent_sub')}
                </p>
              </div>

              <div className="space-y-3">
                {recentPayments.length === 0 ? (
                  <p className="text-center text-sm text-secondary py-10">
                    {t('statistics.no_records')}
                  </p>
                ) : (
                  recentPayments.map((payment, index) => (
                    <div
                      key={index}
                      className="rounded-xl border border-secondaryLighter p-3 transition-colors duration-300 hover:bg-background dark:border-primary/20 dark:hover:bg-primary/30"
                    >
                      <div className="flex items-start justify-between mb-3 gap-3">
                        <div className="min-w-0">
                          <h3 className="mb-1 text-sm font-black text-primary dark:text-surface">
                            {payment.title}
                          </h3>
                          <p className="text-xs text-secondary">
                            {payment.date}
                          </p>
                        </div>
                        <span className="whitespace-nowrap rounded-lg bg-primary/10 px-2 py-1 text-xs font-bold text-primary">
                          {payment.category}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <p className="text-sm text-secondary">
                          {t('statistics.payment_value')}
                        </p>
                        <h4 className="wrap-break-word text-sm font-black text-primary dark:text-surface">
                          {payment.amount} {currencySymbol}
                        </h4>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      <PrintLayout
        title="تقرير المصروفات والإحصائيات"
        companyName={company?.name || 'AL AWS'}
        logoUrl={company?.logo_url || appSettings.logo_url}
        address={invoiceSettings.address}
        phone={invoiceSettings.phone}
        date={new Date().toLocaleDateString()}
        className="print-only"
      >
        <div className="mb-5 grid grid-cols-2 gap-3">
          {[
            ['مصروفات اليوم', stats.todayAmount, stats.todayCount],
            ['مصروفات الشهر', stats.monthAmount, stats.monthCount],
            ['مصروفات السنة', stats.yearAmount, stats.yearCount],
            ['إجمالي المصروفات', stats.totalAmount, stats.totalCount],
          ].map(([label, amount, count]) => (
            <div key={label} className="rounded-md border border-slate-200 p-3">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1 font-black">
                {Number(amount).toLocaleString()} {currencySymbol}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {Number(count)} حركة
              </p>
            </div>
          ))}
        </div>
        <table className="print-zebra w-full border-collapse text-right text-xs">
          <thead>
            <tr>
              <th className="border border-slate-300 p-2">التاريخ</th>
              <th className="border border-slate-300 p-2">التصنيف</th>
              <th className="border border-slate-300 p-2">البيان</th>
              <th className="border border-slate-300 p-2">المبلغ</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((payment) => (
              <tr key={payment.id}>
                <td className="border border-slate-200 p-2">{payment.date}</td>
                <td className="border border-slate-200 p-2">
                  {payment.initial}
                </td>
                <td className="border border-slate-200 p-2">{payment.title}</td>
                <td className="border border-slate-200 p-2 text-left font-mono">
                  {Number(payment.amount).toLocaleString()} {currencySymbol}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </PrintLayout>
    </>
  );
}

export default Statistics;
