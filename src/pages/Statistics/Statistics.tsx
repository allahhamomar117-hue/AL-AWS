import { displayLocale, formatNumber } from '../../utils/format';
import { useState, useEffect } from 'react';
import {
  Activity,
  CalendarDays,
  Clock3,
  ReceiptText,
  Tags,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import PageSkeleton, { LoadError } from '../../shared/components/PageSkeleton';
import {
  PAGE_CARD_CLASS,
  PAGE_CONTENT_CLASS,
  PAGE_SHELL_CLASS,
} from '../../shared/components/PageDesignSystem';
import { supabase } from '../../utils/supabaseClient'; // استدعاء العميل الموحد والآمن
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/tenantState';
import PrintLayout from '../../components/print/PrintLayout';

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

type ChartRange = 'monthly' | 'daily';

interface ChartPoint {
  label: string;
  amount: number;
}

interface PeriodToggleProps {
  value: ChartRange;
  onChange: (value: ChartRange) => void;
  monthlyLabel: string;
  dailyLabel: string;
}

function PeriodToggle({
  value,
  onChange,
  monthlyLabel,
  dailyLabel,
}: PeriodToggleProps) {
  return (
    <div
      aria-label={`${monthlyLabel} / ${dailyLabel}`}
      className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-1"
    >
      {(['monthly', 'daily'] as const).map((range) => (
        <button
          key={range}
          type="button"
          onClick={() => onChange(range)}
          aria-pressed={value === range}
          className={`min-h-8 rounded-md px-2.5 text-xs font-semibold transition-colors ${
            value === range
              ? 'bg-white text-[#0044AA] shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {range === 'monthly' ? monthlyLabel : dailyLabel}
        </button>
      ))}
    </div>
  );
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildChartData(
  expenses: DBExpense[],
  range: ChartRange,
  locale: string
): ChartPoint[] {
  const today = new Date();
  const totals = new Map<string, number>();

  expenses.forEach((expense) => {
    if (!expense.date) return;
    const key = expense.date.slice(0, range === 'monthly' ? 7 : 10);
    totals.set(key, (totals.get(key) ?? 0) + Number(expense.amount));
  });

  if (range === 'monthly') {
    return Array.from({ length: 12 }, (_, index) => {
      const monthDate = new Date(
        today.getFullYear(),
        today.getMonth() - 11 + index,
        1
      );
      const key = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
      return {
        label: new Intl.DateTimeFormat(locale, { month: 'short' }).format(
          monthDate
        ),
        amount: totals.get(key) ?? 0,
      };
    });
  }

  return Array.from({ length: 14 }, (_, index) => {
    const day = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - 13 + index
    );
    return {
      label: new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
      }).format(day),
      amount: totals.get(dateKey(day)) ?? 0,
    };
  });
}

function Statistics() {
  const { t, isArabic, tr } = useLang();
  const { appSettings, companyId } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [payments, setPayments] = useState<DBExpense[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [expenseRange, setExpenseRange] = useState<ChartRange>('monthly');
  const [flowRange, setFlowRange] = useState<ChartRange>('daily');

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
    const request = new AbortController();
    const fetchStatsData = async () => {
      setLoading(true);
      try {
        // جلب البيانات المالية بالكامل
        const { data, error } = await supabase
          .from('expenses')
          .select('*')
          .eq('company_id', companyId)
          .order('date', { ascending: false })
          .abortSignal(request.signal);
        if (request.signal.aborted) return;
        if (error) throw error;

        if (!error && data) {
          const rawExpenses: DBExpense[] = data;
          setPayments(rawExpenses);

          // الحصول على تدوينات التواريخ للمقارنة الديناميكية
          const now = new Date();
          const todayStr = dateKey(now);
          const currentMonth = todayStr.substring(0, 7);
          const currentYear = String(now.getFullYear());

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
            if (item.date?.startsWith(currentMonth)) {
              monthSum += itemAmount;
              monthTxtCount++;
            }
            // حسابات السنة
            if (item.date?.startsWith(currentYear)) {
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
          const latestFive = rawExpenses.slice(0, 5).map((p) => ({
            title: p.title,
            category: p.type,
            amount: formatNumber(Number(p.amount ?? 0)),
            date: p.date,
          }));
          setRecentPayments(latestFive);
        }
      } catch {
        if (request.signal.aborted) return;
        setLoadError(true);
      }
      setLoading(false);
    };

    void fetchStatsData();
    return () => request.abort();
  }, [companyId]);

  const categoryTotals = new Map<string, { amount: number; count: number }>();
  payments.forEach((payment) => {
    const category = payment.type || t('common.none');
    const current = categoryTotals.get(category) ?? { amount: 0, count: 0 };
    categoryTotals.set(category, {
      amount: current.amount + Number(payment.amount),
      count: current.count + 1,
    });
  });
  const topCategory = [...categoryTotals.entries()].sort(
    (first, second) => second[1].amount - first[1].amount
  )[0];
  const chartLocale = displayLocale(isArabic);
  const expenseChartData = buildChartData(payments, expenseRange, chartLocale);
  const flowChartData = buildChartData(payments, flowRange, chartLocale);
  const statsCards = [
    {
      title: t('statistics.total_expenses'),
      amount: stats.totalAmount,
      description: t('statistics.payments_count', { count: stats.totalCount }),
      Icon: ReceiptText,
      color: 'text-[#0044AA] bg-[#0044AA]/[0.07]',
    },
    {
      title: t('statistics.month'),
      amount: stats.monthAmount,
      description: t('statistics.payments_count', { count: stats.monthCount }),
      Icon: CalendarDays,
      color: 'text-slate-600 bg-slate-100',
    },
    {
      title: t('statistics.today'),
      amount: stats.todayAmount,
      description: t('statistics.payments_count', { count: stats.todayCount }),
      Icon: Clock3,
      color: 'text-[#0044AA] bg-[#0044AA]/[0.07]',
    },
    {
      title: t('statistics.expense_category'),
      amount: topCategory?.[1].amount ?? 0,
      description: topCategory
        ? `${topCategory[0]} · ${t('statistics.operations_count', { count: topCategory[1].count })}`
        : t('statistics.no_records'),
      Icon: Tags,
      color: 'text-amber-700 bg-amber-50',
    },
  ];

  if (loadError) return <LoadError />;
  if (loading) {
    return <PageSkeleton variant="page" />;
  }

  return (
    <>
      <div className={`no-print ${PAGE_SHELL_CLASS}`}>
        <div className={PAGE_CONTENT_CLASS}>
          <header className="hidden md:block">
            <h1 className="text-xl font-bold text-slate-900">
              {t('statistics.title')}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {t('statistics.subtitle')}
            </p>
          </header>

          <section
            aria-label={t('statistics.title')}
            className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 lg:grid-cols-4"
          >
            {statsCards.map(({ title, amount, description, Icon, color }) => (
              <article key={title} className={`${PAGE_CARD_CLASS} min-w-0`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="wrap-anywhere text-xs font-semibold text-slate-600 sm:text-sm">
                    {title}
                  </p>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${color}`}
                  >
                    <Icon aria-hidden="true" size={16} />
                  </span>
                </div>
                <p className="wrap-break-word text-base font-bold text-slate-900 sm:text-lg">
                  <bdi dir="ltr">
                    {formatNumber(amount)} {currencySymbol}
                  </bdi>
                </p>
                <p className="mt-1 wrap-anywhere text-xs text-slate-600">
                  {description}
                </p>
              </article>
            ))}
          </section>

          <section className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-2">
            <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900">
                    {t('statistics.distribution')}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {t('statistics.distribution_sub')}
                  </p>
                </div>
                <PeriodToggle
                  value={expenseRange}
                  onChange={setExpenseRange}
                  monthlyLabel={t('statistics.monthly')}
                  dailyLabel={t('statistics.daily')}
                />
              </div>
              <div className="h-60 min-w-0 w-full sm:h-64">
                <div dir="ltr" className="h-full w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={expenseChartData}
                      margin={{ top: 12, right: 24, left: 16, bottom: 8 }}
                    >
                      <CartesianGrid
                        vertical={false}
                        stroke="#E2E8F0"
                        strokeDasharray="3 4"
                      />
                      <XAxis
                        reversed={isArabic}
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickMargin={10}
                        interval="preserveStartEnd"
                        minTickGap={12}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickFormatter={(value: number) =>
                          new Intl.NumberFormat(chartLocale, {
                            notation: 'compact',
                            maximumFractionDigits: 1,
                          }).format(value)
                        }
                        width={72}
                        orientation={isArabic ? 'right' : 'left'}
                        tickMargin={10}
                        allowDataOverflow={false}
                      />
                      <Tooltip
                        cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                        formatter={(value) => [
                          `${formatNumber(Number(value))} ${currencySymbol}`,
                          t('common.amount'),
                        ]}
                        contentStyle={{
                          borderRadius: 10,
                          borderColor: '#E2E8F0',
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="amount"
                        name={t('statistics.total_expenses')}
                        stroke="#0044AA"
                        strokeWidth={2.5}
                        dot={{
                          r: 3,
                          fill: '#FFFFFF',
                          stroke: '#0044AA',
                          strokeWidth: 2,
                        }}
                        activeDot={{ r: 5, strokeWidth: 0 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </article>

            <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900">
                    {t('statistics.flow')}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {t('statistics.flow_sub')}
                  </p>
                </div>
                <PeriodToggle
                  value={flowRange}
                  onChange={setFlowRange}
                  monthlyLabel={t('statistics.monthly')}
                  dailyLabel={t('statistics.daily')}
                />
              </div>
              <div className="h-60 min-w-0 w-full sm:h-64">
                <div dir="ltr" className="h-full w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={flowChartData}
                      margin={{ top: 12, right: 24, left: 16, bottom: 8 }}
                    >
                      <defs>
                        <linearGradient
                          id="flowAreaGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#B7791F"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="95%"
                            stopColor="#B7791F"
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        vertical={false}
                        stroke="#E2E8F0"
                        strokeDasharray="3 4"
                      />
                      <XAxis
                        reversed={isArabic}
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickMargin={10}
                        interval="preserveStartEnd"
                        minTickGap={12}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        tickFormatter={(value: number) =>
                          new Intl.NumberFormat(chartLocale, {
                            notation: 'compact',
                            maximumFractionDigits: 1,
                          }).format(value)
                        }
                        width={72}
                        orientation={isArabic ? 'right' : 'left'}
                        tickMargin={10}
                        allowDataOverflow={false}
                      />
                      <Tooltip
                        cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                        formatter={(value) => [
                          `${formatNumber(Number(value))} ${currencySymbol}`,
                          t('common.amount'),
                        ]}
                        contentStyle={{
                          borderRadius: 10,
                          borderColor: '#E2E8F0',
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="amount"
                        name={t('statistics.flow')}
                        stroke="#B7791F"
                        strokeWidth={2.5}
                        fill="url(#flowAreaGradient)"
                        activeDot={{
                          r: 4,
                          fill: '#B7791F',
                          stroke: '#FFFFFF',
                          strokeWidth: 2,
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </article>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-4">
            <div className="mb-2">
              <h2 className="text-base font-bold text-slate-900">
                {t('statistics.recent')}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {t('statistics.recent_sub')}
              </p>
            </div>
            {recentPayments.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                {t('statistics.no_records')}
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentPayments.map((payment, index) => (
                  <div
                    key={`${payment.date}-${payment.title}-${index}`}
                    className="flex min-w-0 items-center gap-3 py-3"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      <Activity aria-hidden="true" size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        dir="auto"
                        className="truncate text-sm font-semibold text-slate-800"
                      >
                        {payment.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {payment.date} · {payment.category}
                      </p>
                    </div>
                    <p className="shrink-0 text-end text-sm font-bold text-slate-900">
                      {payment.amount} {currencySymbol}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
      <PrintLayout
        title={tr('تقرير المصروفات والإحصائيات', 'Expenses and statistics report')}
        date={new Date().toLocaleDateString(displayLocale(isArabic))}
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
                {formatNumber(Number(amount))} {currencySymbol}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {Number(count)} حركة
              </p>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto print:overflow-visible">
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
                  <td className="border border-slate-200 p-2">
                    {payment.date}
                  </td>
                  <td className="border border-slate-200 p-2">
                    {payment.initial}
                  </td>
                  <td className="border border-slate-200 p-2">
                    {payment.title}
                  </td>
                  <td className="border border-slate-200 p-2 text-left font-mono">
                    {formatNumber(Number(payment.amount))} {currencySymbol}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrintLayout>
    </>
  );
}

export default Statistics;
