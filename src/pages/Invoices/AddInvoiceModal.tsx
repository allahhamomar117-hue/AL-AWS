import { AR_LOCALE, formatNumber } from '../../utils/format';
import { machineDisplayName } from '../../utils/machineName';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLang } from '../../shared/hooks/useLang';
import {
  LuFilePlus,
  LuTrash2,
  LuPlus,
  LuTruck,
  LuSearch,
  LuX,
} from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient';
import { useTenant } from '../../shared/contexts/tenantState';
import { SkeletonShimmer } from '../../shared/components/PageSkeleton';
import CustomerSelect from '../../shared/components/CustomerSelect';
import FinancialAmountInput, {
  FinancialCurrencyControls,
} from '../../shared/components/FinancialAmountInput';
import { useFinancialAmount } from '../../shared/components/financialAmountUtils';
import { formatDocumentNumber } from './invoiceNumber';

// تحديث الواجهة لتدعم مصفوفة من المنتجات بدلاً من منتج واحد
export interface InvoiceItem {
  product_id?: number | null;
  item_title: string;
  item_subtitle: string;
  item_reference: string;
  item_material_type: string;
  item_material_qty: string;
  item_weight: string;
  item_time: string;
  item_total_time: string;
  item_quantity: number;
  item_price: number;
}

export interface NewInvoiceFormData {
  customer_id: string;
  client_name: string;
  client_address: string;
  discount: number;
  notes: string;
  amount: number;
  usd_amount: number;
  vehicle_number?: string;
  delivery_note_id?: string;
  delivery_note_reference?: string;
  delivery_signature_data_url?: string;
  delivery_signer_name?: string;
  delivery_signed_at?: string;
  delivery_note_ids?: string[];
  items: InvoiceItem[]; // تحويل المنتجات إلى مصفوفة
}

export interface InvoicePrefill {
  customerName: string;
  items: InvoiceItem[];
  notes?: string;
  vehicleNumber?: string;
  deliveryNoteId?: string;
  deliveryNoteReference?: string;
  deliverySignatureDataUrl?: string;
  deliverySignerName?: string;
  deliverySignedAt?: string;
}

interface AddInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: InvoicePrefill | null;
  initialInvoiceType?: 'products' | 'customer';
  /** ترجع true عند الحفظ الناجح؛ نبقي المودال مفتوحاً إذا فشلت العملية */
  onSave: (invoiceData: NewInvoiceFormData) => Promise<boolean> | void;
}

interface DatabaseCustomer {
  id: string;
  name: string;
  location: string | null;
}

interface DatabaseProduct {
  id: number;
  name: string;
  stock: number;
}

interface InvoiceQuote {
  id: string;
  document_number: number;
  title: string;
  intro_text: string;
  customer_name: string;
  quote_date: string;
  created_at: string;
}

interface InvoiceQuoteItem {
  id: string;
  price_quote_id: string;
  item_name: string;
  machine_name: string;
  production_hours: number;
  total_kg: number;
  machine_rent: number;
  note: string | null;
}

interface InvoiceDeliveryNote {
  id: string;
  document_number: number;
  customer_name: string;
  production_run_id: string | null;
  quantity_kg: number;
  quantity_pieces: number;
  delivery_date: string;
  product_name: string;
}

type DeliveryNoteRow = InvoiceDeliveryNote;

interface ProductionRunProduct {
  id: string;
  product_name: string;
}

type InvoiceType = 'products' | 'customer';

const deliveryNotePageSize = 500;

const normalizeCustomerName = (name: string | null | undefined) =>
  (name ?? '').trim().toLowerCase();

const AddInvoiceModal: React.FC<AddInvoiceModalProps> = ({
  isOpen,
  onClose,
  initialData,
  initialInvoiceType = 'customer',
  onSave,
}) => {
  const { t, tr } = useLang();
  const { companyId } = useTenant();
  const financialAmount = useFinancialAmount();
  const currencySymbol = financialAmount.currency;
  const [dbCustomers, setDbCustomers] = useState<DatabaseCustomer[]>([]);
  const [lookupError, setLookupError] = useState('');
  const [loadingCustomers, setLoadingCustomers] = useState<boolean>(false);

  const [dbProducts, setDbProducts] = useState<DatabaseProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(false);
  const [invoiceQuotes, setInvoiceQuotes] = useState<InvoiceQuote[]>([]);
  const [invoiceQuoteItems, setInvoiceQuoteItems] = useState<
    InvoiceQuoteItem[]
  >([]);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [selectedImportQuoteId, setSelectedImportQuoteId] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState<InvoiceDeliveryNote[]>([]);
  const [loadingDeliveryNotes, setLoadingDeliveryNotes] = useState(false);
  const [deliveryNotesError, setDeliveryNotesError] = useState('');
  const [isDeliveryNotePickerOpen, setIsDeliveryNotePickerOpen] =
    useState(false);
  const [deliveryNoteSearch, setDeliveryNoteSearch] = useState('');
  const [selectedDeliveryNoteIds, setSelectedDeliveryNoteIds] = useState<
    string[]
  >([]);
  const [deliveryNoteSelectionError, setDeliveryNoteSelectionError] =
    useState('');

  const [invoiceType, setInvoiceType] =
    useState<InvoiceType>(initialInvoiceType);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedCustomerName, setSelectedCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState<string | number>('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [deliveryNoteId, setDeliveryNoteId] = useState('');
  const [deliveryNoteReference, setDeliveryNoteReference] = useState('');
  const [deliverySignatureDataUrl, setDeliverySignatureDataUrl] = useState('');
  const [deliverySignerName, setDeliverySignerName] = useState('');
  const [deliverySignedAt, setDeliverySignedAt] = useState('');

  // دالة للحصول على منتج فارغ لتهيئته
  const getEmptyItem = (): InvoiceItem => ({
    product_id: null,
    item_title: '',
    item_subtitle: '',
    item_reference: '',
    item_material_type: '',
    item_material_qty: '',
    item_weight: '',
    item_time: '',
    item_total_time: '',
    item_quantity: 1,
    item_price: 0,
  });

  // حالة لتخزين قائمة المنتجات المضافة
  const [items, setItems] = useState<InvoiceItem[]>([getEmptyItem()]);

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      if (!isOpen) return;

      setLookupError('');
      setLoadingCustomers(true);
      setLoadingProducts(true);
      setLoadingQuotes(true);

      try {
        const { data: customersData, error: customersError } = await supabase
          .from('customers')
          .select('id, name, location')
          .eq('company_id', companyId)
          .order('name', { ascending: true });

        if (!active) return;
        setDbCustomers(customersData ?? []);

        const { data: productsData, error: productsError } = await supabase
          .from('products')
          .select('id, name, stock')
          .eq('company_id', companyId)
          .order('name', { ascending: true });

        if (!active) return;
        setDbProducts(productsData ?? []);

        const [quotesResult, quoteItemsResult] = await Promise.all([
          supabase
            .from('price_quotes')
            .select(
              'id, document_number, title, intro_text, customer_name, quote_date, created_at'
            )
            .eq('company_id', companyId)
            .order('quote_date', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase
            .from('price_quote_items')
            .select(
              'id, price_quote_id, item_name, machine_name, production_hours, total_kg, machine_rent, note'
            )
            .eq('company_id', companyId),
        ]);
        if (!active) return;
        if (
          customersError ||
          productsError ||
          quotesResult.error ||
          quoteItemsResult.error
        ) {
          setLookupError(
            'تعذر تحميل بعض بيانات العملاء أو المنتجات أو عروض الأسعار. أعد المحاولة قبل المتابعة.'
          );
        }
        setInvoiceQuotes(
          (quotesResult.data ?? []) as unknown as InvoiceQuote[]
        );
        setInvoiceQuoteItems(
          (quoteItemsResult.data ?? []) as unknown as InvoiceQuoteItem[]
        );
      } catch (err) {
        if (!active) return;
        setLookupError('تعذر تحميل بيانات الفاتورة.');
        console.error('Unexpected error:', err);
      }

      setLoadingCustomers(false);
      setLoadingProducts(false);
      setLoadingQuotes(false);
    };

    void fetchData();
    return () => {
      active = false;
    };
  }, [isOpen, companyId]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const loadAvailableDeliveryNotes = async () => {
      setLoadingDeliveryNotes(true);
      setDeliveryNotesError('');
      const rows: DeliveryNoteRow[] = [];
      for (let offset = 0; ; offset += deliveryNotePageSize) {
        const { data, error } = await supabase
          .from('delivery_notes')
          .select(
            'id, document_number, customer_name, product_name, production_run_id, quantity_kg, quantity_pieces, delivery_date'
          )
          .eq('company_id', companyId)
          .is('invoice_id', null)
          .order('delivery_date', { ascending: false })
          .order('id', { ascending: true })
          .range(offset, offset + deliveryNotePageSize - 1);

        if (!active) return;
        if (error) {
          setDeliveryNotesError(`تعذر تحميل إشعارات التسليم: ${error.message}`);
          setLoadingDeliveryNotes(false);
          return;
        }

        const page = (data ?? []) as unknown as DeliveryNoteRow[];
        rows.push(...page);
        if (page.length < deliveryNotePageSize) break;
      }

      const runIds = [
        ...new Set(
          rows.flatMap((note) =>
            note.production_run_id ? [note.production_run_id] : []
          )
        ),
      ];
      const runs: ProductionRunProduct[] = [];
      for (
        let index = 0;
        index < runIds.length;
        index += deliveryNotePageSize
      ) {
        const { data: runsData, error: runsError } = await supabase
          .from('production_runs')
          .select('id, product_name')
          .eq('company_id', companyId)
          .in('id', runIds.slice(index, index + deliveryNotePageSize));
        if (!active) return;
        if (runsError) {
          setDeliveryNotesError(
            `تعذر تحميل أصناف إشعارات التسليم: ${runsError.message}`
          );
          setLoadingDeliveryNotes(false);
          return;
        }
        runs.push(...((runsData ?? []) as unknown as ProductionRunProduct[]));
      }
      const productsByRunId = new Map(
        runs.map((run) => [run.id, run.product_name])
      );

      setDeliveryNotes(
        rows.map((note) => ({
          ...note,
          product_name:
            note.product_name ||
            (note.production_run_id
              ? productsByRunId.get(note.production_run_id)
              : null) ||
            '—',
        }))
      );
      setLoadingDeliveryNotes(false);
    };
    void loadAvailableDeliveryNotes();
    return () => {
      active = false;
    };
  }, [isOpen, companyId]);

  useEffect(() => {
    if (isOpen && !initialData) setInvoiceType(initialInvoiceType);
  }, [initialData, initialInvoiceType, isOpen]);

  useEffect(() => {
    if (!isOpen || !initialData || loadingCustomers) return;
    const matchedCustomer = dbCustomers.find(
      (customer) =>
        (customer.name ?? '').trim().toLocaleLowerCase() ===
        initialData.customerName.trim().toLocaleLowerCase()
    );
    setSelectedCustomerName(matchedCustomer?.name ?? '');
    setInvoiceType('customer');
    setItems(initialData.items.map((item) => ({ ...item })));
    setDiscount('');
    setNotes(initialData.notes ?? '');
    setVehicleNumber(initialData.vehicleNumber ?? '');
    setDeliveryNoteId(initialData.deliveryNoteId ?? '');
    setDeliveryNoteReference(initialData.deliveryNoteReference ?? '');
    setDeliverySignatureDataUrl(initialData.deliverySignatureDataUrl ?? '');
    setDeliverySignerName(initialData.deliverySignerName ?? '');
    setDeliverySignedAt(initialData.deliverySignedAt ?? '');
    setSelectedImportQuoteId('');
    setSelectedDeliveryNoteIds([]);
  }, [isOpen, initialData, loadingCustomers, dbCustomers]);

  if (!isOpen) return null;

  const handleCloseModal = () => {
    setInvoiceType(initialInvoiceType);
    setItems([getEmptyItem()]); // إعادة التهيئة عند الإغلاق
    setSelectedCustomerName('');
    financialAmount.setCurrency('$');
    financialAmount.setAmount('');
    setVehicleNumber('');
    setDeliveryNoteId('');
    setDeliveryNoteReference('');
    setDeliverySignatureDataUrl('');
    setDeliverySignerName('');
    setDeliverySignedAt('');
    setSelectedDeliveryNoteIds([]);
    setIsDeliveryNotePickerOpen(false);
    setDeliveryNoteSearch('');
    setDeliveryNoteSelectionError('');
    onClose();
  };

  // دالة لتحديث حقل معين داخل منتج محدد في المصفوفة
  const handleItemChange = (
    index: number,
    field: keyof InvoiceItem,
    value: InvoiceItem[keyof InvoiceItem]
  ) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  };

  const addNewItem = () => {
    setItems([...items, getEmptyItem()]);
  };

  const removeItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index);
    setItems(newItems);
  };

  const filteredInvoiceQuotes = invoiceQuotes.filter(
    (quote) =>
      !selectedCustomerName ||
      (quote.customer_name ?? '').trim().toLocaleLowerCase() ===
        selectedCustomerName.trim().toLocaleLowerCase()
  );

  const visibleDeliveryNotes = deliveryNotes.filter((note) => {
    const matchesCustomer =
      !selectedCustomerName ||
      normalizeCustomerName(note.customer_name) ===
        normalizeCustomerName(selectedCustomerName);
    const search = deliveryNoteSearch.trim().toLowerCase();
    const matchesSearch =
      !search ||
      `${note.customer_name} ${note.document_number} ${formatDocumentNumber(
        'D',
        note.document_number
      )}`
        .toLowerCase()
        .includes(search);
    return matchesCustomer && matchesSearch;
  });
  const selectedDeliveryNotes = deliveryNotes.filter((note) =>
    selectedDeliveryNoteIds.includes(note.id)
  );
  const selectedDeliveryNoteReferences = [...selectedDeliveryNotes]
    .sort((first, second) => first.document_number - second.document_number)
    .map((note) => formatDocumentNumber('D', note.document_number))
    .join(', ');
  const selectedDeliveryWeight = selectedDeliveryNotes.reduce(
    (total, note) => total + (Number(note.quantity_kg) || 0),
    0
  );
  const selectedDeliveryPieces = selectedDeliveryNotes.reduce(
    (total, note) => total + (Number(note.quantity_pieces) || 0),
    0
  );

  const toggleDeliveryNote = (note: InvoiceDeliveryNote) => {
    setDeliveryNoteSelectionError('');
    if (selectedDeliveryNoteIds.includes(note.id)) {
      setSelectedDeliveryNoteIds((current) =>
        current.filter((id) => id !== note.id)
      );
      return;
    }
    if (
      selectedDeliveryNotes.some(
        (selectedNote) =>
          normalizeCustomerName(selectedNote.customer_name) !==
          normalizeCustomerName(note.customer_name)
      )
    ) {
      setDeliveryNoteSelectionError(
        'لا يمكن دمج إشعارات تسليم تخص زبونين مختلفين في فاتورة واحدة.'
      );
      return;
    }
    setSelectedDeliveryNoteIds((current) => [...current, note.id]);
  };

  const toggleAllVisibleDeliveryNotes = () => {
    setDeliveryNoteSelectionError('');
    if (selectedDeliveryNoteIds.length > 0) {
      setSelectedDeliveryNoteIds([]);
      return;
    }
    const visibleIds = visibleDeliveryNotes.map((note) => note.id);
    const visibleCustomers = new Set(
      visibleDeliveryNotes.map((note) =>
        normalizeCustomerName(note.customer_name)
      )
    );
    if (visibleCustomers.size > 1) {
      setDeliveryNoteSelectionError(
        'اختر زبوناً واحداً بالبحث أولاً، فلا يمكن إصدار فاتورة تضم أكثر من زبون.'
      );
      return;
    }
    const selectedCustomer =
      selectedDeliveryNotes[0]?.customer_name ??
      visibleDeliveryNotes[0]?.customer_name;
    if (
      selectedCustomer &&
      visibleDeliveryNotes.some(
        (note) =>
          normalizeCustomerName(note.customer_name) !==
          normalizeCustomerName(selectedCustomer)
      )
    ) {
      setDeliveryNoteSelectionError(
        'لا يمكن دمج إشعارات تسليم تخص زبونين مختلفين في فاتورة واحدة.'
      );
      return;
    }
    setSelectedDeliveryNoteIds((current) => [
      ...new Set([...current, ...visibleIds]),
    ]);
  };

  const handleCustomerChange = (customerName: string) => {
    const selectedNoteCustomer = selectedDeliveryNotes[0]?.customer_name;
    if (
      selectedNoteCustomer &&
      customerName &&
      normalizeCustomerName(selectedNoteCustomer) !==
        normalizeCustomerName(customerName)
    ) {
      setDeliveryNoteSelectionError(
        'أزل إشعارات الزبون المحدد قبل تغيير الزبون في الفاتورة.'
      );
      return;
    }
    setDeliveryNoteSelectionError('');
    setSelectedCustomerName(customerName);
  };

  const addSelectedDeliveryNotes = () => {
    if (selectedDeliveryNotes.length === 0) {
      setDeliveryNoteSelectionError('حدد إشعار تسليم واحداً على الأقل.');
      return;
    }
    const customerName = selectedDeliveryNotes[0].customer_name;
    if (
      selectedDeliveryNotes.some(
        (note) =>
          normalizeCustomerName(note.customer_name) !==
          normalizeCustomerName(customerName)
      )
    ) {
      setDeliveryNoteSelectionError(
        'لا يمكن دمج إشعارات تسليم تخص زبونين مختلفين في فاتورة واحدة.'
      );
      return;
    }
    if (
      selectedCustomerName &&
      normalizeCustomerName(selectedCustomerName) !==
        normalizeCustomerName(customerName)
    ) {
      setDeliveryNoteSelectionError(
        'الإشعارات المحددة تخص زبوناً مختلفاً عن الزبون المختار في الفاتورة.'
      );
      return;
    }

    const groupedNotes = new Map<string, InvoiceDeliveryNote[]>();
    selectedDeliveryNotes.forEach((note) => {
      const key = note.product_name.trim().toLocaleLowerCase();
      groupedNotes.set(key, [...(groupedNotes.get(key) ?? []), note]);
    });
    const importedItems = [...groupedNotes.values()].map((notesForProduct) => {
      const firstNote = notesForProduct[0];
      const totalKg = notesForProduct.reduce(
        (total, note) => total + (Number(note.quantity_kg) || 0),
        0
      );
      const totalPieces = notesForProduct.reduce(
        (total, note) => total + (Number(note.quantity_pieces) || 0),
        0
      );
      const references = notesForProduct
        .sort((first, second) => first.document_number - second.document_number)
        .map((note) => formatDocumentNumber('D', note.document_number))
        .join(', ');
      return {
        ...getEmptyItem(),
        item_title: firstNote.product_name,
        item_reference: `مرتبط بإشعارات: ${references}`,
        item_material_qty: `${totalPieces} قطعة`,
        item_weight: `${totalKg.toFixed(3)} كغ`,
        item_quantity: totalKg,
      };
    });

    const currentItems = items.filter(
      (item) =>
        item.item_title.trim() ||
        item.item_subtitle.trim() ||
        item.item_reference.trim()
    );
    setItems([...currentItems, ...importedItems]);
    const matchedCustomer = dbCustomers.find(
      (customer) =>
        normalizeCustomerName(customer.name) ===
        normalizeCustomerName(customerName)
    );
    setSelectedCustomerName(matchedCustomer?.name ?? customerName);
    setInvoiceType('customer');
    const referenceLine = `مرتبط بإشعارات: ${selectedDeliveryNoteReferences}`;
    setDeliveryNoteReference(referenceLine);
    setNotes((current) =>
      [
        ...current
          .split('\n')
          .filter((line) => !line.startsWith('مرتبط بإشعارات:')),
        referenceLine,
      ]
        .filter(Boolean)
        .join('\n')
    );
    setIsDeliveryNotePickerOpen(false);
    setDeliveryNoteSelectionError('');
  };

  const importInvoiceQuote = (quoteId: string) => {
    setSelectedImportQuoteId(quoteId);
    const quote = invoiceQuotes.find((entry) => entry.id === quoteId);
    if (!quote) return;

    const matchedCustomer = dbCustomers.find(
      (customer) =>
        (customer.name ?? '').trim().toLocaleLowerCase() ===
        (quote.customer_name ?? '').trim().toLocaleLowerCase()
    );
    const quoteItems = invoiceQuoteItems.filter(
      (item) => item.price_quote_id === quote.id
    );

    if (initialData?.deliveryNoteId) {
      const importedItems = items.map((invoiceItem) => {
        const quoteItem = quoteItems.find(
          (item) =>
            item.item_name.trim().toLocaleLowerCase() ===
            invoiceItem.item_title.trim().toLocaleLowerCase()
        );
        if (!quoteItem) return invoiceItem;
        const totalKg = Number(quoteItem.total_kg) || 0;
        const machineRent = Number(quoteItem.machine_rent) || 0;
        return {
          ...invoiceItem,
          item_price: totalKg > 0 ? machineRent / totalKg : 0,
        };
      });
      setItems(importedItems);
      setSelectedCustomerName(matchedCustomer?.name ?? quote.customer_name);
      setNotes((current) =>
        [current, quote.title, quote.intro_text].filter(Boolean).join('\n\n')
      );
      return;
    }

    const importedItems = quoteItems.map((item) => {
      const totalKg = Number(item.total_kg) || 0;
      const productionHours = Number(item.production_hours) || 0;
      const machineRent = Number(item.machine_rent) || 0;
      const subtitle = [
        machineDisplayName(item.machine_name),
        item.note ? `ملاحظة: ${item.note}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      return {
        ...getEmptyItem(),
        item_title: item.item_name,
        item_subtitle: subtitle,
        item_material_qty: `${totalKg} كغ`,
        item_weight: `${totalKg} كغ`,
        item_time: `${productionHours} ساعة`,
        item_total_time: `${productionHours} ساعة`,
        item_quantity: totalKg,
        item_price: totalKg > 0 ? machineRent / totalKg : 0,
      };
    });

    if (importedItems.length === 0) return;
    setSelectedCustomerName(matchedCustomer?.name ?? quote.customer_name);
    setInvoiceType('customer');
    setItems(importedItems);
    setNotes([quote.title, quote.intro_text].filter(Boolean).join('\n\n'));
  };

  const currentSubtotal = items.reduce(
    (total, item) =>
      total +
      (Number(item.item_quantity) || 0) * (Number(item.item_price) || 0),
    0
  );
  const currentTotal = currentSubtotal - (Number(discount) || 0);
  const invoiceExchangeRate =
    financialAmount.currency === 'ل.س'
      ? Number(financialAmount.exchangeRate)
      : 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSaving) return; // منع الإرسال المزدوج (فواتير مكررة)

    if (!Number.isFinite(invoiceExchangeRate) || invoiceExchangeRate <= 0) {
      alert(
        tr(
          'أدخل سعر صرف صالحاً لتحويل الفاتورة إلى الدولار.',
          'Enter a valid exchange rate to convert the invoice to USD.'
        )
      );
      return;
    }

    const client = dbCustomers.find(
      (customer) => customer.name === selectedCustomerName
    );
    if (!client) {
      alert(t('invoices.add.err_client'));
      return;
    }

    if (items.length === 0) {
      alert(t('invoices.add.err_no_items'));
      return;
    }
    if (
      selectedDeliveryNotes.some(
        (note) =>
          normalizeCustomerName(note.customer_name) !==
          normalizeCustomerName(client.name)
      )
    ) {
      alert(
        tr(
          'إشعارات التسليم المحددة لا تخص الزبون المختار في الفاتورة.',
          'Selected delivery notes do not belong to the invoice customer.'
        )
      );
      return;
    }

    const finalItems = [...items];
    let totalItemsAmount = 0;

    // التحقق من المنتجات والكميات
    for (let i = 0; i < finalItems.length; i++) {
      const currentItem = finalItems[i];
      const finalQuantity = Number(currentItem.item_quantity) || 1;
      const enteredPrice = Number(currentItem.item_price) || 0;
      const finalPrice = Number(
        (enteredPrice / invoiceExchangeRate).toFixed(2)
      );

      if (invoiceType === 'products') {
        if (!currentItem.product_id) {
          alert(t('invoices.add.err_pick_product', { row: i + 1 }));
          return;
        }

        const product = dbProducts.find(
          (p) => p.id.toString() === currentItem.product_id?.toString()
        );
        if (!product) continue;

        if (finalQuantity > product.stock) {
          alert(
            t('invoices.add.err_stock', {
              name: product.name,
              stock: product.stock,
            })
          );
          return;
        }

        finalItems[i].item_title = product.name;
      } else {
        if (!currentItem.item_title.trim()) {
          alert(t('invoices.add.err_material_name', { row: i + 1 }));
          return;
        }
      }

      finalItems[i].item_quantity = finalQuantity;
      finalItems[i].item_price = finalPrice;
      totalItemsAmount += finalQuantity * finalPrice;
    }

    const finalDiscount = Number(
      ((Number(discount) || 0) / invoiceExchangeRate).toFixed(2)
    );
    const finalTotalAmount = totalItemsAmount - finalDiscount;
    const invoiceDeliveryNoteReference = selectedDeliveryNotes.length
      ? `مرتبط بإشعارات: ${selectedDeliveryNoteReferences}`
      : deliveryNoteReference;
    const invoiceNotes =
      selectedDeliveryNotes.length > 0
        ? [
            ...notes
              .split('\n')
              .filter((line) => !line.startsWith('مرتبط بإشعارات:')),
            invoiceDeliveryNoteReference,
          ]
            .filter(Boolean)
            .join('\n')
        : notes;

    setIsSaving(true);
    try {
      const saved = await onSave({
        customer_id: client.id,
        client_name: client.name,
        client_address: client.location || t('customers.unspecified'),
        discount: finalDiscount,
        notes: invoiceNotes,
        amount: finalTotalAmount,
        usd_amount: finalTotalAmount,
        vehicle_number: vehicleNumber.trim() || undefined,
        delivery_note_id: deliveryNoteId || undefined,
        delivery_note_reference: invoiceDeliveryNoteReference || undefined,
        delivery_signature_data_url: deliverySignatureDataUrl || undefined,
        delivery_signer_name: deliverySignerName || undefined,
        delivery_signed_at: deliverySignedAt || undefined,
        delivery_note_ids:
          selectedDeliveryNoteIds.length > 0
            ? selectedDeliveryNoteIds
            : deliveryNoteId
              ? [deliveryNoteId]
              : undefined,
        items: finalItems,
      });

      // عند الفشل نبقي البيانات والمودال كما هما ليعيد المستخدم المحاولة
      if (saved === false) return;

      // تفريغ الحقول وإعادة التهيئة
      setSelectedCustomerName('');
      setDiscount('');
      setNotes('');
      setVehicleNumber('');
      setItems([getEmptyItem()]);
      setSelectedDeliveryNoteIds([]);
      setInvoiceType(initialInvoiceType);
      financialAmount.setCurrency('$');
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="w-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div>
        <>
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100 dark:border-primary/20">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-primary/10 rounded-lg text-primary dark:text-primaryLight">
                <LuFilePlus className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-black text-gray-900 dark:text-surface">
                {invoiceType === 'customer'
                  ? t('invoices.add.create_detailed')
                  : t('invoices.add.create_products')}
              </h3>
            </div>
          </div>

          {lookupError && (
            <p
              role="alert"
              className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"
            >
              {lookupError}
            </p>
          )}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-3">
              <div className="flex flex-col gap-1.5 text-right">
                <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                  {t('invoices.add.choose_client')}
                </label>
                <CustomerSelect
                  required
                  value={selectedCustomerName}
                  onChange={handleCustomerChange}
                  customers={dbCustomers.map((customer) => customer.name)}
                  disabled={loadingCustomers || dbCustomers.length === 0}
                  placeholder={
                    loadingCustomers
                      ? t('invoices.add.loading')
                      : t('invoices.add.choose_from_clients')
                  }
                  className="mt-0! rounded-xl border-gray-200 px-3 py-2 dark:border-primary/40 dark:bg-primary dark:text-surface"
                />
              </div>
              {invoiceType === 'customer' && (
                <button
                  type="button"
                  onClick={() => setIsDeliveryNotePickerOpen(true)}
                  className="flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#0044AA]/30 bg-blue-50 px-3 py-2 text-sm font-bold text-[#0044AA] hover:bg-blue-100"
                >
                  <LuTruck aria-hidden="true" />
                  إضافة إشعارات تسليم
                  {selectedDeliveryNoteIds.length > 0 &&
                    ` (${selectedDeliveryNoteIds.length})`}
                </button>
              )}
              <div className="flex flex-col gap-1.5 text-right">
                <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                  استيراد بيانات من عرض سعر محفوظ
                </label>
                {loadingQuotes && (
                  <div role="status" aria-busy="true">
                    <SkeletonShimmer className="h-4 w-40" />
                  </div>
                )}
                <select
                  value={selectedImportQuoteId}
                  onChange={(event) => importInvoiceQuote(event.target.value)}
                  disabled={loadingQuotes || invoiceQuotes.length === 0}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 dark:border-primary/40 dark:bg-primary dark:text-surface"
                >
                  <option value="">
                    {filteredInvoiceQuotes.length > 0
                      ? 'اختر عرض سعر لاستيراد بياناته'
                      : selectedCustomerName
                        ? 'لا توجد عروض محفوظة لهذا الزبون'
                        : 'لا توجد عروض أسعار محفوظة'}
                  </option>
                  {filteredInvoiceQuotes.map((quote) => {
                    const itemCount = invoiceQuoteItems.filter(
                      (item) => item.price_quote_id === quote.id
                    ).length;
                    const date = new Date(quote.quote_date).toLocaleDateString(AR_LOCALE);
                    const customerLabel = selectedCustomerName
                      ? ''
                      : `${quote.customer_name} · `;
                    return (
                      <option key={quote.id} value={quote.id}>
                        {customerLabel}
                        {formatDocumentNumber(
                          'Q',
                          quote.document_number
                        )} · {quote.title} · {date} · {itemCount} بند
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* القسم الأول: بيانات العميل والخصم */}
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-primary/20 dark:bg-primary/5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 text-right">
                <FinancialAmountInput
                  label={t('invoices.add.discount')}
                  amount={String(discount)}
                  onAmountChange={setDiscount}
                  currency={financialAmount.currency}
                  exchangeRate={financialAmount.exchangeRate}
                  onCurrencyChange={financialAmount.setCurrency}
                  onExchangeRateChange={financialAmount.setExchangeRate}
                  showCurrencyControls={false}
                  required={false}
                  min="0"
                />
              </div>
              <div className="flex flex-col gap-1.5 text-right sm:col-span-2">
                <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                  رقم السيارة (اختياري)
                </label>
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder={tr(
                    'مثال: شاحنة رقم 1234 أو لوحة السيارة',
                    'e.g. truck number or license plate'
                  )}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                />
              </div>
            </div>

            {/* القسم الثاني: قائمة المنتجات الديناميكية */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-dashed border-gray-200 dark:border-primary/20 pb-2">
                <h4 className="text-sm font-black text-primary dark:text-primaryLight">
                  {t('invoices.add.items')}
                </h4>
              </div>

              <FinancialCurrencyControls
                currency={financialAmount.currency}
                exchangeRate={financialAmount.exchangeRate}
                onCurrencyChange={financialAmount.setCurrency}
                onExchangeRateChange={financialAmount.setExchangeRate}
              />

              {items.map((item, index) => (
                <div
                  key={index}
                  className="p-4 rounded-xl border border-gray-200 dark:border-primary/30 relative bg-white dark:bg-primary/10"
                >
                  {/* زر حذف المنتج (يظهر إذا كان هناك أكثر من منتج واحد) */}
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className="absolute top-3 left-3 text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-lg transition-colors cursor-pointer"
                      title={t('invoices.add.delete_item')}
                    >
                      <LuTrash2 className="w-4 h-4" />
                    </button>
                  )}

                  <div className="mb-3 text-xs font-bold text-gray-400">
                    {t('invoices.add.item_no', { number: index + 1 })}
                  </div>

                  {invoiceType === 'products' && (
                    <div className="flex flex-col gap-1.5 text-right mb-4">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                        {t('invoices.add.choose_product')}
                      </label>
                      <select
                        required={invoiceType === 'products'}
                        value={item.product_id || ''}
                        onChange={(e) =>
                          handleItemChange(index, 'product_id', e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm text-gray-800 dark:text-surface focus:outline-none focus:ring-1 focus:ring-primary"
                      >
                        {loadingProducts ? (
                          <option value="">
                            {t('invoices.add.loading_products')}
                          </option>
                        ) : (
                          <>
                            <option value="">
                              {t('invoices.add.choose_product_short')}
                            </option>
                            {dbProducts.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}{' '}
                                {t('invoices.add.available', {
                                  stock: p.stock,
                                })}
                              </option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>
                  )}

                  {invoiceType === 'customer' && (
                    <div className="space-y-4 mb-4">
                      <div className="flex flex-col gap-1.5 text-right">
                        <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                          {t('invoices.add.desc_label')}
                        </label>
                        <input
                          type="text"
                          required={invoiceType === 'customer'}
                          placeholder={t('invoices.add.desc_placeholder')}
                          value={item.item_title}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              'item_title',
                              e.target.value
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5 text-right">
                          <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                            {t('invoices.add.subtitle_label')}
                          </label>
                          <input
                            type="text"
                            placeholder={t('invoices.add.subtitle_placeholder')}
                            value={item.item_subtitle}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'item_subtitle',
                                e.target.value
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5 text-right">
                          <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                            {t('invoices.add.ref_label')}
                          </label>
                          <input
                            type="text"
                            placeholder={t('invoices.add.ref_placeholder')}
                            value={item.item_reference}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'item_reference',
                                e.target.value
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="flex flex-col gap-1.5 text-right">
                          <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                            {t('invoices.add.material_type')}
                          </label>
                          <input
                            type="text"
                            placeholder={t(
                              'invoices.add.material_type_placeholder'
                            )}
                            value={item.item_material_type}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'item_material_type',
                                e.target.value
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5 text-right">
                          <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                            {t('invoices.add.material_qty')}
                          </label>
                          <input
                            type="text"
                            placeholder={t(
                              'invoices.add.material_qty_placeholder'
                            )}
                            value={item.item_material_qty}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'item_material_qty',
                                e.target.value
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5 text-right">
                          <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                            {t('invoices.add.weight')}
                          </label>
                          <input
                            type="text"
                            placeholder={t('invoices.add.weight_placeholder')}
                            value={item.item_weight}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'item_weight',
                                e.target.value
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5 text-right">
                          <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                            {t('invoices.add.time')}
                          </label>
                          <input
                            type="text"
                            placeholder={t('invoices.add.time_placeholder')}
                            value={item.item_time}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'item_time',
                                e.target.value
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5 text-right">
                          <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                            {t('invoices.add.total_time')}
                          </label>
                          <input
                            type="text"
                            placeholder={t(
                              'invoices.add.total_time_placeholder'
                            )}
                            value={item.item_total_time}
                            onChange={(e) =>
                              handleItemChange(
                                index,
                                'item_total_time',
                                e.target.value
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* الكمية والسعر (مشتركة لكلا النوعين) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-gray-100 dark:border-primary/20">
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                        {t('invoices.add.qty_required')}
                      </label>
                      <input
                        type="number"
                        required
                        min={
                          initialData || selectedDeliveryNoteIds.length > 0
                            ? '0.001'
                            : '1'
                        }
                        value={item.item_quantity}
                        onChange={(e) =>
                          handleItemChange(
                            index,
                            'item_quantity',
                            e.target.value
                          )
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm font-mono focus:outline-none"
                      />
                    </div>
                    <FinancialAmountInput
                      label={t('invoices.add.unit_price')}
                      amount={String(item.item_price || '')}
                      onAmountChange={(value) =>
                        handleItemChange(index, 'item_price', value)
                      }
                      currency={financialAmount.currency}
                      exchangeRate={financialAmount.exchangeRate}
                      onCurrencyChange={financialAmount.setCurrency}
                      onExchangeRateChange={financialAmount.setExchangeRate}
                      showCurrencyControls={false}
                      min="0"
                    />
                  </div>
                </div>
              ))}

              {/* زر إضافة صنف جديد */}
              <button
                type="button"
                onClick={addNewItem}
                className="flex items-center justify-center gap-2 w-full py-3 border-2 border-dashed border-primary/40 text-primary dark:text-primaryLight rounded-xl hover:bg-primary/5 transition-colors text-sm font-bold cursor-pointer"
              >
                <LuPlus className="w-5 h-5" />
                {t('invoices.add.add_another')}
              </button>
            </div>

            {/* ملاحظات الفاتورة الأساسية */}
            <div className="flex flex-col gap-1.5 text-right pt-4 border-t border-gray-100 dark:border-primary/20">
              <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                {t('invoices.add.notes')}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                placeholder={t('invoices.add.notes_placeholder')}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#0044AA]/15 bg-blue-50/60 px-3 py-2 text-sm">
              <span className="font-semibold text-slate-600">
                الإجمالي قبل الخصم: {currentSubtotal.toFixed(2)}{' '}
                {currencySymbol}
              </span>
              <span className="font-bold text-[#0044AA]">
                الإجمالي النهائي: {currentTotal.toFixed(2)} {currencySymbol}
                {financialAmount.currency === 'ل.س' && (
                  <span className="print:hidden ms-2 text-xs font-semibold">
                    ≈ ${(currentTotal / invoiceExchangeRate).toFixed(2)}
                  </span>
                )}
              </span>
            </div>

            {/* أزرار الإرسال والإلغاء */}
            <div className="flex gap-3 mt-4">
              <button
                type="submit"
                disabled={
                  isSaving || loadingCustomers || dbCustomers.length === 0
                }
                className="flex-1 bg-primary dark:bg-primaryLight text-white dark:text-primaryDark font-bold text-sm py-3 rounded-xl hover:bg-primary/90 dark:hover:bg-primaryLight/90 transition shadow-sm text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isSaving && (
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
                  />
                )}
                {isSaving ? t('invoices.add.saving') : t('invoices.add.save')}
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isSaving}
                className="px-4 border border-gray-200 dark:border-primary/40 text-gray-500 font-bold text-sm py-3 rounded-xl hover:bg-gray-50 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('common.cancel')}
              </button>
            </div>
          </form>
        </>
      </div>
      {isDeliveryNotePickerOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delivery-note-picker-title"
          >
            <section className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
              <header className="flex items-center justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
                <div>
                  <h2
                    id="delivery-note-picker-title"
                    className="text-lg font-black text-slate-900"
                  >
                    إضافة إشعارات تسليم
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {selectedCustomerName
                      ? `إشعارات غير مفوترة للزبون: ${selectedCustomerName}`
                      : 'اختر إشعارات زبون واحد فقط لكل فاتورة.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDeliveryNotePickerOpen(false)}
                  aria-label={tr('إغلاق', 'Close')}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                >
                  <LuX aria-hidden="true" />
                </button>
              </header>

              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3 sm:p-4">
                <label className="relative min-w-[12rem] flex-1">
                  <LuSearch
                    aria-hidden="true"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={deliveryNoteSearch}
                    onChange={(event) =>
                      setDeliveryNoteSearch(event.target.value)
                    }
                    placeholder={tr(
                      'ابحث باسم الزبون أو رقم السند (مثل D-1)',
                      'Search by customer name or delivery note (e.g. D-1)'
                    )}
                    className="w-full rounded-xl border border-slate-200 py-2 pe-10 ps-3 text-sm outline-none focus:border-blue-400"
                  />
                </label>
                <p
                  aria-live="polite"
                  className="w-full text-xs text-slate-500 sm:w-auto"
                >
                  {loadingDeliveryNotes
                    ? 'جارٍ تحميل عدد الإشعارات غير المفوترة...'
                    : `المتاح غير المفوتر: ${deliveryNotes.length} · المعروض: ${visibleDeliveryNotes.length}`}
                </p>
                <button
                  type="button"
                  onClick={toggleAllVisibleDeliveryNotes}
                  disabled={visibleDeliveryNotes.length === 0}
                  className="min-h-10 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {selectedDeliveryNoteIds.length > 0
                    ? 'إلغاء التحديد'
                    : 'تحديد الكل'}
                </button>
              </div>

              {deliveryNoteSelectionError && (
                <p
                  role="alert"
                  className="mx-3 mt-3 rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700 sm:mx-4"
                >
                  {deliveryNoteSelectionError}
                </p>
              )}
              {deliveryNotesError && (
                <p
                  role="alert"
                  className="m-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700"
                >
                  {deliveryNotesError}
                </p>
              )}

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 sm:p-4">
                {loadingDeliveryNotes ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    جارٍ تحميل إشعارات التسليم...
                  </p>
                ) : visibleDeliveryNotes.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    لا توجد إشعارات تسليم غير مفوترة مطابقة.
                  </p>
                ) : (
                  visibleDeliveryNotes.map((note) => (
                    <label
                      key={note.id}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 hover:border-blue-300 hover:bg-blue-50/40"
                    >
                      <input
                        type="checkbox"
                        checked={selectedDeliveryNoteIds.includes(note.id)}
                        onChange={() => toggleDeliveryNote(note)}
                        className="mt-1 h-4 w-4 shrink-0 accent-blue-700"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-bold text-slate-900">
                            {formatDocumentNumber('D', note.document_number)}
                          </span>
                          {!selectedCustomerName && (
                            <span className="text-sm font-bold text-blue-800">
                              {note.customer_name}
                            </span>
                          )}
                        </span>
                        <span className="mt-1 block text-sm text-slate-700">
                          {note.product_name}
                        </span>
                        <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span>{note.delivery_date}</span>
                          <span>
                            {formatNumber(Number(note.quantity_kg))} كغ
                          </span>
                          <span>
                            {formatNumber(Number(note.quantity_pieces))} قطعة
                          </span>
                        </span>
                      </span>
                    </label>
                  ))
                )}
              </div>

              <footer className="space-y-3 border-t border-slate-200 bg-slate-50 p-3 sm:p-4">
                <div className="grid grid-cols-3 gap-2 text-center text-xs sm:text-sm">
                  <p className="rounded-lg bg-white p-2 text-slate-600">
                    المحدد
                    <strong className="mt-1 block text-slate-900">
                      {selectedDeliveryNotes.length}
                    </strong>
                  </p>
                  <p className="rounded-lg bg-white p-2 text-slate-600">
                    إجمالي الوزن
                    <strong className="mt-1 block text-slate-900">
                      {formatNumber(selectedDeliveryWeight)} كغ
                    </strong>
                  </p>
                  <p className="rounded-lg bg-white p-2 text-slate-600">
                    إجمالي القطع
                    <strong className="mt-1 block text-slate-900">
                      {formatNumber(selectedDeliveryPieces)} قطعة
                    </strong>
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={addSelectedDeliveryNotes}
                    disabled={selectedDeliveryNotes.length === 0}
                    className="min-h-11 flex-1 rounded-xl bg-[#0044AA] px-4 text-sm font-bold text-white hover:bg-[#003388] disabled:opacity-50"
                  >
                    تم / إضافة للفاتورة
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDeliveryNotePickerOpen(false)}
                    className="min-h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-700"
                  >
                    إلغاء
                  </button>
                </div>
              </footer>
            </section>
          </div>,
          document.body
        )}
    </section>
  );
};

export default AddInvoiceModal;
