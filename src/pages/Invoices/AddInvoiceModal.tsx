import React, { useState, useEffect } from 'react';
import ResponsiveModal from '../../shared/components/ResponsiveModal';
import { useLang } from '../../shared/hooks/useLang';
import { LuFilePlus, LuArrowRight, LuTrash2, LuPlus } from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient';
import { useTenant } from '../../shared/contexts/tenantState';
import { SkeletonShimmer } from '../../shared/components/PageSkeleton';
import CustomerSelect from '../../shared/components/CustomerSelect';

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
  payment_method: string;
  vehicle_number?: string;
  delivery_note_id?: string;
  delivery_note_reference?: string;
  delivery_signature_data_url?: string;
  delivery_signer_name?: string;
  delivery_signed_at?: string;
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

type InvoiceType = 'none' | 'products' | 'customer';

const AddInvoiceModal: React.FC<AddInvoiceModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSave,
}) => {
  const { t } = useLang();
  const { companyId, appSettings } = useTenant();
  const currencySymbol = appSettings.currency_symbol || '$';
  const [paymentMethods, setPaymentMethods] = useState<string[]>([
    'نقدي',
    'تحويل بنكي',
    'آجل / ذمم',
  ]);
  const [paymentMethod, setPaymentMethod] = useState('نقدي');
  const [dbCustomers, setDbCustomers] = useState<DatabaseCustomer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState<boolean>(false);

  const [dbProducts, setDbProducts] = useState<DatabaseProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(false);
  const [invoiceQuotes, setInvoiceQuotes] = useState<InvoiceQuote[]>([]);
  const [invoiceQuoteItems, setInvoiceQuoteItems] = useState<
    InvoiceQuoteItem[]
  >([]);
  const [loadingQuotes, setLoadingQuotes] = useState(false);
  const [selectedImportQuoteId, setSelectedImportQuoteId] = useState('');

  const [invoiceType, setInvoiceType] = useState<InvoiceType>('none');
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
    const fetchData = async () => {
      if (!isOpen) return;

      setLoadingCustomers(true);
      setLoadingProducts(true);
      setLoadingQuotes(true);

      try {
        const { data: appSettings } = await supabase
          .from('app_settings')
          .select('payment_methods')
          .eq('id', 1)
          .eq('company_id', companyId)
          .maybeSingle();
        if (Array.isArray(appSettings?.payment_methods)) {
          const methods = appSettings.payment_methods.filter(
            (item): item is string => typeof item === 'string'
          );
          if (methods.length > 0) {
            setPaymentMethods(methods);
            setPaymentMethod((current) =>
              methods.includes(current) ? current : methods[0]
            );
          }
        }

        const { data: customersData, error: customersError } = await supabase
          .from('customers')
          .select('id, name, location')
          .eq('company_id', companyId)
          .order('name', { ascending: true });

        if (!customersError && customersData) {
          setDbCustomers(customersData);
        }

        const { data: productsData, error: productsError } = await supabase
          .from('products')
          .select('id, name, stock')
          .order('name', { ascending: true });

        if (!productsError && productsData) {
          setDbProducts(productsData);
        }

        const [quotesResult, quoteItemsResult] = await Promise.all([
          supabase
            .from('price_quotes')
            .select(
              'id, title, intro_text, customer_name, quote_date, created_at'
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
        setInvoiceQuotes(
          (quotesResult.data ?? []) as unknown as InvoiceQuote[]
        );
        setInvoiceQuoteItems(
          (quoteItemsResult.data ?? []) as unknown as InvoiceQuoteItem[]
        );
      } catch (err) {
        console.error('Unexpected error:', err);
      }

      setLoadingCustomers(false);
      setLoadingProducts(false);
      setLoadingQuotes(false);
    };

    fetchData();
  }, [isOpen, companyId]);

  useEffect(() => {
    if (!isOpen || !initialData || loadingCustomers) return;
    const matchedCustomer = dbCustomers.find(
      (customer) =>
        customer.name.trim().toLocaleLowerCase() ===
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
  }, [isOpen, initialData, loadingCustomers, dbCustomers]);

  if (!isOpen) return null;

  const handleCloseModal = () => {
    setInvoiceType('none');
    setItems([getEmptyItem()]); // إعادة التهيئة عند الإغلاق
    setSelectedCustomerName('');
    setVehicleNumber('');
    setDeliveryNoteId('');
    setDeliveryNoteReference('');
    setDeliverySignatureDataUrl('');
    setDeliverySignerName('');
    setDeliverySignedAt('');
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
      quote.customer_name.trim().toLocaleLowerCase() ===
        selectedCustomerName.trim().toLocaleLowerCase()
  );

  const importInvoiceQuote = (quoteId: string) => {
    setSelectedImportQuoteId(quoteId);
    const quote = invoiceQuotes.find((entry) => entry.id === quoteId);
    if (!quote) return;

    const matchedCustomer = dbCustomers.find(
      (customer) =>
        customer.name.trim().toLocaleLowerCase() ===
        quote.customer_name.trim().toLocaleLowerCase()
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
        item.machine_name,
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSaving) return; // منع الإرسال المزدوج (فواتير مكررة)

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

    const finalItems = [...items];
    let totalItemsAmount = 0;

    // التحقق من المنتجات والكميات
    for (let i = 0; i < finalItems.length; i++) {
      const currentItem = finalItems[i];
      const finalQuantity = Number(currentItem.item_quantity) || 1;
      const finalPrice = Number(currentItem.item_price) || 0;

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

    const finalDiscount = Number(discount) || 0;
    const finalTotalAmount = totalItemsAmount - finalDiscount;

    setIsSaving(true);
    try {
      const saved = await onSave({
        customer_id: client.id,
        client_name: client.name,
        client_address: client.location || t('customers.unspecified'),
        discount: finalDiscount,
        notes: notes,
        amount: finalTotalAmount,
        payment_method: paymentMethod,
        vehicle_number: vehicleNumber.trim() || undefined,
        delivery_note_id: deliveryNoteId || undefined,
        delivery_note_reference: deliveryNoteReference || undefined,
        delivery_signature_data_url: deliverySignatureDataUrl || undefined,
        delivery_signer_name: deliverySignerName || undefined,
        delivery_signed_at: deliverySignedAt || undefined,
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
      setInvoiceType('none');
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ResponsiveModal isOpen={isOpen} onClose={handleCloseModal} size="lg">
      <div>
        {invoiceType === 'none' ? (
          <div className="py-8">
            <div className="flex flex-col items-center justify-center mb-8">
              <div className="p-3 bg-primary/10 rounded-full text-primary dark:text-primaryLight mb-4">
                <LuFilePlus className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-gray-900 dark:text-surface">
                {t('invoices.add.title')}
              </h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm mt-2">
                {t('invoices.add.choose_type')}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                onClick={() => setInvoiceType('products')}
                className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-gray-100 hover:border-primary dark:border-primary/20 dark:hover:border-primaryLight transition-all bg-gray-50 hover:bg-white dark:bg-primary/10 dark:hover:bg-primary/20 cursor-pointer"
              >
                <span className="text-lg font-bold text-gray-800 dark:text-surface">
                  {t('invoices.add.products_invoice')}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400 text-center">
                  {t('invoices.add.products_invoice_desc')}
                </span>
              </button>

              <button
                onClick={() => setInvoiceType('customer')}
                className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-gray-100 hover:border-primary dark:border-primary/20 dark:hover:border-primaryLight transition-all bg-gray-50 hover:bg-white dark:bg-primary/10 dark:hover:bg-primary/20 cursor-pointer"
              >
                <span className="text-lg font-bold text-gray-800 dark:text-surface">
                  {t('invoices.add.client_invoice')}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400 text-center">
                  {t('invoices.add.client_invoice_desc')}
                </span>
              </button>
            </div>
          </div>
        ) : (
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
              <button
                onClick={() => setInvoiceType('none')}
                className="text-xs flex items-center gap-1 text-gray-500 hover:text-primary transition-colors cursor-pointer"
              >
                <LuArrowRight className="w-4 h-4" />
                {t('invoices.add.change_type')}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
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
                    const date = new Date(quote.quote_date).toLocaleDateString(
                      'ar'
                    );
                    const customerLabel = selectedCustomerName
                      ? ''
                      : `${quote.customer_name} · `;
                    return (
                      <option key={quote.id} value={quote.id}>
                        {customerLabel}
                        {quote.title} · {date} · {itemCount} بند
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* القسم الأول: بيانات العميل والخصم */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 dark:bg-primary/5 p-4 rounded-xl border border-gray-100 dark:border-primary/20">
                <div className="flex flex-col gap-1.5 text-right">
                  <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                    {t('invoices.add.choose_client')}
                  </label>
                  <CustomerSelect
                    required
                    value={selectedCustomerName}
                    onChange={setSelectedCustomerName}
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
                <div className="flex flex-col gap-1.5 text-right">
                  <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                    {t('invoices.add.discount')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm font-mono focus:outline-none"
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
                    placeholder="مثال: شاحنة رقم 1234 أو لوحة السيارة"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5 text-right sm:col-span-2">
                  <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                    طريقة الدفع
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 dark:border-primary/40 dark:bg-primary dark:text-surface"
                  >
                    {paymentMethods.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* القسم الثاني: قائمة المنتجات الديناميكية */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-dashed border-gray-200 dark:border-primary/20 pb-2">
                  <h4 className="text-sm font-black text-primary dark:text-primaryLight">
                    {t('invoices.add.items')}
                  </h4>
                </div>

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
                            handleItemChange(
                              index,
                              'product_id',
                              e.target.value
                            )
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
                              placeholder={t(
                                'invoices.add.subtitle_placeholder'
                              )}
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
                          min={initialData ? '0.001' : '1'}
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
                      <div className="flex flex-col gap-1.5 text-right">
                        <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">
                          {t('invoices.add.unit_price')}
                        </label>
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          value={item.item_price || ''}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              'item_price',
                              e.target.value
                            )
                          }
                          placeholder="0.00"
                          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm font-mono focus:outline-none"
                        />
                      </div>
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
        )}
      </div>
    </ResponsiveModal>
  );
};

export default AddInvoiceModal;
