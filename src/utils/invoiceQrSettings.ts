export interface InvoiceQrSettings {
  data: string | null;
  enabled: boolean;
}

const getStorageKey = (companyId: string) => `alaws:invoice-qr:${companyId}`;

export const readInvoiceQrSettings = (companyId: string): InvoiceQrSettings => {
  try {
    const stored = localStorage.getItem(getStorageKey(companyId));
    if (!stored) return { data: null, enabled: true };
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== 'object' || parsed === null) {
      return { data: null, enabled: true };
    }
    const value = parsed as Record<string, unknown>;
    return {
      data: typeof value.data === 'string' ? value.data : null,
      enabled: typeof value.enabled === 'boolean' ? value.enabled : true,
    };
  } catch {
    return { data: null, enabled: true };
  }
};

export const writeInvoiceQrSettings = (
  companyId: string,
  settings: InvoiceQrSettings
): void => {
  try {
    localStorage.setItem(getStorageKey(companyId), JSON.stringify(settings));
  } catch {
    // A disabled or full cache must not invalidate saved server settings.
  }
};
