import { displayLocale } from '../../utils/format';
import { machineDisplayName } from '../../utils/machineName';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import { useTenant } from '../../shared/contexts/tenantState';
import { SkeletonShimmer } from '../../shared/components/PageSkeleton';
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
  kind:
    | 'invoice'
    | 'delivery'
    | 'production'
    | 'custody'
    | 'inventory'
    | 'expense'
    | 'employee'
    | 'customer'
    | 'mold_trial';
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
  created_at?: string | null;
}

interface CustomerTransactionActivityRow {
  id: string;
  customer_id: string;
  type: string;
  title: string;
  amount: number | string;
  date: string;
  linked_invoice_id: string | null;
}

interface CustomerNameRow {
  id: string;
  name: string;
}

interface DeliveryNoteActivityRow {
  id: string;
  customer_name: string;
  quantity_kg: number | string;
  quantity_pieces: number | string;
  delivery_date: string;
  created_at: string;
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
  created_at: string;
}

interface CustodyActivityRow {
  id: string;
  customer_name: string;
  material_name: string;
  movement_type: string;
  quantity_kg: number | string;
  movement_date: string;
  created_at: string;
}

interface StockAdjustmentActivityRow {
  id: string;
  product_id: string;
  quantity: number | string;
  notes: string | null;
  created_at: string;
}

interface ProductNameRow {
  id: string | number;
  name: string;
}

interface MaterialStockAdjustmentActivityRow {
  id: string;
  table_name: 'materials' | 'dyes';
  item_name: string;
  quantity: number | string;
  notes: string | null;
  created_at: string;
}

interface EmployeeTransactionActivityRow {
  id: string;
  employee_id: string;
  type: string;
  amount: number | string;
  transaction_date: string;
  note: string | null;
  created_at: string | null;
}

interface EmployeeNameRow {
  id: string;
  full_name: string;
}

interface MoldTrialActivityRow {
  id: string;
  mold_name: string;
  machine_name: string;
  amount: number | string;
  currency: string;
  trial_date: string;
  created_at: string;
}

interface MetricCardProps {
  title: string;
  value: string;
  loading: boolean;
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
): number => rows.reduce((total, row) => total + Number(row[field] ?? 0), 0);

const MetricCard = ({
  title,
  value,
  loading,
  detail,
  icon: Icon,
  onClick,
}: MetricCardProps) => (
  <button
    type="button"
    onClick={onClick}
    className="interactive-card group min-w-0 rounded-xl border border-secondaryLighter bg-surface p-3 text-start shadow-sm transition-colors hover:border-primaryLight dark:border-primary/30 dark:bg-primaryDark"
  >
    <span className="flex items-center justify-between gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondaryLighter/70 text-primary transition-colors group-hover:bg-primaryLight/20 dark:bg-primary dark:text-primaryLight">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 text-end">
        <span className="block text-xs font-medium text-secondary dark:text-secondaryLight">
          {title}
        </span>
        <span className="mt-1 block wrap-break-word text-lg font-black tabular-nums text-primary dark:text-surface">
          {loading ? <SkeletonShimmer className="h-7 w-24" /> : value}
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
  const { t, lang, routePrefix } = useLang();
  const { companyId, appSettings } = useTenant();
  const [metrics, setMetrics] = useState(initialMetrics);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [showAllActivities, setShowAllActivities] = useState(false);

  const {
    data: activities = [],
    isLoading: loadingActivities,
    isError: activityError,
  } = useQuery({
    queryKey: [
      'dashboardActivity',
      companyId,
      lang,
      appSettings.currency_symbol,
    ],
    queryFn: async (): Promise<DashboardActivity[]> => {
      const [
        invoiceResult,
        customerTransactionResult,
        deliveryResult,
        runResult,
        custodyResult,
        stockResult,
        materialStockResult,
        expenseResult,
        employeeResult,
        trialResult,
      ] = await Promise.all([
        supabase
          .from('invoices')
          .select('id, invoice_number, client_name, amount, date, created_at')
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase
          .from('customer_transactions')
          .select(
            'id, customer_id, type, title, amount, date, linked_invoice_id'
          )
          .eq('company_id', companyId)
          .order('date', { ascending: false })
          .limit(8),
        supabase
          .from('delivery_notes')
          .select(
            'id, customer_name, quantity_kg, quantity_pieces, delivery_date, created_at'
          )
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase
          .from('production_runs')
          .select(
            'id, process_type, customer_name, product_name, produced_quantity, input_kg, run_date, created_at'
          )
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase
          .from('customer_material_deposits')
          .select(
            'id, customer_name, material_name, movement_type, quantity_kg, movement_date, created_at'
          )
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase
          .from('product_stock_adjustments')
          .select('id, product_id, quantity, notes, created_at')
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase
          .from('inventory_stock_adjustments')
          .select('id, table_name, item_name, quantity, notes, created_at')
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase
          .from('expenses')
          .select('id, title, amount, date')
          .eq('company_id', companyId)
          .order('date', { ascending: false })
          .limit(8),
        supabase
          .from('employee_transactions')
          .select(
            'id, employee_id, type, amount, transaction_date, note, created_at'
          )
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase
          .from('mold_trials')
          .select(
            'id, mold_name, machine_name, amount, currency, trial_date, created_at'
          )
          .eq('company_id', companyId)
          .order('created_at', { ascending: false })
          .limit(8),
      ]);

      const activityFailure = [
        invoiceResult,
        customerTransactionResult,
        deliveryResult,
        runResult,
        custodyResult,
        stockResult,
        materialStockResult,
        expenseResult,
        employeeResult,
        trialResult,
      ].find((result) => result.error);
      if (activityFailure) throw activityFailure.error;

      const invoices = (invoiceResult.data ?? []) as unknown as InvoiceRow[];
      const customerTransactions = (customerTransactionResult.data ??
        []) as unknown as CustomerTransactionActivityRow[];
      const deliveries = (deliveryResult.data ??
        []) as unknown as DeliveryNoteActivityRow[];
      const runs = (runResult.data ?? []) as unknown as ProductionActivityRow[];
      const custody = (custodyResult.data ??
        []) as unknown as CustodyActivityRow[];
      const adjustments = (stockResult.data ??
        []) as unknown as StockAdjustmentActivityRow[];
      const materialAdjustments = (materialStockResult.data ??
        []) as unknown as MaterialStockAdjustmentActivityRow[];
      const expenses = (expenseResult.data ??
        []) as unknown as ExpenseActivityRow[];
      const transactions = (employeeResult.data ??
        []) as unknown as EmployeeTransactionActivityRow[];
      const trials = (trialResult.data ??
        []) as unknown as MoldTrialActivityRow[];
      const employeeIds = [
        ...new Set(transactions.map((row) => row.employee_id)),
      ];
      const customerIds = [
        ...new Set(customerTransactions.map((row) => row.customer_id)),
      ];
      const productIds = [...new Set(adjustments.map((row) => row.product_id))];
      const [employeeNamesResult, customerNamesResult, productNamesResult] =
        await Promise.all([
          employeeIds.length
            ? supabase
                .from('employees')
                .select('id, full_name')
                .eq('company_id', companyId)
                .in('id', employeeIds)
            : Promise.resolve({ data: [], error: null }),
          customerIds.length
            ? supabase
                .from('customers')
                .select('id, name')
                .eq('company_id', companyId)
                .in('id', customerIds)
            : Promise.resolve({ data: [], error: null }),
          productIds.length
            ? supabase
                .from('products')
                .select('id, name')
                .eq('company_id', companyId)
                .in('id', productIds)
            : Promise.resolve({ data: [], error: null }),
        ]);
      const employeeNames = (employeeNamesResult.data ??
        []) as unknown as EmployeeNameRow[];
      const customerNames = (customerNamesResult.data ??
        []) as unknown as CustomerNameRow[];
      const productNames = (productNamesResult.data ??
        []) as unknown as ProductNameRow[];
      const employeeNameById = new Map(
        employeeNames.map((employee) => [employee.id, employee.full_name])
      );
      const customerNameById = new Map(
        customerNames.map((customer) => [customer.id, customer.name])
      );
      const productNameById = new Map(
        productNames.map((product) => [String(product.id), product.name])
      );

      const activities: DashboardActivity[] = [
        ...invoices.map((invoice) => ({
          id: `invoice-${invoice.id}`,
          kind: 'invoice' as const,
          title: `${t('dashboard.activity_invoice')} #${invoice.invoice_number}`,
          description: `${invoice.client_name || t('common.none')} · ${formatMoney(invoice.amount, appSettings.currency_symbol, lang)}`,
          date: invoice.created_at || invoice.date,
          sortDate: invoice.created_at || invoice.date,
        })),
        ...deliveries.map((note) => ({
          id: `delivery-${note.id}`,
          kind: 'delivery' as const,
          title: t('dashboard.activity_delivery'),
          description: `${note.customer_name} · ${formatQuantity(note.quantity_pieces, lang)} ${t('dashboard.units.pieces')} · ${formatQuantity(note.quantity_kg, lang)} ${t('dashboard.units.kg')}`,
          date: note.created_at || note.delivery_date,
          sortDate: note.created_at || note.delivery_date,
        })),
        ...runs.map((run) => ({
          id: `run-${run.id}`,
          kind: 'production' as const,
          title: t('dashboard.activity_production'),
          description: `${run.product_name} · ${formatQuantity(run.produced_quantity, lang)} ${t('dashboard.units.pieces')} · ${formatQuantity(run.input_kg, lang)} ${t('dashboard.units.kg')}`,
          date: run.created_at || run.run_date,
          sortDate: run.created_at || run.run_date,
        })),
        ...custody.map((movement) => ({
          id: `custody-${movement.id}`,
          kind: 'custody' as const,
          title: t(`dashboard.activity_custody_${movement.movement_type}`),
          description: `${movement.customer_name} · ${movement.material_name} · ${formatQuantity(movement.quantity_kg, lang)} ${t('dashboard.units.kg')}`,
          date: movement.created_at || movement.movement_date,
          sortDate: movement.created_at || movement.movement_date,
        })),
        ...adjustments.map((adjustment) => ({
          id: `stock-${adjustment.id}`,
          kind: 'inventory' as const,
          title: t(
            Number(adjustment.quantity) < 0
              ? 'dashboard.activity_stock_withdrawal'
              : 'dashboard.activity_stock_supply'
          ),
          description: `${productNameById.get(adjustment.product_id) || t('common.none')} · ${formatQuantity(Math.abs(Number(adjustment.quantity)), lang)} ${t('dashboard.units.pieces')} · ${adjustment.notes || t('dashboard.activity_stock_adjustment')}`,
          date: adjustment.created_at,
          sortDate: adjustment.created_at,
        })),
        ...materialAdjustments.map((adjustment) => ({
          id: `material-stock-${adjustment.id}`,
          kind: 'inventory' as const,
          title: t(
            Number(adjustment.quantity) < 0
              ? 'dashboard.activity_stock_withdrawal'
              : 'dashboard.activity_stock_supply'
          ),
          description: `${adjustment.item_name} · ${formatQuantity(Math.abs(Number(adjustment.quantity)), lang)} ${t('dashboard.units.kg')} · ${adjustment.notes || t('dashboard.activity_stock_adjustment')}`,
          date: adjustment.created_at,
          sortDate: adjustment.created_at,
        })),
        ...expenses.map((expense) => ({
          id: `expense-${expense.id}`,
          kind: 'expense' as const,
          title: expense.title,
          description: `${t('dashboard.activity_expense')} · ${formatMoney(expense.amount, appSettings.currency_symbol, lang)}`,
          date: expense.date,
          sortDate: expense.date,
        })),
        ...transactions.map((transaction) => ({
          id: `employee-${transaction.id}`,
          kind: 'employee' as const,
          title: t(`dashboard.activity_employee_${transaction.type}`),
          description: `${employeeNameById.get(transaction.employee_id) || t('common.none')} · ${formatMoney(transaction.amount, appSettings.currency_symbol, lang)}${transaction.note ? ` · ${transaction.note}` : ''}`,
          date: transaction.created_at || transaction.transaction_date,
          sortDate: transaction.created_at || transaction.transaction_date,
        })),
        ...customerTransactions
          .filter(
            (transaction) =>
              transaction.type !== 'purchase' || !transaction.linked_invoice_id
          )
          .map((transaction) => ({
            id: `customer-${transaction.id}`,
            kind: 'customer' as const,
            title: t('dashboard.activity_customer_transaction'),
            description: `${customerNameById.get(transaction.customer_id) || t('common.none')} · ${transaction.title} · ${formatMoney(Math.abs(Number(transaction.amount)), appSettings.currency_symbol, lang)}`,
            date: transaction.date,
            sortDate: transaction.date,
          })),
        ...trials.map((trial) => ({
          id: `mold-trial-${trial.id}`,
          kind: 'mold_trial' as const,
          title: t('dashboard.activity_mold_trial'),
          description: `${trial.mold_name} · ${machineDisplayName(trial.machine_name)} · ${formatMoney(trial.amount, trial.currency, lang)}`,
          date: trial.created_at || trial.trial_date,
          sortDate: trial.created_at || trial.trial_date,
        })),
      ];

      return activities
        .sort(
          (left, right) =>
            new Date(right.sortDate).getTime() -
            new Date(left.sortDate).getTime()
        )
        .slice(0, 8);
    },
  });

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
      ] = await Promise.all([
        supabase.from('products').select('stock').eq('company_id', companyId),
        supabase.from('materials').select('amount').eq('company_id', companyId),
        supabase
          .from('customers')
          .select('balance')
          .eq('company_id', companyId),
        supabase.from('invoices').select('amount').eq('company_id', companyId),
        supabase.from('expenses').select('amount').eq('company_id', companyId),
        supabase.from('molds').select('status').eq('company_id', companyId),
      ]);

      const queryError = [
        productsResult.error,
        materialsResult.error,
        customersResult.error,
        invoicesResult.error,
        expensesResult.error,
        moldsResult.error,
      ].find((error) => error !== null);

      if (!active) return;
      if (queryError) {
        setLoadError(true);
        setLoading(false);
        return;
      }

      const products = (productsResult.data ??
        []) as unknown as NumericValueRow[];
      const materials = (materialsResult.data ??
        []) as unknown as NumericValueRow[];
      const customers = (customersResult.data ??
        []) as unknown as NumericValueRow[];
      const invoices = (invoicesResult.data ??
        []) as unknown as NumericValueRow[];
      const expenses = (expensesResult.data ??
        []) as unknown as NumericValueRow[];
      const molds = (moldsResult.data ?? []) as unknown as MoldStatusRow[];
      setMetrics({
        finishedGoods: sumField(products, 'stock'),
        rawMaterials: sumField(materials, 'amount'),
        receivables: customers.reduce(
          (total, customer) =>
            total + Math.max(Number(customer.balance ?? 0), 0),
          0
        ),
        sales: sumField(invoices, 'amount'),
        expenses: sumField(expenses, 'amount'),
        activeMolds: molds.filter((mold) => mold.status === 'ready').length,
      });

      setLoading(false);
    };

    void loadDashboard().catch(() => {
      if (!active) return;
      setLoadError(true);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [appSettings.currency_symbol, companyId, lang, t]);

  const formatDate = (value: string) => {
    if (!value) return '—';
    const parsedDate = value.includes('T')
      ? new Date(value)
      : new Date(`${value}T00:00:00`);
    if (Number.isNaN(parsedDate.getTime())) return value;
    return new Intl.DateTimeFormat(displayLocale(lang === 'ar'), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      ...(value.includes('T')
        ? { hour: 'numeric' as const, minute: '2-digit' as const }
        : {}),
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
    {
      key: 'finishedGoods',
      title: t('dashboard.metrics.finished_goods'),
      detail: t('dashboard.units.pieces'),
      icon: FaBox,
      path: 'inventory',
    },
    {
      key: 'rawMaterials',
      title: t('dashboard.metrics.raw_materials'),
      detail: t('dashboard.units.kg'),
      icon: FaCubes,
      path: 'inventory',
    },
    {
      key: 'receivables',
      title: t('dashboard.metrics.receivables'),
      detail: appSettings.currency_symbol,
      icon: FaUsers,
      path: 'customers',
      isMoney: true,
    },
    {
      key: 'sales',
      title: t('dashboard.metrics.sales'),
      detail: appSettings.currency_symbol,
      icon: FaClipboardList,
      path: 'invoices',
      isMoney: true,
    },
    {
      key: 'expenses',
      title: t('dashboard.metrics.expenses'),
      detail: appSettings.currency_symbol,
      icon: FaMoneyBill,
      path: 'expenses',
      isMoney: true,
    },
    {
      key: 'activeMolds',
      title: t('dashboard.metrics.active_molds'),
      detail: t('dashboard.units.templates'),
      icon: FaCubes,
      path: 'Molds',
    },
  ];

  return (
    <div className="min-h-screen bg-transparent p-4 font-cairo transition-colors sm:p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="hidden md:block">
            <h1 className="text-2xl font-black text-primary dark:text-surface">
              {t('nav.dashboard')}
            </h1>
            <p className="mt-1 text-sm text-secondary dark:text-secondaryLight">
              {t('dashboard.live_summary')}
            </p>
          </div>
          {loading && <SkeletonShimmer className="h-4 w-20" />}
        </header>

        {loadError ? (
          <div
            className="rounded-xl border border-error/30 bg-error/5 p-5 text-sm font-medium text-error"
            role="alert"
          >
            {t('dashboard.load_error')}
          </div>
        ) : (
          <section
            aria-label={t('dashboard.metrics_title')}
            className="grid grid-cols-2 gap-2.5"
          >
            {metricCards.slice(0, 4).map((card) => (
              <MetricCard
                key={card.key}
                title={card.title}
                value={
                  card.isMoney
                    ? formatMoney(
                        metrics[card.key],
                        appSettings.currency_symbol,
                        lang
                      )
                    : formatNumber(metrics[card.key], lang)
                }
                loading={loading}
                detail={card.detail}
                icon={card.icon}
                onClick={() => navigate(`${routePrefix}/${card.path}`)}
              />
            ))}
          </section>
        )}

        <section className="overflow-hidden rounded-xl border border-secondaryLighter bg-surface shadow-sm dark:border-primary/30 dark:bg-primaryDark">
          <div className="flex items-center justify-between border-b border-secondaryLighter px-4 py-3 dark:border-primary/30 sm:px-5">
            <h2 className="font-bold text-primary dark:text-surface">
              {t('dashboard.recent_activity')}
            </h2>
            {activities.length > 5 && (
              <button
                type="button"
                onClick={() => setShowAllActivities((shown) => !shown)}
                className="min-h-8 rounded-lg px-2 text-xs font-bold text-[#0044AA] hover:bg-blue-50"
              >
                {showAllActivities
                  ? lang === 'en'
                    ? 'Collapse'
                    : 'طي'
                  : lang === 'en'
                    ? 'Show more'
                    : 'عرض المزيد'}
              </button>
            )}
          </div>
          {loadError || activityError ? (
            <p className="p-5 text-sm text-secondary dark:text-secondaryLight">
              {t('dashboard.load_error')}
            </p>
          ) : loadingActivities ? (
            <div role="status" aria-busy="true" className="space-y-4 p-5">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="space-y-2">
                  <SkeletonShimmer className="h-4 w-2/5" />
                  <SkeletonShimmer className="h-3 w-4/5" />
                </div>
              ))}
            </div>
          ) : activities.length === 0 ? (
            <p className="p-5 text-sm text-secondary dark:text-secondaryLight">
              {t('dashboard.no_activity')}
            </p>
          ) : (
            <ul className="divide-y divide-secondaryLighter/70 dark:divide-primary/30">
              {activities
                .slice(0, showAllActivities ? undefined : 5)
                .map((activity) => (
                  <li
                    key={activity.id}
                    className="flex items-start justify-between gap-3 px-3 py-2.5 sm:px-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-primary dark:text-surface">
                        {activity.title}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-secondary dark:text-secondaryLight">
                        {activity.description}
                      </p>
                    </div>
                    <time
                      className="shrink-0 text-xs tabular-nums text-secondary dark:text-secondaryLight"
                      dateTime={activity.date}
                    >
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
  return new Intl.NumberFormat(displayLocale(locale === 'ar'), {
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
