import {
  convertFinancialAmountToUsd,
  type FinancialCurrency,
} from './financialAmountUtils';
import { useLang } from '../hooks/useLang';

interface FinancialCurrencyControlsProps {
  currency: FinancialCurrency;
  exchangeRate: string;
  onCurrencyChange: (currency: FinancialCurrency) => void;
  onExchangeRateChange: (exchangeRate: string) => void;
}

export const FinancialCurrencyControls = ({
  currency,
  exchangeRate,
  onCurrencyChange,
  onExchangeRateChange,
}: FinancialCurrencyControlsProps) => {
  const { tr } = useLang();
  return (
  <div className="space-y-2">
    <label className="block text-xs font-semibold text-slate-600">
      {tr('عملة الإدخال', 'Input currency')}
      <select
        value={currency}
        onChange={(event) =>
          onCurrencyChange(event.target.value as FinancialCurrency)
        }
        className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
      >
        <option value="$">$ {tr('دولار أمريكي', 'US Dollar')}</option>
        <option value="ل.س">
          {tr('ل.س ليرة سورية', 'SYP - Syrian Pound')}
        </option>
      </select>
    </label>
    {currency === 'ل.س' && (
      <label className="block text-xs font-semibold text-slate-600">
        {tr('سعر الصرف (ل.س لكل $1)', 'Exchange rate (SYP per $1)')}
        <input
          required
          type="number"
          min="0.01"
          step="0.01"
          value={exchangeRate}
          onChange={(event) => onExchangeRateChange(event.target.value)}
          className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
        />
      </label>
    )}
  </div>
  );
};

interface FinancialAmountInputProps {
  label: string;
  amount: string;
  onAmountChange: (amount: string) => void;
  currency: FinancialCurrency;
  exchangeRate: string;
  onCurrencyChange: (currency: FinancialCurrency) => void;
  onExchangeRateChange: (exchangeRate: string) => void;
  showCurrencyControls?: boolean;
  required?: boolean;
  min?: string;
  amountClassName?: string;
}

const FinancialAmountInput = ({
  label,
  amount,
  onAmountChange,
  currency,
  exchangeRate,
  onCurrencyChange,
  onExchangeRateChange,
  showCurrencyControls = true,
  required = true,
  min = '0.01',
  amountClassName = '',
}: FinancialAmountInputProps) => {
  const { tr } = useLang();
  const displayCurrency = currency === 'ل.س' ? tr('ل.س', 'SYP') : currency;
  const usdAmount = convertFinancialAmountToUsd(amount, currency, exchangeRate);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
        {label} ({displayCurrency})
        <input
          required={required}
          type="number"
          min={min}
          step="0.01"
          value={amount}
          onChange={(event) => onAmountChange(event.target.value)}
          className={`mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 outline-none focus:border-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 ${amountClassName}`}
        />
      </label>
      {showCurrencyControls && (
        <FinancialCurrencyControls
          currency={currency}
          exchangeRate={exchangeRate}
          onCurrencyChange={onCurrencyChange}
          onExchangeRateChange={onExchangeRateChange}
        />
      )}
      {currency === 'ل.س' && (
        <p className="print:hidden text-xs font-semibold text-slate-500">
          {usdAmount === null
            ? tr(
                'أدخل سعر الصرف لعرض المعادل بالدولار.',
                'Enter the exchange rate to show the USD equivalent.'
              )
            : `≈ $${usdAmount.toFixed(2)}`}
        </p>
      )}
    </div>
  );
};

export default FinancialAmountInput;
