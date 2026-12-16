import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  LuArrowDownToLine,
  LuArrowUpFromLine,
  LuClipboardList,
  LuFactory,
} from 'react-icons/lu';
import { useTenant } from '../shared/contexts/TenantContext';
import { SkeletonShimmer } from '../shared/components/PageSkeleton';
import CustomerSelect from '../shared/components/CustomerSelect';
import { supabase } from '../utils/supabaseClient';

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
  notes: string | null;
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
  notes: string | null;
}

interface DeliveryNote {
  id: string;
  customer_name: string;
  production_run_id: string;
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
  tonnage: number;
  default_hourly_rate: number;
}

interface DepositBalance {
  customerName: string;
  materialName: string;
  received: number;
  consumed: number;
  returned: number;
  remaining: number;
}

const TODAY = new Date().toISOString().slice(0, 10);
const PROCESS_LABELS: Record<ProductionProcess, string> = {
  own_stock: 'إنتاج خاص للمعمل (مواد المعمل ← مخزون المعمل للبيع)',
  customer_material: 'دق للغير بمواد الزبون (أجرة مكنة فقط)',
  factory_material_for_client: 'دق للغير بمواد من المعمل (شراء مواد + أجرة دق)',
};

const formatNumber = (value: number, digits = 2): string =>
  new Intl.NumberFormat('ar-SY', { maximumFractionDigits: digits }).format(
    Number(value) || 0
  );

const CustomerCustodyPage = () => {
  const queryClient = useQueryClient();
  const { companyId, appSettings, isDemoGuest, notifyDemoBlocked } =
    useTenant();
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
    'run'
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

  const [processType, setProcessType] =
    useState<ProductionProcess>('own_stock');
  const [runCustomer, setRunCustomer] = useState('');
  const [runMaterial, setRunMaterial] = useState('');
  const [inputKg, setInputKg] = useState('');
  const [productName, setProductName] = useState('');
  const [producedQuantity, setProducedQuantity] = useState('');
  const [deliveredQuantity, setDeliveredQuantity] = useState('');
  const [machineId, setMachineId] = useState('');
  const [machineHours, setMachineHours] = useState('');
  const [machineHourlyRate, setMachineHourlyRate] = useState('');
  const [materialCost, setMaterialCost] = useState('');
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
          .from('customer_material_deposits')
          .select(
            'id, customer_name, material_name, movement_type, quantity_kg, movement_date, notes'
          )
          .eq('company_id', companyId)
          .order('movement_date', { ascending: false }),
        supabase
          .from('production_runs')
          .select(
            'id, process_type, customer_name, material_name, input_kg, product_name, produced_quantity, delivered_quantity, machine_name, machine_hours, machine_charge, material_cost, run_date, notes'
          )
          .eq('company_id', companyId)
          .order('run_date', { ascending: false }),
        supabase
          .from('materials')
          .select('id, name, amount, unit')
          .eq('company_id', companyId)
          .order('name'),
        supabase
          .from('products')
          .select('id, name, stock')
          .eq('company_id', companyId)
          .order('name'),
        supabase
          .from('customers')
          .select('name')
          .eq('company_id', companyId)
          .order('name'),
        supabase
          .from('delivery_notes')
          .select(
            'id, customer_name, production_run_id, batch_number, quantity_kg, quantity_pieces, driver_name, vehicle_number, delivery_date'
          )
          .eq('company_id', companyId)
          .order('delivery_date', { ascending: false }),
        supabase
          .from('machines')
          .select('id, name, tonnage, default_hourly_rate')
          .eq('company_id', companyId)
          .order('tonnage'),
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
  }, [companyId, refreshKey]);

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
  const currentCustomerDeposits = balances.filter(
    (balance) => balance.customerName === runCustomer
  );
  const selectedMachine = machines.find((machine) => machine.id === machineId);
  const machineCharge =
    processType === 'own_stock'
      ? 0
      : (Number(machineHours) || 0) * (Number(machineHourlyRate) || 0);
  const runQuery = runSearch.trim().toLocaleLowerCase();
  const visibleRuns = runs.filter((run) =>
    [
      run.run_date,
      PROCESS_LABELS[run.process_type],
      run.customer_name ?? '',
      run.material_name,
      run.product_name,
      run.machine_name,
    ]
      .join(' ')
      .toLocaleLowerCase()
      .includes(runQuery)
  );

  const registerDeposit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest) {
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
      setError('أدخل اسم الزبون ونوع المادة وكمية صحيحة أكبر من صفر.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { error: insertError } = await supabase
        .from('customer_material_deposits')
        .insert({
          company_id: companyId,
          customer_name: depositCustomer.trim(),
          material_name: depositMaterial.trim(),
          movement_type: 'received',
          quantity_kg: quantity,
          movement_date: depositDate,
          notes: depositNotes.trim() || null,
        });
      if (insertError) throw new Error(insertError.message);
      setDepositCustomer('');
      setDepositMaterial('');
      setDepositKg('');
      setDepositDate(TODAY);
      setDepositNotes('');
      setNotice('تم تسجيل استلام أمانة المواد.');
      setRefreshKey((current) => current + 1);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : 'تعذر تسجيل استلام المواد.'
      );
    } finally {
      setSaving(false);
    }
  };

  const registerReturn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!returnTarget) return;
    if (isDemoGuest) {
      notifyDemoBlocked();
      return;
    }
    const quantity = Number(returnKg);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('أدخل كمية إعادة صحيحة أكبر من صفر.');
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
      setNotice('تم تسجيل إعادة فائض المواد للزبون.');
      setRefreshKey((current) => current + 1);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : 'تعذر تسجيل إعادة المواد.'
      );
    } finally {
      setSaving(false);
    }
  };

  const registerRun = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest) {
      notifyDemoBlocked();
      return;
    }
    const inputQuantity = Number(inputKg);
    const produced = Number(producedQuantity);
    const delivered = Number(deliveredQuantity || producedQuantity);
    const hours = Number(machineHours || 0);
    const charge = processType === 'own_stock' ? 0 : Number(machineCharge || 0);
    const materialAmount = Number(materialCost || 0);
    if (
      !runMaterial.trim() ||
      !productName.trim() ||
      !Number.isFinite(inputQuantity) ||
      inputQuantity <= 0 ||
      !Number.isInteger(produced) ||
      produced <= 0 ||
      !Number.isInteger(delivered) ||
      delivered < 0 ||
      delivered > produced ||
      !selectedMachine ||
      !Number.isFinite(hours) ||
      hours < 0 ||
      !Number.isFinite(charge) ||
      charge < 0 ||
      !Number.isFinite(materialAmount) ||
      materialAmount < 0 ||
      (processType !== 'own_stock' &&
        !customers.some((customer) => customer.name === runCustomer))
    ) {
      setError('تحقق من الزبون والمواد والماكينة والكميات المدخلة.');
      return;
    }
    if (processType === 'customer_material') {
      const available = currentCustomerDeposits
        .filter((balance) => balance.materialName === runMaterial)
        .reduce((total, balance) => total + balance.remaining, 0);
      if (inputQuantity > available) {
        setError(
          `الرصيد المتاح من أمانة هذا الزبون ${formatNumber(available, 3)} كغ فقط.`
        );
        return;
      }
    }

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { error: runError } = await supabase.rpc('create_production_run', {
        p_company_id: companyId,
        p_process_type: processType,
        p_customer_name: runCustomer.trim() || null,
        p_material_name: runMaterial.trim(),
        p_input_kg: inputQuantity,
        p_product_name: productName.trim(),
        p_produced_quantity: produced,
        p_delivered_quantity: processType === 'own_stock' ? 0 : delivered,
        p_machine_name: `${selectedMachine.name} ${selectedMachine.tonnage} طن`,
        p_machine_hours: hours,
        p_machine_charge: charge,
        p_material_cost: materialAmount,
        p_run_date: runDate,
        p_notes: runNotes.trim() || null,
      });
      if (runError) throw new Error(runError.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['materials'] }),
      ]);
      setRunCustomer('');
      setRunMaterial('');
      setInputKg('');
      setProductName('');
      setProducedQuantity('');
      setDeliveredQuantity('');
      setMachineHours('');
      setMaterialCost('');
      setRunDate(TODAY);
      setRunNotes('');
      setNotice('تم تسجيل أمر التشغيل وتحديث الأمانة/المخزون.');
      setRefreshKey((current) => current + 1);
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : 'تعذر تسجيل أمر التشغيل.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-transparent p-4 font-cairo sm:p-6">
      <div className="mx-auto max-w-7xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="hidden items-center gap-2 md:flex">
            <h1 className="text-xl font-semibold text-primary-800">التشغيل</h1>
            <p className="mt-1 text-sm text-slate-500">
              أرصدة المواد المودعة وأوامر الإنتاج والدق.
            </p>
          </div>
          {isDemoGuest && (
            <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
              وضع المعاينة للقراءة فقط
            </span>
          )}
        </header>

        <div className="flex items-center gap-1.5">
          <nav
            aria-label="أقسام التشغيل والأمانات"
            className="grid min-w-0 flex-1 grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            role="tablist"
          >
            {[
              { id: 'run', label: 'أمر تشغيل', icon: LuFactory },
              { id: 'custody', label: 'أمانات الزبائن', icon: LuArrowDownToLine },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id as typeof activeTab)}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:text-sm ${
                  activeTab === id
                    ? 'bg-white text-[#0044AA] shadow-sm dark:bg-slate-700 dark:text-blue-200'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Icon aria-hidden="true" className="shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </nav>
          <button
            type="button"
            onClick={() =>
              setActiveTab((tab) => (tab === 'history' ? 'run' : 'history'))
            }
            aria-label="سجل أوامر التشغيل"
            aria-pressed={activeTab === 'history'}
            title="السجل"
            className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium ${activeTab === 'history' ? 'border-brand bg-brand text-white' : 'border-slate-200 bg-white text-[#0044AA] hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900'}`}
          >
            <LuClipboardList aria-hidden="true" />
            <span>السجل</span>
          </button>
        </div>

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
              <article className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-500">
                  أمانات المواد الموجودة للغير
                </p>
                <p className="mt-1 text-xl font-semibold text-primary-800">
                  {formatNumber(totalCustody, 3)}{' '}
                  <span className="text-sm">كغ</span>
                </p>
              </article>
              <article className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-sm font-bold text-slate-500">
                  القطع قيد التسليم للزبائن
                </p>
                <p className="mt-1 text-xl font-semibold text-amber-700">
                  {formatNumber(pendingDelivery, 0)}{' '}
                  <span className="text-sm">قطعة</span>
                </p>
              </article>
            </section>

            {!isDemoGuest && (
              <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
                <div className="mb-4 flex items-center gap-2">
                  <LuArrowDownToLine className="text-primary-700" />
                  <h2 className="text-base font-semibold text-slate-800">
                    استلام مواد خام من زبون
                  </h2>
                </div>
                <form
                  onSubmit={registerDeposit}
                  className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
                >
                  <label className="text-xs font-bold text-slate-600">
                    اسم الزبون
                    <CustomerSelect
                      required
                      value={depositCustomer}
                      customers={customers.map((customer) => customer.name)}
                      onChange={setDepositCustomer}
                      disabled={customers.length === 0}
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    نوع المادة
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
                    الكمية الواردة (كغ)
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
                    التاريخ
                    <input
                      required
                      type="date"
                      value={depositDate}
                      onChange={(event) => setDepositDate(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="text-xs font-bold text-slate-600">
                    ملاحظات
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
                      {saving ? 'جارٍ الحفظ...' : 'تسجيل الاستلام'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-3">
                <h2 className="font-semibold text-slate-800">
                  أرصدة أمانات المواد الخام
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
                  لا توجد أمانات مواد مسجلة.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-212.5 text-start text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500">
                      <tr>
                        <th className="px-3 py-3">الزبون</th>
                        <th className="px-3 py-3">المادة</th>
                        <th className="px-3 py-3">الكمية الواردة</th>
                        <th className="px-3 py-3">المستهلكة بالدق</th>
                        <th className="px-3 py-3">المعادة للزبون</th>
                        <th className="px-3 py-3">المتبقي أمانة</th>
                        {!isDemoGuest && <th className="px-3 py-3">إجراء</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {balances.map((balance) => (
                        <tr
                          key={`${balance.customerName}-${balance.materialName}`}
                        >
                          <td className="px-3 py-3 font-bold">
                            {balance.customerName}
                          </td>
                          <td className="px-3 py-3">{balance.materialName}</td>
                          <td className="px-3 py-3">
                            {formatNumber(balance.received, 3)} كغ
                          </td>
                          <td className="px-3 py-3">
                            {formatNumber(balance.consumed, 3)} كغ
                          </td>
                          <td className="px-3 py-3">
                            {formatNumber(balance.returned, 3)} كغ
                          </td>
                          <td className="px-3 py-3 font-semibold text-emerald-700">
                            {formatNumber(balance.remaining, 3)} كغ
                          </td>
                          {!isDemoGuest && (
                            <td className="px-3 py-3">
                              {balance.remaining > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnTarget(balance);
                                    setReturnKg('');
                                  }}
                                  className="flex h-8 items-center gap-1 rounded-lg border border-primary-200 px-2 text-xs font-bold text-primary-700 hover:bg-primary-50"
                                >
                                  <LuArrowUpFromLine /> إعادة فائض
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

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
                                        الدفعة {note.batch_number} ·{' '}
                                        {productionRunById.get(
                                          note.production_run_id
                                        )?.product_name ?? 'صنف'}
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

            {returnTarget && !isDemoGuest && (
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

        {activeTab === 'run' && isDemoGuest && (
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            تسجيل أوامر التشغيل متاح بعد تسجيل الدخول.
          </p>
        )}

        {activeTab === 'run' && !isDemoGuest && (
          <section className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <div className="mb-3 flex items-center gap-2">
              <LuFactory className="text-primary-700" />
              <h2 className="text-base font-semibold text-slate-800">
                تسجيل أمر تشغيل / دق
              </h2>
            </div>
            <form onSubmit={registerRun} className="space-y-3">
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                  نوع العملية
                </legend>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'own_stock',
                        title: 'إنتاج خاص للمعمل',
                        description:
                          'سحب من مواد المعمل ثم إضافة المنتج إلى مخزون المعمل الجاهز.',
                      },
                      {
                        id: 'customer_material',
                        title: 'تشغيل للغير — مواد من الزبون',
                        description:
                          'سحب من أمانة الزبون ثم إنتاج وتسليم لصالحه.',
                      },
                      {
                        id: 'factory_material_for_client',
                        title: 'تشغيل للغير — مواد من المعمل',
                        description:
                          'سحب من مواد المعمل ثم إنتاج لصالح الزبون.',
                      },
                    ] as const
                  ).map((process) => (
                    <button
                      key={process.id}
                      type="button"
                      aria-pressed={processType === process.id}
                      onClick={() => {
                        setProcessType(process.id);
                        if (process.id === 'own_stock') {
                          setMachineHourlyRate('');
                        }
                      }}
                      className={`flex min-h-20 min-w-0 flex-col justify-center rounded-xl border p-2.5 text-start transition ${
                        processType === process.id
                          ? 'border-primary-700 bg-primary-50 ring-2 ring-primary-200 dark:border-primaryLight dark:bg-slate-800 dark:ring-slate-600'
                          : 'border-slate-200 bg-white hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-500'
                      }`}
                    >
                      <span className="block text-xs font-semibold leading-4 text-slate-900 dark:text-slate-100 sm:text-sm">
                        {process.title}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-[10px] leading-4 text-slate-500 dark:text-slate-300 sm:text-xs">
                        {process.description}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {processType !== 'own_stock' && (
                  <label className="text-xs font-bold text-slate-600">
                    اسم الزبون
                    <CustomerSelect
                      required
                      value={runCustomer}
                      customers={customers.map((customer) => customer.name)}
                      onChange={setRunCustomer}
                      disabled={customers.length === 0}
                    />
                  </label>
                )}
                <label className="text-xs font-bold text-slate-600">
                  المادة الخام
                  {processType === 'customer_material' ? (
                    <>
                      <input
                        required
                        list="customer-deposit-materials"
                        value={runMaterial}
                        onChange={(event) => setRunMaterial(event.target.value)}
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                      />
                      <datalist id="customer-deposit-materials">
                        {currentCustomerDeposits.map((balance) => (
                          <option
                            key={balance.materialName}
                            value={balance.materialName}
                          />
                        ))}
                      </datalist>
                    </>
                  ) : (
                    <select
                      required
                      value={runMaterial}
                      onChange={(event) => setRunMaterial(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                    >
                      <option value="">اختر مادة من مخزون المعمل</option>
                      {materials.map((material) => (
                        <option key={material.id} value={material.name}>
                          {material.name} · {formatNumber(material.amount, 3)}{' '}
                          {material.unit}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
                {processType === 'own_stock' ? (
                  <label className="text-xs font-bold text-slate-600">
                    المنتج المضاف للمخزون
                    <select
                      required
                      value={productName}
                      onChange={(event) => setProductName(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                    >
                      <option value="">اختر منتجاً موجوداً</option>
                      {products.map((product) => (
                        <option key={product.id} value={product.name}>
                          {product.name} · المخزون {product.stock}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label className="text-xs font-bold text-slate-600">
                    اسم القطعة المنتجة
                    <input
                      required
                      value={productName}
                      onChange={(event) => setProductName(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                )}
                <label className="text-xs font-bold text-slate-600">
                  كمية المادة المستهلكة (كغ)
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
                  القطع المنتجة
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
                {processType !== 'own_stock' && (
                  <label className="text-xs font-bold text-slate-600">
                    القطع المسلّمة للزبون
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={deliveredQuantity}
                      onChange={(event) =>
                        setDeliveredQuantity(event.target.value)
                      }
                      placeholder="يساوي المنتج إن ترك فارغاً"
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                )}
                <label className="text-xs font-bold text-slate-600">
                  الماكينة
                  <select
                    required
                    value={machineId}
                    onChange={(event) => {
                      const nextId = event.target.value;
                      setMachineId(nextId);
                      const machine = machines.find(
                        (entry) => entry.id === nextId
                      );
                      if (machine)
                        setMachineHourlyRate(
                          String(machine.default_hourly_rate)
                        );
                    }}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
                  >
                    <option value="">اختر ماكينة</option>
                    {machines.map((machine) => (
                      <option key={machine.id} value={machine.id}>
                        {machine.name} · {machine.tonnage} طن
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold text-slate-600">
                  ساعات التشغيل
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={machineHours}
                    onChange={(event) => setMachineHours(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                  />
                </label>
                {processType !== 'own_stock' && (
                  <>
                    <label className="text-xs font-bold text-slate-600">
                      أجرة الساعة ({currencySymbol})
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={machineHourlyRate}
                        onChange={(event) =>
                          setMachineHourlyRate(event.target.value)
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                      />
                    </label>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm dark:border-emerald-900 dark:bg-emerald-950/40">
                      <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                        إجمالي أجرة الماكينة
                      </p>
                      <p className="mt-1 font-semibold tabular-nums text-emerald-900 dark:text-emerald-100">
                        {formatNumber(machineCharge)} {currencySymbol}
                      </p>
                    </div>
                  </>
                )}
                {processType === 'factory_material_for_client' && (
                  <label className="text-xs font-bold text-slate-600">
                    تكلفة المواد على الزبون ({currencySymbol})
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={materialCost}
                      onChange={(event) => setMaterialCost(event.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                    />
                  </label>
                )}
                <label className="text-xs font-bold text-slate-600">
                  تاريخ التشغيل
                  <input
                    required
                    type="date"
                    value={runDate}
                    onChange={(event) => setRunDate(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                  />
                </label>
                <label className="text-xs font-bold text-slate-600">
                  ملاحظات
                  <input
                    value={runNotes}
                    onChange={(event) => setRunNotes(event.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"
                  />
                </label>
              </div>
              {processType === 'customer_material' &&
                runCustomer &&
                runMaterial && (
                  <p className="text-xs font-bold text-slate-600">
                    رصيد أمانة {runCustomer} من {runMaterial}:{' '}
                    {formatNumber(
                      currentCustomerDeposits.find(
                        (balance) => balance.materialName === runMaterial
                      )?.remaining ?? 0,
                      3
                    )}{' '}
                    كغ
                  </p>
                )}
              <div className="flex justify-end">
                <button
                  disabled={saving || machines.length === 0}
                  className="h-10 rounded-lg bg-primary-700 px-4 text-sm font-bold text-white disabled:opacity-50"
                >
                  {saving ? 'جارٍ تسجيل التشغيل...' : 'حفظ أمر التشغيل'}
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
                  placeholder="ابحث بالتاريخ أو الزبون أو المادة أو المنتج أو الماكينة"
                  aria-label="البحث في سجل أوامر التشغيل"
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
                      <th className="px-3 py-3">أجرة الماكينة</th>
                      <th className="px-3 py-3">تكلفة المواد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleRuns.map((run) => (
                      <tr key={run.id}>
                        <td className="px-3 py-3">
                          <p>{run.run_date}</p>
                          <p className="mt-1 max-w-56 text-xs text-slate-500">
                            {PROCESS_LABELS[run.process_type]}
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
                          {run.machine_name}
                          <br />
                          {formatNumber(run.machine_hours, 2)} ساعة
                        </td>
                        <td className="px-3 py-3">
                          {formatNumber(run.machine_charge)} {currencySymbol}
                        </td>
                        <td className="px-3 py-3">
                          {formatNumber(run.material_cost)} {currencySymbol}
                        </td>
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
