import { formatNumber } from '../../utils/format';

export function salesDate(value: string | Date, separator = ' / ') {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return date
    .toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone:
        typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
          ? 'UTC'
          : undefined,
    })
    .replaceAll('/', separator);
}

export function salesMoney(value: number, currency: string, digits = 2) {
  const amount = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Math.min(2, digits),
    maximumFractionDigits: digits,
  }).format(value);
  return currency === '$' ? '$' + amount : amount + ' ' + currency;
}

export function statementMoney(value: number, currency: string) {
  const amount = formatNumber(value);
  return currency === '$' ? '$' + amount : amount + ' ' + currency;
}
