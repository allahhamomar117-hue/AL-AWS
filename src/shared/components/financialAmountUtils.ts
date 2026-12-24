import { useState } from 'react';

export type FinancialCurrency = '$' | 'ل.س';

const EXCHANGE_RATE_KEY = 'alaws.last-syp-usd-rate';

const readStoredExchangeRate = (): string => {
  if (typeof window === 'undefined') return '';
  let storedRate: string;
  try {
    storedRate = window.localStorage.getItem(EXCHANGE_RATE_KEY) ?? '';
  } catch {
    return '';
  }
  const parsedRate = Number(storedRate);
  return Number.isFinite(parsedRate) && parsedRate > 0 ? storedRate : '';
};

export const convertFinancialAmountToUsd = (
  amount: string | number,
  currency: FinancialCurrency,
  exchangeRate: string | number
): number | null => {
  const parsedAmount = Number(amount);
  const parsedRate = Number(exchangeRate);
  if (
    !Number.isFinite(parsedAmount) ||
    parsedAmount < 0 ||
    String(amount).trim() === ''
  ) {
    return null;
  }
  if (currency === 'ل.س' && (!Number.isFinite(parsedRate) || parsedRate <= 0)) {
    return null;
  }
  const usdAmount =
    currency === 'ل.س' ? parsedAmount / parsedRate : parsedAmount;
  return Number(usdAmount.toFixed(2));
};

export const useFinancialAmount = (
  initialCurrency: FinancialCurrency = '$'
) => {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<FinancialCurrency>(initialCurrency);
  const [exchangeRate, setExchangeRate] = useState(readStoredExchangeRate);

  const updateExchangeRate = (nextRate: string) => {
    setExchangeRate(nextRate);
    const parsedRate = Number(nextRate);
    if (Number.isFinite(parsedRate) && parsedRate > 0) {
      try {
        window.localStorage.setItem(EXCHANGE_RATE_KEY, nextRate);
      } catch {
        // Keep the entered rate in the form even without persistent storage.
      }
    }
  };

  return {
    amount,
    setAmount,
    currency,
    setCurrency,
    exchangeRate,
    setExchangeRate: updateExchangeRate,
    usdAmount: convertFinancialAmountToUsd(amount, currency, exchangeRate),
  };
};
