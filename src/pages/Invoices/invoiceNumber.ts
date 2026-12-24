import { normalizeEnglishNumerals } from '../../utils/format';
import { supabase } from '../../utils/supabaseClient';

export type InvoiceDocumentType = 'customer' | 'products';

export const getInvoiceNumberPrefix = (
  type: InvoiceDocumentType
): 'C' | 'P' => (type === 'products' ? 'P' : 'C');

/** Returns the next available number for one company and invoice type. */
export const getNextInvoiceNumber = async (
  companyId: string,
  type: InvoiceDocumentType
): Promise<number> => {
  const { data, error } = await supabase
    .from('invoices')
    .select('invoice_number')
    .eq('company_id', companyId)
    .eq('invoice_type', type)
    .not('invoice_number', 'is', null)
    .order('invoice_number', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (Number(data?.invoice_number) || 0) + 1;
};

export const formatDocumentNumber = (
  prefix: 'C' | 'P' | 'Q' | 'D',
  value?: number | string | null
): string => {
  const documentNumber = normalizeEnglishNumerals(String(value ?? '')).trim();
  if (!documentNumber) return `${prefix}-—`;

  const existingPrefix = documentNumber.match(/^([CPQD])-(.+)$/i);
  if (existingPrefix) {
    return `${prefix}-${existingPrefix[2]}`;
  }
  if (!/^\d+$/.test(documentNumber)) return `${prefix}-${documentNumber}`;
  return `${prefix}-${documentNumber}`;
};

export const formatInvoiceNumber = (
  invoiceNumber: number | string | null | undefined,
  type: InvoiceDocumentType
): string => formatDocumentNumber(getInvoiceNumberPrefix(type), invoiceNumber);
