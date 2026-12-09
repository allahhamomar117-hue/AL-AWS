import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { IconType } from 'react-icons';
import {
  FaBox,
  FaClipboardList,
  FaCubes,
  FaMoneyBill,
  FaUsers,
} from 'react-icons/fa';
import { useLang } from '../../shared/hooks/useLang';
import { useTenant } from '../../shared/contexts/TenantContext';
import { supabase } from '../../utils/supabaseClient';

interface DashboardMetrics {
  finishedGoods: number;
  rawMaterials: number;
  receivables: number;
  sales: number;
  expenses: number;
  activeMolds: number;
}

interface DashboardActivity {
  id: string;
  kind: 'invoice' | 'production' | 'expense';
  title: string;
  description: string;
  date: string;
  sortDate: string;
}

interface NumericValueRow {
  stock?: number | string | null;
  amount?: number | string | null;
  balance?: number | string | null;
}

interface MoldStatusRow {
  status: string | null;
}

interface InvoiceRow {
  id: string;
  invoice_number: string | number;
  client_name: string | null;
  amount: number | string | null;
  date: string;
}

interface ExpenseActivityRow {
  id: string;
  title: string;
  amount: number | string | null;
  date: string;
}

interface ProductionActivityRow {
  id: string;
  process_type: string;
  customer_name: string | null;
  product_name: string;
  produced_quantity: number | string;
  input_kg: number | string;
  run_date: string;
}

interface MetricCardProps {
  title: string;
  value: string;
  detail: string;
  icon: IconType;
  onClick: () => void;
}

const initialMetrics: DashboardMetrics = {
  finishedGoods: 0,
  rawMaterials: 0,
  receivables: 0,
  sales: 0,
  expenses: 0,
  activeMolds: 0,
};

const sumField = (
  rows: NumericValueRow[],
  field: keyof NumericValueRow
): number =>
  rows.reduce((total, row) => total + Number(row[field] ?? 0), 0);

const MetricCard = ({
  title,
  value,
  detail,
  icon: Icon,
  onClick,
}: MetricCardProps) => (
  <button
    type="button"
    onClick={onClick}
    className="group min-w-0 rounded-xl border border-secondaryLighter bg-surface p-4 text-start shadow-sm transition hover:-translate-y-0.5 hover:border-primaryLight hover:shadow-md dark:border-primary/30 dark:bg-primaryDark"
  >
    <span className="flex items-center justify-between gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondaryLighter/70 text-primary transition-colors group-hover:bg-primaryLight/20 dark:bg-primary dark:text-primaryLight">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 text-end">
        <span className="block text-xs font-medium text-secondary dark:text-secondaryLight">
          {title}
        </span>
        <span className="mt-1 block wrap-break-word text-xl font-black tabular-nums text-primary dark:text-surface sm:text-2xl">
          {value}
        </span>
      </span>
    </span>
    <span className="mt-3 block text-xs text-secondary dark:text-secondaryLight">
      {detail}
    </span>
  </button>
);

const DashboardContent = () => {
  const navigate = useNavigate();
  const { t, lang } = useLang();
  const { companyId, appSettings } = useTenant();
  const [metrics, setMetrics] = useState(initialMetrics);
  const [activities, setActivities] = useState<DashboardActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;

    const loadDashboard = async () => {
      setLoading(true);
      setLoadError(false);

      const [
        productsResult,
        materialsResult,
        customersResult,
        invoicesResult,
        expensesResult,
        moldsResult,
        recentInvoicesResult,
        recentRunsResult,
        recentExpensesResult,
      ] = await Promise.all([
        supabase
          .from('products')
          .select('stock')
          .eq('company_id', companyId),
        supabase
          .from('materials')
          .select('amount')
          .eq('company_id', companyId),
        supabase
          .from('customers')
          .select('balance')
          .eq('company_id', companyId),
        supabase
          .from('invoices')
          .select('amount')
          .eq('company_id', companyId),
        supabase
          .from('expenses')
          .select('amount')
          .eq('company_id', companyId),
        supabase
          .from('molds')
          .select('status')
          .eq('company_id', companyId),
        supabase
          .from('invoices')
          .select('id, invoice_number, client_name, amount, date')
          .eq('company_id', companyId)
          .order('date', { ascending: false })
          .limit(6),
        supabase
          .from('production_runs')
          .select(
            'id, process_type, customer_name, product_name, produced_quantity, input_kg, run_date'
          )
          .eq('company_id', companyId)
          .order('run_date', { ascending: false })
          .limit(6),
        supabase
          .from('expenses')
          .select('id, title, amount, date')
          .eq('company_id', companyId)
          .order('date', { ascending: false })
          .limit(6),
      ]);

      const queryError = [
        productsResult.error,
        materialsResult.error,
        customersResult.error,
        invoicesResult.error,
        expensesResult.error,
        moldsResult.error,
        recentInvoicesResult.error,
        recentRunsResult.error,
        recentExpensesResult.error,
      ].find((error) => error !== null);

      if (!active) return;
      if (queryError) {
        setLoadError(true);
        setLoading(false);
        return;
      }

      const products = (productsResult.data ?? []) as unknown as NumericValueRow[];
      const materials = (materialsResult.data ?? []) as unknown as NumericValueRow[];
      const customers = (customersResult.data ?? []) as unknown as NumericValueRow[];
      const invoices = (invoicesResult.data ?? []) as unknown as NumericValueRow[];
      const expenses = (expensesResult.data ?? []) as unknown as NumericValueRow[];
      const molds = (moldsResult.data ?? []) as unknown as MoldStatusRow[];
      const recentInvoices = (recentInvoicesResult.data ?? []) as unknown as InvoiceRow[];
      const recentRuns = (recentRunsResult.data ?? []) as unknown as ProductionActivityRow[];
      const recentExpenses = (recentExpensesResult.data ?? []) as unknown as ExpenseActivityRow[];

      setMetrics({
        finishedGoods: sumField(products, 'stock'),
        rawMaterials: sumField(materials, 'amount'),
        receivables: customers.reduce(
          (total, customer) => total + Math.max(Number(customer.balance ?? 0), 0),
          0
        ),
        sales: sumField(invoices, 'amount'),
        expenses: sumField(expenses, 'amount'),
        activeMolds: molds.filter((mold) => mold.status === 'ready').length,
      });

      const invoiceActivities: DashboardActivity[] = recentInvoices.map((invoice) => ({
        id: `invoice-${invoice.id}`,
        kind: 'invoice',
        title: `${t('dashboard.activity_invoice')} #${invoice.invoice_number}`,
        description: `${invoice.client_name || t('common.none')} · ${formatMoney(invoice.amount, appSettings.currency_symbol, lang)}`,
        date: invoice.date,
        sortDate: invoice.date,
      }));
      const productionActivities: DashboardActivity[] = recentRuns.map((run) => ({
        id: `run-${run.id}`,
        kind: 'production',
        title: t('dashboard.activity_production'),
        description: `${run.product_name} · ${formatQuantity(run.produced_quantity, lang)} ${t('dashboard.units.pieces')} · ${formatQuantity(run.input_kg, lang)} ${t('dashboard.units.kg')}`,
        date: run.run_date,
        sortDate: run.run_date,
      }));
      const expenseActivities: DashboardActivity[] = recentExpenses.map((expense) => ({
        id: `expense-${expense.id}`,
        kind: 'expense',
        title: expense.title,
        description: `${t('dashboard.activity_expense')} · ${formatMoney(expense.amount, appSettings.currency_symbol, lang)}`,
        date: expense.date,
        sortDate: expense.date,
      }));

      setActivities(
        [...invoiceActivities, ...productionActivities, ...expenseActivities]
          .sort((left, right) => right.sortDate.localeCompare(left.sortDate))
          .slice(0, 6)
      );
      setLoading(false);
    };

    void loadDashboard();
    return () => {
      active = false;
    };
  }, [appSettings.currency_symbol, companyId, lang, t]);

  const formatDate = (value: string) => {
    const parsedDate = new Date(`${value}T00:00:00`);
    if (Number.isNaN(parsedDate.getTime())) return value;
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar' : 'en', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(parsedDate);
  };

  const metricCards: Array<{
    key: keyof DashboardMetrics;
    title: string;
    detail: string;
    icon: IconType;
    path: string;
    isMoney?: boolean;
  }> = [
    { key: 'finishedGoods', title: t('dashboard.metrics.finished_goods'), detail: t('dashboard.units.pieces'), icon: FaBox, path: 'inventory' },
    { key: 'rawMaterials', title: t('dashboard.metrics.raw_materials'), detail: t('dashboard.units.kg'), icon: FaCubes, path: 'inventory' },
    { key: 'receivables', title: t('dashboard.metrics.receivables'), detail: appSettings.currency_symbol, icon: FaUsers, path: 'customers', isMoney: true },
    { key: 'sales', title: t('dashboard.metrics.sales'), detail: appSettings.currency_symbol, icon: FaClipboardList, path: 'invoices', isMoney: true },
    { key: 'expenses', title: t('dashboard.metrics.expenses'), detail: appSettings.currency_symbol, icon: FaMoneyBill, path: 'expenses', isMoney: true },
    { key: 'activeMolds', title: t('dashboard.metrics.active_molds'), detail: t('dashboard.units.templates'), icon: FaCubes, path: 'Molds' },
  ];

  return (
    <div className="min-h-screen bg-background p-4 font-cairo transition-colors sm:p-6 dark:bg-primary">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-primary dark:text-surface">
              {t('nav.dashboard')}
            </h1>
            <p className="mt-1 text-sm text-secondary dark:text-secondaryLight">
              {t('dashboard.live_summary')}
            </p>
          </div>
          {loading && (
            <span className="text-sm text-secondary dark:text-secondaryLight">
              {t('common.loading')}
            </span>
          )}
        </header>

        {loadError ? (
          <div className="rounded-xl border border-error/30 bg-error/5 p-5 text-sm font-medium text-error" role="alert">
            {t('dashboard.load_error')}
          </div>
        ) : (
          <section aria-label={t('dashboard.metrics_title')} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {metricCards.map((card) => (
              <MetricCard
                key={card.key}
                title={card.title}
                value={loading ? '...' : card.isMoney
                  ? formatMoney(metrics[card.key], appSettings.currency_symbol, lang)
                  : formatNumber(metrics[card.key], lang)}
                detail={card.detail}
                icon={card.icon}
                onClick={() => navigate(`/${lang}/${card.path}`)}
              />
            ))}
          </section>
        )}

        <section className="overflow-hidden rounded-xl border border-secondaryLighter bg-surface shadow-sm dark:border-primary/30 dark:bg-primaryDark">
          <div className="border-b border-secondaryLighter px-4 py-4 dark:border-primary/30 sm:px-5">
            <h2 className="font-bold text-primary dark:text-surface">
              {t('dashboard.recent_activity')}
            </h2>
          </div>
          {loadError ? (
            <p className="p-5 text-sm text-secondary dark:text-secondaryLight">{t('dashboard.load_error')}</p>
          ) : loading ? (
            <p className="p-5 text-sm text-secondary dark:text-secondaryLight">{t('common.loading')}</p>
          ) : activities.length === 0 ? (
            <p className="p-5 text-sm text-secondary dark:text-secondaryLight">{t('dashboard.no_activity')}</p>
          ) : (
            <ul className="divide-y divide-secondaryLighter/70 dark:divide-primary/30">
              {activities.map((activity) => (
                <li key={activity.id} className="flex items-start justify-between gap-4 px-4 py-4 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-primary dark:text-surface">{activity.title}</p>
                    <p className="mt-1 text-xs leading-5 text-secondary dark:text-secondaryLight">{activity.description}</p>
                  </div>
                  <time className="shrink-0 text-xs tabular-nums text-secondary dark:text-secondaryLight" dateTime={activity.date}>
                    {formatDate(activity.date)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar' : 'en', {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatMoney(
  value: number | string | null,
  currencySymbol: string,
  locale: string
): string {
  return `${formatNumber(Number(value ?? 0), locale)} ${currencySymbol}`;
}

function formatQuantity(value: number | string, locale: string): string {
  return formatNumber(Number(value), locale);
}

export default DashboardContent;
