import { useState } from 'react';
import { supabase } from '../../utils/supabaseClient';
import { useTenant } from '../contexts/tenantState';

const CurrencyPicker = () => {
  const { appSettings, companyId, isDemoGuest, refreshTenant } = useTenant();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const currency = appSettings.currency_symbol === 'ل.س' ? 'ل.س' : '$';

  const updateCurrency = async (nextCurrency: string) => {
    if (nextCurrency === currency || isDemoGuest) return;
    setSaving(true);
    setError('');
    try {
      const { error: updateError } = await supabase
        .from('app_settings')
        .update({ currency_symbol: nextCurrency })
        .eq('id', 1)
        .eq('company_id', companyId);
      if (updateError) throw new Error(updateError.message);
      await refreshTenant();
    } catch (caught: unknown) {
      setError(
        caught instanceof Error ? caught.message : 'تعذر تحديث العملة.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700">
      <span className="sr-only">عملة المبالغ</span>
      <select
        aria-label="عملة المبالغ"
        aria-invalid={Boolean(error)}
        title={error || 'عملة المبالغ'}
        value={currency}
        disabled={saving || isDemoGuest}
        onChange={(event) => void updateCurrency(event.target.value)}
        className="max-w-24 bg-transparent text-xs font-bold outline-none disabled:opacity-60"
      >
        <option value="$">$ USD</option>
        <option value="ل.س">ل.س SYP</option>
      </select>
    </label>
  );
};

export default CurrencyPicker;