export const AR_LOCALE = 'ar-SY-u-nu-latn';
export const EN_LOCALE = 'en-GB-u-nu-latn';

export const displayLocale = (isArabic: boolean) =>
  isArabic ? AR_LOCALE : EN_LOCALE;

const numberFormats = new Map<number, Intl.NumberFormat>();

export function formatNumber(value: number, maximumFractionDigits = 3): string {
  if (!Number.isFinite(Number(value))) return '—';
  let formatter = numberFormats.get(maximumFractionDigits);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      numberingSystem: 'latn',
      maximumFractionDigits,
    });
    numberFormats.set(maximumFractionDigits, formatter);
  }
  return formatter.format(value);
}

// Also handle Arabic and Persian digits in stored text, such as invoice IDs.
export const normalizeEnglishNumerals = (value: string | null | undefined) =>
  (value ?? '—').replace(/[٠-٩۰-۹]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit < '۰' ? 0x0660 : 0x06f0))
  );
