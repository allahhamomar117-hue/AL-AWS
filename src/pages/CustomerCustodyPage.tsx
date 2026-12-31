import { normalizeEnglishNumerals, formatNumber } from '../utils/format';
import { machineDisplayName } from '../utils/machineName';
import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  LuArrowDownToLine,
  LuArrowUpFromLine,
  LuClipboardList,
  LuFactory,
} from 'react-icons/lu';
import { useTenant } from '../shared/contexts/tenantState';
import { SkeletonShimmer } from '../shared/components/PageSkeleton';
import {
  PAGE_CARD_CLASS,
  PAGE_CONTENT_CLASS,
  PAGE_HISTORY_ACTION_CLASS,
  PAGE_SHELL_CLASS,
  PageActionBar,
} from '../shared/components/PageDesignSystem';
import CustomerSelect from '../shared/components/CustomerSelect';
import OtherMaterialDeposits from './Inventory/OtherMaterialDeposits';
import { supabase } from '../utils/supabaseClient';
import { formatDocumentNumber } from './Invoices/invoiceNumber';
import { useLang } from '../shared/hooks/useLang';

type DepositMovementType = 'received' | 'consumed' | 'returned';
type ProductionProcess =
  | 'own_stock'
  | 'customer_material'
  | 'factory_material_for_client';

interface DepositMovement {
  id: string;
  customer_name: string;
  material_name: string;
  movement_type: DepositMovementType;
  quantity_kg: number;
  movement_date: string;
}

interface ProductionRun {
  id: string;
  process_type: ProductionProcess;
  customer_name: string | null;
  material_name: string;
  input_kg: number;
  product_name: string;
  produced_quantity: number;
  delivered_quantity: number;
  machine_name: string;
  machine_hours: number;
  machine_charge: number;
  material_cost: number;
  run_date: string;
}

interface DeliveryNote {
  id: string;
  document_number: number;
  customer_name: string;
  product_name: string;
  production_run_id: string | null;
  batch_number: number;
  quantity_kg: number;
  quantity_pieces: number;
  driver_name: string;
  vehicle_number: string;
  delivery_date: string;
}

interface MaterialStock {
  id: string | number;
  name: string;
  amount: number;
  unit: string;
}

interface ProductStock {
  id: string | number;
  name: string;
  stock: number;
}

interface CustomerOption {
  name: string;
}

interface MachineOption {
  id: string;
  name: string;
}

interface DepositBalance {
  customerName: string;
  materialName: string;
  received: number;
  consumed: number;
  returned: number;
  remaining: number;
}

type CustomerCustodyPageProps = {
  custodyOnly?: boolean;
};

const TODAY = new Date().toISOString().slice(0, 10);
const CustomerCustodyPage = ({
  custodyOnly = false,
}: CustomerCustodyPageProps) => {
  const { tr } = useLang();
  const queryClient = useQueryClient();
  const {
    companyId,
    membership,
    appSettings,
    isDemoGuest,
    isDemoInteractive,
    notifyDemoBlocked,
  } = useTenant();
  const operator = membership.role === 'OPERATOR';
  const customAccess = operator && membership.permissions !== undefined;
  const showFinance =
    !operator || membership.permissions?.can_view_finance === true;
  const processLabels: Record<ProductionProcess, string> = operator
    ? {
        own_stock: tr('إنتاج المعمل', 'Factory production'),
        customer_material: tr(
          'تشغيل للغير بمواد الزبون',
          'Customer-material production'
        ),
        factory_material_for_client: tr(
          'تشغيل للغير بمواد المعمل',
          'Factory-material production for customer'
        ),
      }
    : {
        own_stock: tr(
          'إنتاج خاص للمعمل (مواد المعمل ← مخزون المعمل للبيع)',
          'Factory production (factory material → saleable stock)'
        ),
        customer_material: tr(
          'دق للغير بمواد الزبون (أجرة مكنة فقط)',
          'Customer-material production (machine charge only)'
        ),
        factory_material_for_client: tr(
          'دق للغير بمواد من المعمل (شراء مواد + أجرة دق)',
          'Customer production with factory material'
        ),
      };
  const currencySymbol = appSettings.currency_symbol || '$';
  const [movements, setMovements] = useState<DepositMovement[]>([]);
  const [runs, setRuns] = useState<ProductionRun[]>([]);
  const [deliveryNotes, setDeliveryNotes] = useState<DeliveryNote[]>([]);
  const [materials, setMaterials] = useState<MaterialStock[]>([]);
  const [products, setProducts] = useState<ProductStock[]>([]);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [machines, setMachines] = useState<MachineOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'run' | 'custody' | 'history'>(
    custodyOnly ? 'custody' : 'run'
  );
  const [expandedCustomer, setExpandedCustomer] = useState<string | null>(null);
  const [runSearch, setRunSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const [depositCustomer, setDepositCustomer] = useState('');
  const [depositMaterial, setDepositMaterial] = useState('');
  const [depositKg, setDepositKg] = useState('');
  const [depositDate, setDepositDate] = useState(TODAY);
  const [depositNotes, setDepositNotes] = useState('');

  const [returnTarget, setReturnTarget] = useState<DepositBalance | null>(null);
  const [returnKg, setReturnKg] = useState('');
  const [returnDate, setReturnDate] = useState(TODAY);
  const [returnNotes, setReturnNotes] = useState('');

  const [consumeTarget, setConsumeTarget] = useState<DepositBalance | null>(null);
  const [consumeKg, setConsumeKg] = useState('');
  const [consumeDate, setConsumeDate] = useState(TODAY);
  const [consumeNotes, setConsumeNotes] = useState('');

  const [runMaterial, setRunMaterial] = useState('');
  const [inputKg, setInputKg] = useState('');
  const [productName, setProductName] = useState('');
  const [producedQuantity, setProducedQuantity] = useState('');
  const [machineId, setMachineId] = useState('');
  const [runDate, setRunDate] = useState(TODAY);
  const [runNotes, setRunNotes] = useState('');

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      const [
        movementResult,
        runResult,
        materialResult,
        productResult,
        customerResult,
        deliveryResult,
        machineResult,
      ] = await Promise.all([
        supabase
          .from(operator ? 'operator_customer_material_deposits' : 'customer_material_deposits')
          .select(
            'id, customer_name, material_name, movement_type, quantity_kg, movement_date'
          )
          .eq('company_id', companyId)
          .order('movement_date', { ascending: false }),
        supabase
          .from(
            customAccess && custodyOnly
              ? 'operator_customer_runs'
              : operator ? 'operator_production_runs' : 'production_runs'
          )
          .select(
            !showFinance || (operator && custodyOnly)
              ? 'id, process_type, customer_name, material_name, input_kg, product_name, produced_quantity, delivered_quantity, machine_name, machine_hours, run_date'
              : 'id, process_type, customer_name, material_name, input_kg, product_name, produced_quantity, delivered_quantity, machine_name, machine_hours, run_date, machine_charge, material_cost'
          )
          .eq('company_id', companyId)
          .order('run_date', { ascending: false }),
        supabase
          .from(operator ? 'operator_materials' : 'materials')
          .select('id, name, amount, unit')
          .eq('company_id', companyId)
          .order('name'),
        supabase
          .from(operator ? 'operator_products' : 'products')
          .select('id, name, stock')
          .eq('company_id', companyId)
          .order('name'),
        supabase
          .from(operator ? 'operator_customers' : 'customers')
          .select('name')
          .eq('company_id', companyId)
          .order('name'),
        supabase
          .from(
            customAccess
              ? 'operator_custody_deliveries'
              : operator ? 'operator_delivery_notes' : 'delivery_notes'
          )
          .select(
            'id, document_number, customer_name, product_name, production_run_id, batch_number, quantity_kg, quantity_pieces, driver_name, vehicle_number, delivery_date'
          )
          .eq('company_id', companyId)
          .order('delivery_date', { ascending: false }),
        supabase
          .from(operator ? 'operator_machines' : 'machines')
          .select('id, name')
          .eq('company_id', companyId)
          .order('name'),
      ]);
      if (!active) return;
      const loadError =
        movementResult.error ??
        runResult.error ??
        materialResult.error ??
        productResult.error ??
        customerResult.error ??
        deliveryResult.error ??
        machineResult.error;
      if (loadError) setError(loadError.message);
      setMovements((movementResult.data ?? []) as unknown as DepositMovement[]);
      setRuns((runResult.data ?? []) as unknown as ProductionRun[]);
      setMaterials((materialResult.data ?? []) as unknown as MaterialStock[]);
      setProducts((productResult.data ?? []) as unknown as ProductStock[]);
      setCustomers((customerResult.data ?? []) as unknown as CustomerOption[]);
      setDeliveryNotes(
        (deliveryResult.data ?? []) as unknown as DeliveryNote[]
      );
      setMachines((machineResult.data ?? []) as unknown as MachineOption[]);
      setLoading(false);
    };
    void loadData();
    return () => {
      active = false;
    };
  }, [companyId, refreshKey, operator, showFinance, custodyOnly, customAccess]);

  const balanceMap = new Map<string, DepositBalance>();
  for (const movement of movements) {
    const key = `${movement.customer_name}\u0000${movement.material_name}`;
    const current = balanceMap.get(key) ?? {
      customerName: movement.customer_name,
      materialName: movement.material_name,
      received: 0,
      consumed: 0,
      returned: 0,
      remaining: 0,
    };
    const quantity = Number(movement.quantity_kg) || 0;
    if (movement.movement_type === 'received') current.received += quantity;
    if (movement.movement_type === 'consumed') current.consumed += quantity;
    if (movement.movement_type === 'returned') current.returned += quantity;
    current.remaining = current.received - current.consumed - current.returned;
    balanceMap.set(key, current);
  }
  const balances = [...balanceMap.values()].filter(
    (balance) => balance.received > 0
  );
  const productionRunById = new Map(runs.map((run) => [run.id, run]));
  const customerNames = [
    ...new Set([
      ...balances.map((balance) => balance.customerName),
      ...runs
        .filter((run) => run.process_type !== 'own_stock' && run.customer_name)
        .map((run) => run.customer_name as string),
      ...deliveryNotes.map((note) => note.customer_name),
    ]),
  ].sort((left, right) => left.localeCompare(right, 'ar'));
  const customerCards = customerNames.map((customerName) => {
    const customerRuns = runs.filter(
      (run) =>
        run.process_type !== 'own_stock' && run.customer_name === customerName
    );
    const customerNotes = deliveryNotes
      .filter((note) => note.customer_name === customerName)
      .sort((left, right) =>
        right.delivery_date.localeCompare(left.delivery_date)
      );
    return {
      customerName,
      deposits: balances.filter(
        (balance) => balance.customerName === customerName
      ),
      produced: customerRuns.reduce(
        (total, run) => total + Number(run.produced_quantity),
        0
      ),
      deliveredByBatches: customerNotes.reduce(
        (total, note) => total + Number(note.quantity_pieces),
        0
      ),
      notes: customerNotes.slice(0, 4),
    };
  });
  const totalCustody = balances.reduce(
    (total, balance) => total + Math.max(balance.remaining, 0),
    0
  );
  const pendingDelivery = runs.reduce(
    (total, run) =>
      run.process_type === 'own_stock'
        ? total
        : total + Math.max(run.produced_quantity - run.delivered_quantity, 0),
    0
  );
  const selectedMachine = machines.find((machine) => machine.id === machineId);
  const runQuery = runSearch.trim().toLocaleLowerCase();
  const visibleRuns = runs.filter((run) =>
    [
      run.run_date,
      processLabels[run.process_type],
      run.customer_name ?? '',
      run.material_name,
      run.product_name,
      machineDisplayName(run.machine_name),
    ]
      .join(' ')
      .toLocaleLowerCase()
      .includes(runQuery)
  );

  const registerDeposit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest && !isDemoInteractive) {
      notifyDemoBlocked();
      return;
    }
    const quantity = Number(depositKg);
    if (
      !customers.some((customer) => customer.name === depositCustomer) ||
      !depositMaterial.trim() ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setError(
        tr(
          'أدخل اسم الزبون ونوع المادة وكمية صحيحة أكبر من صفر.',
          'Enter a customer, material, and a quantity greater than zero.'
        )
      );
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const deposit = {
        company_id: companyId,
        customer_name: depositCustomer.trim(),
        material_name: depositMaterial.trim(),
        quantity_kg: quantity,
        movement_date: depositDate,
        notes: depositNotes.trim() || null,
      };
      const { error: insertError } = operator
        ? await supabase.rpc('operator_receive_deposit', deposit)
        : await supabase.from('customer_material_deposits').insert({
            ...deposit,
            movement_type: 'received',
          });
      if (insertError) throw new Error(insertError.message);
      setDepositCustomer('');
      setDepositMaterial('');
      setDepositKg('');
      setDepositDate(TODAY);
      setDepositNotes('');
      setNotice(
        tr('تم تسجيل استلام أمانة المواد.', 'Customer material receipt recorded.')
      );
      setRefreshKey((current) => current + 1);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر تسجيل استلام المواد.', 'Unable to record the material receipt.')
      );
    } finally {
      setSaving(false);
    }
  };

  const registerReturn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!returnTarget) return;
    if (isDemoGuest && !isDemoInteractive) {
      notifyDemoBlocked();
      return;
    }
    const quantity = Number(returnKg);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError(
        tr('أدخل كمية إعادة صحيحة أكبر من صفر.', 'Enter a return quantity greater than zero.')
      );
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { error: returnError } = await supabase.rpc(
        'record_customer_material_return',
        {
          p_company_id: companyId,
          p_customer_name: returnTarget.customerName,
          p_material_name: returnTarget.materialName,
          p_quantity_kg: quantity,
          p_movement_date: returnDate,
          p_notes: returnNotes.trim() || null,
        }
      );
      if (returnError) throw new Error(returnError.message);
      setReturnTarget(null);
      setReturnKg('');
      setReturnDate(TODAY);
      setReturnNotes('');
      setNotice(
        tr('تم تسجيل إعادة فائض المواد للزبون.', 'Unused material return recorded.')
      );
      setRefreshKey((current) => current + 1);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر تسجيل إعادة المواد.', 'Unable to record the material return.')
      );
    } finally {
      setSaving(false);
    }
  };

  const saveConsumption = async (
    quantity: number,
    movementDate: string,
    notes: string
  ) => {
    if (!consumeTarget) return;
    if (isDemoGuest && !isDemoInteractive) {
      notifyDemoBlocked();
      return;
    }
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > consumeTarget.remaining
    ) {
      setError(
        tr(
          'كمية الاستهلاك يجب أن تكون أكبر من صفر ولا تتجاوز الرصيد.',
          'Consumption must be greater than zero and within the available balance.'
        )
      );
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { error: consumeError } = await supabase.rpc(
        'record_customer_material_consumption',
        {
          p_company_id: companyId,
          p_customer_name: consumeTarget.customerName,
          p_material_name: consumeTarget.materialName,
          p_quantity_kg: quantity,
          p_movement_date: movementDate,
          p_notes: notes.trim() || null,
        }
      );
      if (consumeError) throw new Error(consumeError.message);
      setConsumeTarget(null);
      setConsumeKg('');
      setConsumeDate(TODAY);
      setConsumeNotes('');
      setNotice(
        tr('تم تسجيل استهلاك أمانة المواد.', 'Customer material usage recorded.')
      );
      setRefreshKey((current) => current + 1);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر تسجيل الاستهلاك.', 'Unable to record material usage.')
      );
    } finally {
      setSaving(false);
    }
  };

  const registerPartialConsumption = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void saveConsumption(Number(consumeKg), consumeDate, consumeNotes);
  };

  const registerRun = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest && !isDemoInteractive) {
      notifyDemoBlocked();
      return;
    }
    const inputQuantity = Number(inputKg);
    const produced = Number(producedQuantity);
    if (
      !runMaterial.trim() ||
      !productName.trim() ||
      !Number.isFinite(inputQuantity) ||
      inputQuantity <= 0 ||
      !Number.isInteger(produced) ||
      produced <= 0 ||
      !selectedMachine
    ) {
      setError(
        tr(
          'تحقق من المادة والمنتج والماكينة والكميات المدخلة.',
          'Check the selected material, product, machine, and quantities.'
        )
      );
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { error: runError } = await supabase.rpc('create_production_run', {
        p_company_id: companyId,
        p_process_type: 'own_stock',
        p_customer_name: null,
        p_material_name: runMaterial.trim(),
        p_input_kg: inputQuantity,
        p_product_name: productName.trim(),
        p_produced_quantity: produced,
        p_delivered_quantity: 0,
        p_machine_name: selectedMachine.name,
        p_machine_hours: 0,
        p_machine_charge: 0,
        p_material_cost: 0,
        p_run_date: runDate,
        p_notes: runNotes.trim() || null,
      });
      if (runError) throw new Error(runError.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['materials'] }),
      ]);
      setRunMaterial('');
      setInputKg('');
      setProductName('');
      setProducedQuantity('');
      setRunDate(TODAY);
      setRunNotes('');
      setNotice(
        tr(
          'تم تسجيل أمر التشغيل وتحديث مخزون المواد والمنتجات.',
          'Production run saved; material and product stock updated.'
        )
      );
      setRefreshKey((current) => current + 1);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error
          ? caught.message
          : tr('تعذر تسجيل أمر التشغيل.', 'Unable to save the production run.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className={PAGE_SHELL_CLASS}>
      <div className={PAGE_CONTENT_CLASS}>
        {!custodyOnly && (
          <PageActionBar
            title={
              <div className="flex flex-wrap items-center gap-2">
                <div className="hidden md:block">
                  <h1 className="text-xl font-semibold text-primary-800">
                    {tr('التشغيل', 'Operations')}
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    {tr(
                      'أوامر إنتاج المعمل وتحديث المخزون.',
                      'Factory production runs and stock updates.'
                    )}
                  </p>
                </div>
                {isDemoGuest && !isDemoInteractive && (
                  <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                    {tr('وضع المعاينة للقراءة فقط', 'Read-only preview')}
                  </span>
                )}
              </div>
            }
            actions={
              <button
                type="button"
                onClick={() =>
                  setActiveTab((tab) =>
                    tab === 'history' ? 'run' : 'history'
                  )
                }
                aria-label={tr('سجل أوامر التشغيل', 'Production history')}
                aria-pressed={activeTab === 'history'}
                title={tr('السجل', 'History')}
                className={PAGE_HISTORY_ACTION_CLASS}
              >
                <LuClipboardList aria-hidden="true" />
                <span>{tr('السجل', 'History')}</span>
              </button>
            }
          />
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
          >
            {error}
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

        {activeTab === 'custody' && (
          <>
            <section className="grid gap-3 sm:grid-cols-2">
              <article className={PAGE_CARD_CLASS}>
                <p className="text-sm font-bold text-slate-500">
                  {tr('أمانات المواد الموجودة للغير', 'Customer material on hand')}
                </p>
                <p className="mt-1 text-xl font-semibold text-primary-800">
                  {formatNumber(totalCustody, 3)}{' '}
                  <span className="text-sm">kg</span>
                </p>
              </article>
              <article className={PAGE_CARD_CLASS}>
                <p className="text-sm font-bold text-slate-500">
                  {tr('القطع قيد التسليم للزبائن', 'Pieces pending delivery')}
                </p>
                <p className="mt-1 text-xl font-semibold text-amber-700">
                  {formatNumber(pendingDelivery, 0)}{' '}
                  <span className="text-sm">pcs</span>
                </p>
              </article>
            </section>

            {(!isDemoGuest || isDemoInteractive) && (
              <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
                <div className="mb-4 flex items-center gap-2">
                  <LuArrowDownToLine className="text-primary-700" />
                  <h2 className="text-base font-semibold text-slate-800">
                    {tr('استلام مواد خام من زبون', 'Receive customer material')}
                  </h2>
                </div>
                <form
                  onSubmit={registerDeposit}
                  className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
                >
                  <label className="text-xs font-bold text-slate-600">
                    {tr('اسم الزبون', 'Customer name')}
                    <CustomerSelect
                      required
                      value={depositCustomer}
                      customers={customers.map((customer) => customer.name)}
                      onChange={setDepositCustomer}
                      disabled={customers.length === 0}
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    {tr('نوع المادة', 'Material type')}
                    <input
                      required
                      value={depositMaterial}
                      onChange={(event) =>
                        setDepositMaterial(event.target.value)
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    {tr('الكمية الواردة (كغ)', 'Received quantity (kg)')}
                    <input
                      required
                      type="number"
                      min="0.001"
                      step="0.001"
                      value={depositKg}
                      onChange={(event) => setDepositKg(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    {tr('التاريخ', 'Date')}
                    <input
                      required
                      type="date"
                      value={depositDate}
                      onChange={(event) => setDepositDate(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    {tr('ملاحظات', 'Notes')}
                    <input
                      value={depositNotes}
                      onChange={(event) => setDepositNotes(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
                    <button
                      disabled={saving}
                      className="h-10 rounded-lg bg-primary-700 px-4 text-sm font-bold text-white disabled:opacity-50"
                    >
                      {saving
                        ? tr('جارٍ الحفظ...', 'Saving...')
                        : tr('تسجيل الاستلام', 'Record receipt')}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <OtherMaterialDeposits
              key={companyId}
              customers={customers.map((customer) => customer.name)}
            />

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-3">
                <h2 className="font-semibold text-slate-800">
                  {tr('أرصدة أمانات المواد الخام', 'Customer material balances')}
                </h2>
              </div>
              {loading ? (
                <div role="status" aria-busy="true" className="space-y-3 p-4">
                  {Array.from({ length: 4 }, (_, index) => (
                    <SkeletonShimmer key={index} className="h-8 w-full" />
                  ))}
                </div>
              ) : balances.length === 0 ? (
                <p className="p-4 text-sm text-slate-500">
                  {tr('لا توجد أمانات مواد مسجلة.', 'No customer material deposits recorded.')}
                </p>
              ) : (
                <div className="grid min-w-0 gap-2 p-3 sm:grid-cols-2">
                  {balances.map((balance) => (
                    <article
                      key={`${balance.customerName}-${balance.materialName}`}
                      className="min-w-0 rounded-lg border border-slate-200 p-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="wrap-break-word font-bold text-slate-800">
                          {balance.customerName}
                        </p>
                        <p className="mt-0.5 wrap-break-word text-slate-500">
                          {balance.materialName}
                        </p>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        {[
                          ['الكمية الواردة', balance.received],
                          ['المستهلكة بالدق', balance.consumed],
                          ['المعادة للزبون', balance.returned],
                          ['المتبقي أمانة', balance.remaining],
                        ].map(([label, amount]) => (
                          <div key={label} className="min-w-0 rounded bg-slate-50 p-2">
                            <dt className="wrap-break-word text-slate-500">{label}</dt>
                            <dd className="mt-1 font-semibold tabular-nums text-slate-800">
                              {formatNumber(Number(amount), 3)} كغ
                            </dd>
                          </div>
                        ))}
                      </dl>
                      {(!isDemoGuest || isDemoInteractive) &&
                        balance.remaining > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setConsumeTarget(balance);
                              setConsumeKg('');
                            }}
                            className="min-h-9 rounded-lg border border-brand/30 px-2.5 text-xs font-bold text-brand hover:bg-blue-50"
                          >
                            تسجيل استهلاك
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReturnTarget(balance);
                              setReturnKg('');
                            }}
                            className="flex min-h-9 items-center gap-1 rounded-lg border border-primary-200 px-2.5 text-xs font-bold text-primary-700 hover:bg-primary-50"
                          >
                            <LuArrowUpFromLine /> إعادة فائض
                          </button>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {consumeTarget && (!isDemoGuest || isDemoInteractive) && (
              <section className="rounded-xl border border-brand/25 bg-blue-50/50 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-800">
                    استهلاك أمانة: {consumeTarget.customerName} ·{' '}
                    {consumeTarget.materialName}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setConsumeTarget(null)}
                    className="text-sm font-bold text-slate-500"
                  >
                    إلغاء
                  </button>
                </div>
                <p className="mb-3 text-xs text-slate-600">
                  الرصيد المتاح: {formatNumber(consumeTarget.remaining, 3)} كغ
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void saveConsumption(
                        consumeTarget.remaining,
                        TODAY,
                        'تم التشغيل بالكمية بالكامل'
                      )
                    }
                    className="min-h-10 rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                  >
                    استهلاك الكمية بالكامل (تم التشغيل بالكمية)
                  </button>
                  <form
                    onSubmit={registerPartialConsumption}
                    className="grid gap-3 sm:grid-cols-2"
                  >
                    <label className="text-xs font-bold text-slate-600">
                      استهلاك جزئي (كغ)
                      <input
                        required
                        type="number"
                        min="0.001"
                        max={consumeTarget.remaining}
                        step="0.001"
                        value={consumeKg}
                        onChange={(event) => setConsumeKg(event.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600">
                      التاريخ
                      <input
                        required
                        type="date"
                        value={consumeDate}
                        onChange={(event) => setConsumeDate(event.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                    <label className="text-xs font-bold text-slate-600 sm:col-span-2">
                      ملاحظة
                      <input
                        value={consumeNotes}
                        onChange={(event) => setConsumeNotes(event.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                      />
                    </label>
                    <button
                      disabled={saving}
                      className="h-10 rounded-lg border border-[#0044AA] px-4 text-sm font-bold text-[#0044AA] disabled:opacity-50 sm:col-span-2"
                    >
                      تسجيل الاستهلاك الجزئي
                    </button>
                  </form>
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div>
                <h2 className="text-base font-semibold text-slate-800">
                  ملخص الأمانات والإنتاج حسب الزبون
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  المواد والتشغيل ودفعات التسليم معروضة لكل زبون بشكل مستقل.
                </p>
              </div>
              {customerCards.length === 0 ? (
                <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
                  لا توجد بيانات زبائن لعرضها.
                </p>
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {customerCards.map((customer) => {
                    const customerRuns = runs.filter(
                      (run) =>
                        run.process_type !== 'own_stock' &&
                        run.customer_name === customer.customerName
                    );
                    const remainingForDelivery = customerRuns.reduce(
                      (total, run) =>
                        total +
                        Math.max(
                          Number(run.produced_quantity) -
                            Number(run.delivered_quantity),
                          0
                        ),
                      0
                    );
                    const deliveredQuantity = customerRuns.reduce(
                      (total, run) => total + Number(run.delivered_quantity),
                      0
                    );
                    const depositRemaining = customer.deposits.reduce(
                      (total, deposit) => total + deposit.remaining,
                      0
                    );
                    const isExpanded =
                      expandedCustomer === customer.customerName;
                    return (
                      <article
                        key={customer.customerName}
                        className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="min-w-0 wrap-break-word text-base font-semibold text-primary-800 dark:text-slate-100">
                            {customer.customerName}
                          </h3>
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpandedCustomer(
                                isExpanded ? null : customer.customerName
                              )
                            }
                            className="shrink-0 rounded-lg border border-primary-200 px-3 py-2 text-xs font-bold text-primary-700 hover:bg-primary-50 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800"
                          >
                            {isExpanded
                              ? 'إخفاء التفاصيل'
                              : 'التفاصيل وإشعارات التسليم'}
                          </button>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {[
                            {
                              label: 'المواد المتبقية',
                              value: `${formatNumber(depositRemaining, 3)} كغ`,
                            },
                            {
                              label: 'القطع المنتجة',
                              value: `${formatNumber(customer.produced, 0)} قطعة`,
                            },
                            {
                              label: 'القطع المسلّمة',
                              value: `${formatNumber(deliveredQuantity, 0)} قطعة`,
                            },
                            {
                              label: 'المتبقي للتسليم',
                              value: `${formatNumber(remainingForDelivery, 0)} قطعة`,
                            },
                          ].map((metric) => (
                            <div
                              key={metric.label}
                              className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800"
                            >
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {metric.label}
                              </p>
                              <p className="mt-1 wrap-break-word text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                {metric.value}
                              </p>
                            </div>
                          ))}
                        </div>
                        {isExpanded && (
                          <div className="mt-4 space-y-4 border-t border-slate-200 pt-4 dark:border-slate-700">
                            <div>
                              <h4 className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                                تفاصيل المواد المودعة
                              </h4>
                              {customer.deposits.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                  لا توجد مواد مودعة.
                                </p>
                              ) : (
                                <div className="grid gap-2 sm:grid-cols-2">
                                  {customer.deposits.map((deposit) => (
                                    <div
                                      key={`${deposit.customerName}-${deposit.materialName}`}
                                      className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800"
                                    >
                                      <p className="mb-2 font-semibold text-slate-800 dark:text-slate-100">
                                        {deposit.materialName}
                                      </p>
                                      <p>
                                        وارد {formatNumber(deposit.received, 3)}{' '}
                                        كغ · مستهلك{' '}
                                        {formatNumber(deposit.consumed, 3)} كغ
                                      </p>
                                      <p className="mt-1">
                                        مُعاد{' '}
                                        {formatNumber(deposit.returned, 3)} كغ ·
                                        متبقٍ{' '}
                                        {formatNumber(deposit.remaining, 3)} كغ
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div>
                              <h4 className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                                إشعارات التسليم
                              </h4>
                              {customer.notes.length === 0 ? (
                                <p className="text-xs text-slate-500">
                                  لا توجد دفعات تسليم مسجلة.
                                </p>
                              ) : (
                                <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-700">
                                  {customer.notes.map((note) => (
                                    <li
                                      key={note.id}
                                      className="flex flex-wrap justify-between gap-2 py-2"
                                    >
                                      <span className="font-bold">
                                        {formatDocumentNumber(
                                          'D',
                                          note.document_number
                                        )}{' '}
                                        · الدفعة {note.batch_number} ·{' '}
                                        {note.product_name ||
                                          (note.production_run_id
                                            ? productionRunById.get(
                                                note.production_run_id
                                              )?.product_name
                                            : null) ||
                                          'صنف'}
                                      </span>
                                      <span className="text-slate-500">
                                        {formatNumber(note.quantity_kg, 3)} كغ ·{' '}
                                        {formatNumber(note.quantity_pieces, 0)}{' '}
                                        قطعة · {note.delivery_date}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {returnTarget && (!isDemoGuest || isDemoInteractive) && (
              <section className="rounded-xl border border-primary-200 bg-primary-50/50 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-800">
                    إعادة فائض: {returnTarget.customerName} ·{' '}
                    {returnTarget.materialName}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setReturnTarget(null)}
                    className="text-sm font-bold text-slate-500"
                  >
                    إلغاء
                  </button>
                </div>
                <p className="mb-3 text-xs text-slate-600">
                  الرصيد المتاح: {formatNumber(returnTarget.remaining, 3)} كغ
                </p>
                <form
                  onSubmit={registerReturn}
                  className="grid gap-3 sm:grid-cols-4"
                >
                  <label className="text-xs font-bold text-slate-600">
                    الكمية المعادة (كغ)
                    <input
                      required
                      type="number"
                      min="0.001"
                      max={returnTarget.remaining}
                      step="0.001"
                      value={returnKg}
                      onChange={(event) => setReturnKg(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    التاريخ
                    <input
                      required
                      type="date"
                      value={returnDate}
                      onChange={(event) => setReturnDate(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    ملاحظات
                    <input
                      value={returnNotes}
                      onChange={(event) => setReturnNotes(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                    />
                  </label>
                  <button
                    disabled={saving}
                    className="mt-auto h-10 rounded-lg bg-primary-700 px-4 text-sm font-bold text-white disabled:opacity-50"
                  >
                    تسجيل الإعادة
                  </button>
                </form>
              </section>
            )}
          </>
        )}

        {activeTab === 'run' && isDemoGuest && !isDemoInteractive && (
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            {tr(
              'تسجيل أوامر التشغيل متاح بعد تسجيل الدخول.',
              'Sign in to record production runs.'
            )}
          </p>
        )}

        {activeTab === 'run' && (!isDemoGuest || isDemoInteractive) && (
          <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <div className="mb-3 flex items-center gap-2">
              <LuFactory className="text-primary-700" />
              <h2 className="text-base font-semibold text-slate-800">
                {tr('تسجيل أمر تشغيل / دق', 'Record a production run')}
              </h2>
            </div>
            <form onSubmit={registerRun} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-bold text-slate-600">
                  {tr('المادة الخام', 'Raw material')}
                  <select
                    required
                    value={runMaterial}
                    onChange={(event) => setRunMaterial(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                  >
                    <option value="">
                      {tr('اختر مادة من مخزون المعمل', 'Choose factory material')}
                    </option>
                    {materials.map((material) => (
                      <option key={material.id} value={material.name}>
                        {material.name} · {formatNumber(material.amount, 3)}{' '}
                        {material.unit}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold text-slate-600">
                  {tr('المنتج المضاف للمخزون', 'Product to add to stock')}
                  <select
                    required
                    value={productName}
                    onChange={(event) => setProductName(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                  >
                    <option value="">
                      {tr('اختر منتجاً موجوداً', 'Choose an existing product')}
                    </option>
                    {products.map((product) => (
                      <option key={product.id} value={product.name}>
                        {product.name} · {tr('المخزون', 'stock')} {product.stock}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold text-slate-600">
                  {tr('كمية المادة المستهلكة (كغ)', 'Material consumed (kg)')}
                  <input
                    required
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={inputKg}
                    onChange={(event) => setInputKg(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-bold text-slate-600">
                  {tr('القطع المنتجة', 'Pieces produced')}
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={producedQuantity}
                    onChange={(event) =>
                      setProducedQuantity(event.target.value)
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-bold text-slate-600">
                  {tr('الماكينة', 'Machine')}
                  <select
                    required
                    value={machineId}
                    onChange={(event) => setMachineId(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                  >
                    <option value="">{tr('اختر ماكينة', 'Choose a machine')}</option>
                    {machines.map((machine) => (
                      <option key={machine.id} value={machine.id}>
                        {normalizeEnglishNumerals(machine.name)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold text-slate-600">
                  {tr('تاريخ التشغيل', 'Production date')}
                  <input
                    required
                    type="date"
                    value={runDate}
                    onChange={(event) => setRunDate(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-bold text-slate-600">
                  {tr('ملاحظات', 'Notes')}
                  <input
                    value={runNotes}
                    onChange={(event) => setRunNotes(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                  />
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  disabled={saving || machines.length === 0}
                  className="h-10 rounded-lg bg-primary-700 px-4 text-sm font-bold text-white disabled:opacity-50"
                >
                  {saving
                    ? tr('جارٍ تسجيل التشغيل...', 'Saving production run...')
                    : tr('حفظ أمر التشغيل', 'Save production run')}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'history' && (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-semibold text-slate-800 dark:text-slate-100">
                  سجل أوامر التشغيل
                </h2>
                <input
                  type="search"
                  value={runSearch}
                  onChange={(event) => setRunSearch(event.target.value)}
                  placeholder={tr(
                    'ابحث بالتاريخ أو الزبون أو المادة أو المنتج أو الماكينة',
                    'Search by date, customer, material, product, or machine'
                  )}
                  aria-label={tr('البحث في سجل أوامر التشغيل', 'Search production history')}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 sm:max-w-md"
                />
              </div>
            </div>
            {loading ? (
              <div role="status" aria-busy="true" className="space-y-3 p-4">
                {Array.from({ length: 5 }, (_, index) => (
                  <SkeletonShimmer key={index} className="h-8 w-full" />
                ))}
              </div>
            ) : visibleRuns.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">
                {runs.length === 0
                  ? 'لا توجد أوامر تشغيل مسجلة.'
                  : 'لا توجد نتائج مطابقة.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-275 text-start text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-3 py-3">التاريخ / العملية</th>
                      <th className="px-3 py-3">الزبون</th>
                      <th className="px-3 py-3">المادة والكمية</th>
                      <th className="px-3 py-3">القطعة</th>
                      <th className="px-3 py-3">منتج / تسليم</th>
                      <th className="px-3 py-3">الماكينة</th>
                      {showFinance && (
                        <>
                          <th className="px-3 py-3">أجرة الماكينة</th>
                          <th className="px-3 py-3">تكلفة المواد</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleRuns.map((run) => (
                      <tr key={run.id}>
                        <td className="px-3 py-3">
                          <p>{run.run_date}</p>
                          <p className="mt-1 max-w-56 text-xs text-slate-500">
                            {processLabels[run.process_type]}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          {run.customer_name || 'المعمل'}
                        </td>
                        <td className="px-3 py-3">
                          {run.material_name}
                          <br />
                          {formatNumber(run.input_kg, 3)} كغ
                        </td>
                        <td className="px-3 py-3">{run.product_name}</td>
                        <td className="px-3 py-3">
                          {run.produced_quantity} / {run.delivered_quantity}
                        </td>
                        <td className="px-3 py-3">
                          {machineDisplayName(run.machine_name)}
                          <br />
                          {formatNumber(run.machine_hours, 2)} ساعة
                        </td>
                        {showFinance && (
                          <>
                            <td className="px-3 py-3">
                              {formatNumber(run.machine_charge, 2)} {currencySymbol}
                            </td>
                            <td className="px-3 py-3">
                              {formatNumber(run.material_cost, 2)} {currencySymbol}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
};

export default CustomerCustodyPage;
