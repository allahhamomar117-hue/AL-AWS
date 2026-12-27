import { normalizeEnglishNumerals, formatNumber } from '../../utils/format';
import { machineDisplayName } from '../../utils/machineName';
import { useEffect, useState, type FormEvent } from 'react';
import { LuCheck, LuTrash2 } from 'react-icons/lu';
import { SkeletonShimmer } from '../../shared/components/PageSkeleton';
import { useTenant } from '../../shared/contexts/tenantState';
import CustomerSelect from '../../shared/components/CustomerSelect';
import { supabase } from '../../utils/supabaseClient';
import { useLang } from '../../shared/hooks/useLang';

interface TrialMachine {
  id: string;
  name: string;
}

interface TrialCustomer {
  name: string;
}

interface MoldTrial {
  id: string;
  company_id: string;
  customer_name: string;
  mold_name: string;
  machine_name: string;
  amount: number;
  currency: '$' | 'ل.س';
  payment_status: 'paid' | 'unpaid';
  trial_date: string;
  technical_note: string | null;
}

const TRIAL_COLUMNS =
  'id, company_id, customer_name, mold_name, machine_name, amount, currency, payment_status, trial_date, technical_note';
const TODAY = new Date().toISOString().slice(0, 10);

const MoldTrialsSection = () => {
  const { tr } = useLang();
  const {
    companyId,
    isDemoGuest,
    isDemoInteractive,
    notifyDemoBlocked,
    membership,
  } = useTenant();
  const canDeleteTrials =
    membership.role === 'ADMIN' || membership.role === 'SUPER_ADMIN';
  const [trials, setTrials] = useState<MoldTrial[]>([]);
  const [machines, setMachines] = useState<TrialMachine[]>([]);
  const [customers, setCustomers] = useState<TrialCustomer[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [moldName, setMoldName] = useState('');
  const [machineId, setMachineId] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'$' | 'ل.س'>('$');
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'unpaid'>('paid');
  const [trialDate, setTrialDate] = useState(TODAY);
  const [technicalNote, setTechnicalNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const loadTrialsData = async () => {
      setLoading(true);
      const [trialResult, machineResult, customerResult] = await Promise.all([
        supabase
          .from('mold_trials')
          .select(TRIAL_COLUMNS)
          .eq('company_id', companyId)
          .order('trial_date', { ascending: false }),
        supabase
          .from('machines')
          .select('id, name')
          .eq('company_id', companyId)
          .order('name'),
        supabase
          .from('customers')
          .select('name')
          .eq('company_id', companyId)
          .order('name'),
      ]);
      if (!active) return;
      const failedResult =
        trialResult.error ?? machineResult.error ?? customerResult.error;
      if (failedResult) setError(failedResult.message);
      setTrials((trialResult.data ?? []) as unknown as MoldTrial[]);
      const loadedMachines = (machineResult.data ??
        []) as unknown as TrialMachine[];
      setMachines(loadedMachines);
      setMachineId((current) => current || loadedMachines[0]?.id || '');
      setCustomers((customerResult.data ?? []) as unknown as TrialCustomer[]);
      setLoading(false);
    };
    void loadTrialsData();
    return () => {
      active = false;
    };
  }, [companyId]);

  const totalReceipts = trials.reduce(
    (total, trial) =>
      trial.payment_status === 'paid' && trial.currency === '$'
        ? total + Number(trial.amount)
        : total,
    0
  );
  const paidLocalReceipts = trials.reduce(
    (total, trial) =>
      trial.payment_status === 'paid' && trial.currency === 'ل.س'
        ? total + Number(trial.amount)
        : total,
    0
  );

  const saveTrial = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isDemoGuest && !isDemoInteractive) {
      notifyDemoBlocked();
      return;
    }
    const selectedMachine = machines.find(
      (machine) => machine.id === machineId
    );
    const parsedAmount = Number(amount);
    if (
      !customers.some((customer) => customer.name === customerName) ||
      !moldName.trim() ||
      !selectedMachine ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount < 0
    ) {
      setError(
        tr(
          'أكمل بيانات الزبون والقالب والماكينة وأدخل مبلغاً صحيحاً.',
          'Complete the customer, mold, machine, and a valid amount.'
        )
      );
      return;
    }

    setSaving(true);
    setError('');
    setNotice('');
    const { data, error: insertError } = await supabase
      .from('mold_trials')
      .insert({
        company_id: companyId,
        customer_name: customerName.trim(),
        mold_name: moldName.trim(),
        machine_name: selectedMachine.name,
        amount: parsedAmount,
        currency,
        payment_status: paymentStatus,
        trial_date: trialDate,
        technical_note: technicalNote.trim() || null,
      })
      .select(TRIAL_COLUMNS)
      .single();
    if (insertError) {
      setError(insertError.message);
    } else if (data) {
      setTrials((current) => [data as unknown as MoldTrial, ...current]);
      setCustomerName('');
      setMoldName('');
      setAmount('');
      setPaymentStatus('paid');
      setTrialDate(TODAY);
      setTechnicalNote('');
      setNotice(tr('تم تسجيل تجربة القالب.', 'Mold trial recorded.'));
    }
    setSaving(false);
  };

  const togglePaymentStatus = async (trial: MoldTrial) => {
    if (isDemoGuest && !isDemoInteractive) return;
    const nextStatus = trial.payment_status === 'paid' ? 'unpaid' : 'paid';
    const { error: updateError } = await supabase
      .from('mold_trials')
      .update({ payment_status: nextStatus })
      .eq('id', trial.id)
      .eq('company_id', companyId);
    if (updateError) setError(updateError.message);
    else
      setTrials((current) =>
        current.map((item) =>
          item.id === trial.id ? { ...item, payment_status: nextStatus } : item
        )
      );
  };

  const deleteTrial = async (trial: MoldTrial) => {
    if (
      (isDemoGuest && !isDemoInteractive) ||
      !canDeleteTrials ||
      !window.confirm(
        tr(
          `هل تريد حذف تجربة القالب «${trial.mold_name}»؟`,
          `Delete the mold trial for "${trial.mold_name}"?`
        )
      )
    )
      return;
    const { error: deleteError } = await supabase
      .from('mold_trials')
      .delete()
      .eq('id', trial.id)
      .eq('company_id', companyId);
    if (deleteError) setError(deleteError.message);
    else {
      setTrials((current) => current.filter((item) => item.id !== trial.id));
      setNotice(tr('تم حذف سجل التجربة.', 'Mold trial deleted.'));
    }
  };

  return (
    <section className="mb-8 space-y-4 rounded-2xl border border-primary/15 bg-surface p-4 shadow-sm dark:bg-primaryDark sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-primary dark:text-surface">
            {tr('تجريب القوالب على الماكينات', 'Mold machine trials')}
          </h2>
          <p className="mt-1 text-xs text-secondary dark:text-secondaryLight">
            {tr(
              'متابعة أجور التجريب وحالات تحصيلها.',
              'Track trial charges and payment status.'
            )}
          </p>
        </div>
        {isDemoGuest && !isDemoInteractive && (
          <span className="rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
            {tr('وضع المعاينة للقراءة فقط', 'Read-only preview')}
          </span>
        )}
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

      <div className="grid gap-3 sm:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white p-3 dark:border-primary/20 dark:bg-primary">
          <p className="text-xs font-bold text-secondary dark:text-secondaryLight">
            {tr('عدد التجارب المنفذة', 'Trials completed')}
          </p>
          <p className="mt-1 text-2xl font-black text-primary dark:text-surface">
            {trials.length}
          </p>
        </article>
        <article className="rounded-xl border border-slate-200 bg-white p-3 dark:border-primary/20 dark:bg-primary">
          <p className="text-xs font-bold text-secondary dark:text-secondaryLight">
            {tr('إجمالي المقبوضات من تجريب القوالب', 'Total mold trial receipts')}
          </p>
          <p className="mt-1 text-lg font-black text-emerald-700 dark:text-emerald-300">
            {formatNumber(totalReceipts, 2)}{' '}
            $
          </p>
          {paidLocalReceipts > 0 && (
            <p className="mt-1 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              {formatNumber(paidLocalReceipts, 2)}{' '}
              {tr('ل.س', 'SYP')}
            </p>
          )}
        </article>
      </div>

      {(!isDemoGuest || isDemoInteractive) && (
        <form
          onSubmit={saveTrial}
          className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-4"
        >
          <h3 className="mb-3 text-sm font-black text-slate-800">
            {tr('تسجيل تجربة قالب جديدة', 'Record a new mold trial')}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-bold text-slate-600">
              {tr('اسم الزبون', 'Customer')}
              <CustomerSelect
                required
                value={customerName}
                customers={customers.map((customer) => customer.name)}
                onChange={setCustomerName}
                disabled={customers.length === 0}
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('اسم القالب المُجرَّب', 'Mold being tested')}
              <input
                required
                value={moldName}
                onChange={(event) => setMoldName(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('الماكينة المستخدمة', 'Machine')}
              <select
                required
                value={machineId}
                onChange={(event) => setMachineId(event.target.value)}
                disabled={machines.length === 0}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal disabled:bg-slate-100"
              >
                <option value="">
                  {machines.length
                    ? tr('اختر ماكينة', 'Choose a machine')
                    : tr('أضف ماكينة من الإعدادات أولاً', 'Add a machine in settings first')}
                </option>
                {machines.map((machine) => (
                  <option key={machine.id} value={machine.id}>
                    {normalizeEnglishNumerals(machine.name)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('المبلغ المقبوض', 'Amount received')}
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('العملة', 'Currency')}
              <select
                value={currency}
                onChange={(event) =>
                  setCurrency(event.target.value as '$' | 'ل.س')
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
              >
                <option value="$">{tr('دولار ($)', 'US Dollar ($)')}</option>
                <option value="ل.س">{tr('ليرة سورية (ل.س)', 'Syrian Pound (SYP)')}</option>
              </select>
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('حالة الدفع', 'Payment status')}
              <select
                value={paymentStatus}
                onChange={(event) =>
                  setPaymentStatus(event.target.value as 'paid' | 'unpaid')
                }
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
              >
                <option value="paid">{tr('مدفوع', 'Paid')}</option>
                <option value="unpaid">{tr('غير مدفوع', 'Unpaid')}</option>
              </select>
            </label>
            <label className="text-xs font-bold text-slate-600">
              {tr('تاريخ التجربة', 'Trial date')}
              <input
                required
                type="date"
                value={trialDate}
                onChange={(event) => setTrialDate(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
              />
            </label>
            <label className="text-xs font-bold text-slate-600 lg:col-span-1">
              {tr('ملاحظة فنية', 'Technical note')}
              <input
                value={technicalNote}
                onChange={(event) => setTechnicalNote(event.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal"
              />
            </label>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={saving || machines.length === 0}
              className="h-10 rounded-lg bg-primary-600 px-4 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
            >
              {saving
                ? tr('جارٍ التسجيل...', 'Recording...')
                : tr('حفظ التجربة', 'Save trial')}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-primary/20 dark:bg-primary">
        {loading ? (
          <div role="status" aria-busy="true" className="space-y-3 p-4">
            {Array.from({ length: 5 }, (_, index) => (
              <SkeletonShimmer key={index} className="h-8 w-full" />
            ))}
          </div>
        ) : trials.length === 0 ? (
          <p className="p-4 text-sm text-slate-500">
            {tr('لا توجد تجارب قوالب مسجلة.', 'No mold trials recorded.')}
          </p>
        ) : (
          <table className="w-full min-w-190 text-start text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-primaryDark">
              <tr>
                <th className="px-3 py-3 font-bold">{tr('التاريخ', 'Date')}</th>
                <th className="px-3 py-3 font-bold">{tr('الزبون والقالب', 'Customer and mold')}</th>
                <th className="px-3 py-3 font-bold">{tr('الماكينة', 'Machine')}</th>
                <th className="px-3 py-3 font-bold">{tr('الأجرة', 'Charge')}</th>
                <th className="px-3 py-3 font-bold">{tr('الدفع', 'Payment')}</th>
                {(!isDemoGuest || isDemoInteractive) && (
                  <th className="px-3 py-3 font-bold">{tr('الإجراءات', 'Actions')}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-primary/20">
              {trials.map((trial) => (
                <tr key={trial.id}>
                  <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                    {trial.trial_date}
                  </td>
                  <td className="px-3 py-3">
                    <p className="font-bold text-slate-800 dark:text-surface">
                      {trial.customer_name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {trial.mold_name}
                    </p>
                    {trial.technical_note && (
                      <p className="mt-1 max-w-64 text-xs text-slate-500">
                        {trial.technical_note}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-3 text-slate-700 dark:text-secondaryLight">
                    {machineDisplayName(trial.machine_name)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-bold text-slate-800 dark:text-surface">
                    {formatNumber(Number(trial.amount), 2)}{' '}
                    {trial.currency === 'ل.س' ? tr('ل.س', 'SYP') : trial.currency}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${trial.payment_status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}
                    >
                      {trial.payment_status === 'paid'
                        ? tr('مدفوع', 'Paid')
                        : tr('غير مدفوع', 'Unpaid')}
                    </span>
                  </td>
                  {(!isDemoGuest || isDemoInteractive) && (
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void togglePaymentStatus(trial)}
                          title={tr('تغيير حالة الدفع', 'Change payment status')}
                          aria-label={`${tr('تغيير حالة دفع تجربة', 'Change payment status for trial')} ${trial.mold_name}`}
                          className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                        >
                          <LuCheck />{' '}
                          {trial.payment_status === 'paid'
                            ? tr('إلغاء الدفع', 'Mark unpaid')
                            : tr('تسجيل الدفع', 'Mark paid')}
                        </button>
                        {canDeleteTrials && (
                          <button
                            type="button"
                            onClick={() => void deleteTrial(trial)}
                            title={tr('حذف سجل التجربة', 'Delete trial record')}
                            aria-label={`${tr('حذف تجربة', 'Delete trial')} ${trial.mold_name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <LuTrash2 />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
};

export default MoldTrialsSection;
