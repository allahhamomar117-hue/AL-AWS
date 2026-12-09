import { supabase } from '../../utils/supabaseClient';

/** أول رقم فاتورة بالنظام: ترقيم بسيط يبدأ من 1 */
export const FIRST_INVOICE_NUMBER = 1;

/**
 * يحسب رقم الفاتورة التسلسلي التالي: أكبر رقم مستخدم + 1، وأقلها 1.
 *
 * يراعي أعلى رقم مستخدم والرقم الابتدائي المضبوط في إعدادات الشركة.
 */
export const getNextInvoiceNumber = async (): Promise<number> => {
  const { data, error } = await supabase
    .from('invoices')
    .select('invoice_number')
    .not('invoice_number', 'is', null)
    .order('invoice_number', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);

  const maxUsed = Number(data?.invoice_number) || 0;
  const { data: settings, error: settingsError } = await supabase
    .from('invoice_settings')
    .select('invoice_counter')
    .eq('id', 1)
    .maybeSingle();
  if (settingsError) throw new Error(settingsError.message);
  const configuredNext =
    Number(settings?.invoice_counter) || FIRST_INVOICE_NUMBER;

  return Math.max(maxUsed + 1, configuredNext, FIRST_INVOICE_NUMBER);
};

/** يقدّم العداد ليشير إلى الفاتورة القادمة بعد استخدام رقم معيّن */
export const syncInvoiceCounter = async (
  usedNumber: number
): Promise<number> => {
  const next = usedNumber + 1;

  const { error } = await supabase
    .from('invoice_settings')
    .update({ invoice_counter: next })
    .eq('id', 1);

  if (error) throw new Error(error.message);

  return next;
};

/**
 * نص رقم الفاتورة للعرض.
 * الفواتير القديمة قد لا تحمل invoice_number، فنعرض جزءاً من الـ id
 * بدل ما يظهر "#" فارغ.
 */
export const formatInvoiceNumber = (
  invoiceNumber?: number | string | null,
  id?: string | number | null
): string => {
  const parsed = Number(invoiceNumber);
  if (Number.isFinite(parsed) && parsed > 0) return `#${parsed}`;

  // بعض الفواتير القديمة تحمل رقماً نصياً غير رقمي
  if (typeof invoiceNumber === 'string' && invoiceNumber.trim()) {
    return `#${invoiceNumber.trim()}`;
  }

  const fallbackId = String(id ?? '').trim();
  if (fallbackId) return `#${fallbackId.slice(0, 8)}`;

  return '—';
};
