import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LuPlus, LuMinus } from 'react-icons/lu';
import CustomerSelect from '../../shared/components/CustomerSelect';
import { SkeletonShimmer } from '../../shared/components/PageSkeleton';
import { useTenant } from '../../shared/contexts/tenantState';
import { useLang } from '../../shared/hooks/useLang';
import { formatNumber } from '../../utils/format';
import { supabase } from '../../utils/supabaseClient';

const fieldClass =
  'mt-1 h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal';

function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 10);
}

interface Receipt {
  customer_name: string;
  material_name: string;
  unit: string;
  quantity: number;
}

async function loadBalances(companyId: string, operator: boolean) {
  const balances = new Map<string, Receipt>();
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from(operator ? 'operator_other_material_deposits' : 'customer_other_material_deposits')
      .select('customer_name, material_name, unit, quantity')
      .eq('company_id', companyId)
      .order('id')
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    for (const row of data) {
      const key = JSON.stringify([row.customer_name, row.material_name, row.unit]);
      const previous = balances.get(key)?.quantity ?? 0;
      balances.set(key, { ...row, quantity: previous + Number(row.quantity) });
    }
    if (data.length < pageSize) break;
  }
  return [...balances.entries()].sort(([, a], [, b]) =>
    a.customer_name.localeCompare(b.customer_name, 'ar') ||
    a.material_name.localeCompare(b.material_name, 'ar') ||
    a.unit.localeCompare(b.unit)
  );
}

export default function OtherMaterialDeposits({ customers }: { customers: string[] }) {
  const { tr } = useLang();
  const { companyId, membership, isDemoGuest, isDemoInteractive } = useTenant();
  const operator = membership.role === 'OPERATOR';
  const [open, setOpen] = useState(false);
  const [customer, setCustomer] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const units: Record<string, string> = {
    kg: tr('كغ', 'kg'),
    piece: tr('قطعة', 'Piece'),
    box: tr('علبة', 'Box'),
    meter: tr('متر', 'Meter'),
    bag: tr('كيس', 'Bag'),
    roll: tr('رول', 'Roll'),
    other: tr('أخرى', 'Other'),
  };
  const balances = useQuery({
    queryKey: ['otherMaterialBalances', companyId, membership.role, membership.permissions?.consignments],
    queryFn: () => loadBalances(companyId, operator),
    retry: false,
  });

  async function receive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const receipt = {
      company_id: companyId,
      customer_name: customer,
      material_name: String(fields.get('material') ?? '').trim(),
      quantity: Number(fields.get('quantity')),
      unit: String(fields.get('unit')),
      movement_date: fields.get('date'),
      notes: String(fields.get('notes') ?? '').trim() || null,
    };
    if (!customers.includes(customer) || !receipt.material_name ||
        !Number.isFinite(receipt.quantity) || receipt.quantity <= 0) {
      setError(tr('اختر زبوناً وأدخل اسم المادة وكمية موجبة.', 'Select a customer and enter a material and positive quantity.'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = operator
        ? await supabase.rpc('operator_receive_other_material', receipt)
        : await supabase.from('customer_other_material_deposits').insert(receipt);
      if (result.error) {
        setError(result.error.message);
        return;
      }
      setOpen(false);
      setCustomer('');
      setSaved(true);
      await balances.refetch();
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold text-slate-800">
          {tr('أرصدة المواد الأخرى', 'Other material balances')}
        </h2>
        {(!isDemoGuest || isDemoInteractive) && (
          <button
            type="button"
            aria-expanded={open}
            disabled={saving}
            onClick={() => {
              setOpen(!open);
              setSaved(false);
              setError('');
              setCustomer('');
            }}
            className="flex h-10 items-center gap-2 rounded-lg bg-primary-700 px-4 text-sm font-bold text-white disabled:opacity-50"
          >
            {open ? <LuMinus /> : <LuPlus />}
            {tr('إضافة مواد أخرى', 'Add other materials')}
          </button>
        )}
      </div>
      {open && (
        <form onSubmit={receive} className="mt-4">
          <fieldset disabled={saving} className="grid min-w-0 gap-3 text-xs font-bold text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
            <label>
              {tr('اسم الزبون', 'Customer name')}
              <CustomerSelect required value={customer} customers={customers}
                onChange={setCustomer} disabled={!customers.length || saving} />
            </label>
            <label>
              {tr('اسم/نوع المادة', 'Material name/type')}
              <input required name="material" className={fieldClass}
                placeholder={tr('مثال: حديد، كراتين، إضافات', 'e.g. iron, cartons, additives')} />
            </label>
            <label>
              {tr('الكمية الواردة', 'Received quantity')}
              <input required name="quantity" type="number" min="0.001" step="0.001"
                max="99999999999.999" className={fieldClass} />
            </label>
            <label>
              {tr('الوحدة', 'Unit')}
              <select required name="unit" defaultValue="" className={fieldClass}>
                <option disabled value="">{tr('اختر الوحدة', 'Select unit')}</option>
                {Object.entries(units).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="min-w-0">
              {tr('التاريخ', 'Date')}
              <input required name="date" type="date" defaultValue={localToday()} className={fieldClass} />
            </label>
            <label>
              {tr('ملاحظات (اختياري)', 'Notes (optional)')}
              <input name="notes" className={fieldClass} />
            </label>
          </fieldset>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          <div className="mt-3 flex justify-end">
            <button disabled={saving || !customers.length}
              className="h-10 rounded-lg bg-primary-700 px-4 text-sm font-bold text-white disabled:opacity-50">
              {saving ? tr('جارٍ الحفظ...', 'Saving...') : tr('تسجيل الاستلام', 'Record receipt')}
            </button>
          </div>
        </form>
      )}
      {saved && <p role="status" className="mt-3 text-sm text-emerald-700">
        {tr('تم تسجيل استلام المواد الأخرى.', 'Receipt recorded.')}
      </p>}
      <div className="mt-3 border-t border-slate-200 pt-3 text-sm">
        {balances.isPending ? <SkeletonShimmer className="h-8 w-full" /> :
          balances.isError ? (
            <p role="alert" className="text-red-700">
              {tr('تعذّر تحميل أرصدة المواد الأخرى.', 'Could not load other material balances.')}
              <button type="button" className="ms-2 underline" onClick={() => void balances.refetch()}>
                {tr('إعادة المحاولة', 'Retry')}
              </button>
            </p>
          ) : !balances.data.length ? (
            <p className="text-slate-500">{tr('لا توجد مواد أخرى مسجلة.', 'No other materials recorded.')}</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {balances.data.map(([key, row]) => (
                <article key={key} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3">
                  <div className="min-w-0 wrap-break-word">
                    <p className="font-bold text-slate-800">{row.customer_name}</p>
                    <p className="text-slate-500">{row.material_name}</p>
                  </div>
                  <p className="rounded bg-slate-50 p-2 font-semibold text-primary-700 tabular-nums">
                    {formatNumber(row.quantity, 3)} {units[row.unit]}
                  </p>
                </article>
              ))}
            </div>
          )}
      </div>
    </section>
  );
}
