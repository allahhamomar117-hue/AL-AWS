import React, { useState, useEffect } from 'react';
import { LuX, LuFilePlus, LuArrowRight } from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient';

export interface NewInvoiceFormData {
  customer_id: string;
  client_name: string;
  client_address: string;
  discount: number;
  notes: string;
  amount: number;
  item_title: string;
  item_subtitle: string;    
  item_reference: string;   
  item_material_type: string;
  item_material_qty: string;
  item_quantity: number;
  item_weight: string;   
  item_time: string;     
  item_total_time: string;    
  item_price: number;
  product_id?: number | null; 
}

interface AddInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (invoiceData: NewInvoiceFormData) => void;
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

type InvoiceType = 'none' | 'products' | 'customer';

const AddInvoiceModal: React.FC<AddInvoiceModalProps> = ({ isOpen, onClose, onSave }) => {
  const [dbCustomers, setDbCustomers] = useState<DatabaseCustomer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState<boolean>(false);

  const [dbProducts, setDbProducts] = useState<DatabaseProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState<boolean>(false);

  const [invoiceType, setInvoiceType] = useState<InvoiceType>('none');

  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(''); 
  
  const [notes, setNotes] = useState('');
  const [discount, setDiscount] = useState<string | number>('');
  const [itemPrice, setItemPrice] = useState<string | number>('');
  const [itemQuantity, setItemQuantity] = useState<string | number>(1);

  const [itemTitle, setItemTitle] = useState('');
  const [itemSubTitle, setItemSubTitle] = useState('');
  const [itemReference, setItemReference] = useState('');
  const [itemMaterialType, setItemMaterialType] = useState('');
  const [itemMaterialQty, setItemMaterialQty] = useState('');
  const [itemItemWeight, setItemItemWeight] = useState('');
  const [itemItemTime, setItemItemTime] = useState('');
  const [itemTotalTime, setItemTotalTime] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      if (!isOpen) return;
      
      setLoadingCustomers(true);
      setLoadingProducts(true);
      
      try {
        const { data: customersData, error: customersError } = await supabase
          .from('customers')
          .select('id, name, location')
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

      } catch (err) {
        console.error('Unexpected error:', err);
      }
      
      setLoadingCustomers(false);
      setLoadingProducts(false);
    };

    fetchData();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCloseModal = () => {
    setInvoiceType('none');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const client = dbCustomers.find(c => c.id === selectedCustomerId);
    if (!client) {
      alert('الرجاء اختيار العميل أولاً');
      return;
    }

    let finalItemTitle = itemTitle;
    let finalProductId = null;
    const finalQuantity = Number(itemQuantity) || 1;

    // التحقق من الكمية إذا كانت الفاتورة فاتورة منتجات
    if (invoiceType === 'products') {
      const product = dbProducts.find(p => p.id.toString() === selectedProductId);
      if (!product) {
        alert('الرجاء اختيار المنتج من المستودع');
        return;
      }
      
      // التحدي المطلوب: المقارنة بين الكمية المطلوبة والمخزون المتوفر
      if (finalQuantity > product.stock) {
        alert(`عذراً، الكمية المطلوبة غير متوفرة! الكمية المتاحة في المستودع هي: (${product.stock}) قطعة فقط.`);
        return; // إيقاف العملية وعدم إغلاق النافذة
      }

      finalItemTitle = product.name;
      finalProductId = product.id;
    }

    const finalDiscount = Number(discount) || 0;
    const finalPrice = Number(itemPrice) || 0;
    const totalAmount = (finalQuantity * finalPrice) - finalDiscount;

    onSave({
      customer_id: client.id, 
      client_name: client.name,
      client_address: client.location || 'غير محدد',
      discount: finalDiscount,
      notes: notes,
      amount: totalAmount,
      item_title: finalItemTitle,
      item_subtitle: itemSubTitle,
      item_reference: itemReference,
      item_material_type: itemMaterialType,
      item_material_qty: itemMaterialQty,
      item_quantity: finalQuantity,
      item_weight: itemItemWeight,
      item_time: itemItemTime,
      item_total_time: itemTotalTime,
      item_price: finalPrice,
      product_id: finalProductId
    });

    // تفريغ الحقول وإعادة التهيئة
    setSelectedCustomerId(''); setSelectedProductId(''); setDiscount(''); setNotes('');
    setItemTitle(''); setItemSubTitle(''); setItemReference('');
    setItemMaterialType(''); setItemMaterialQty(''); setItemQuantity(1);
    setItemItemWeight(''); setItemItemTime(''); setItemTotalTime(''); setItemPrice('');
    setInvoiceType('none');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 font-cairo overflow-y-auto" dir="rtl">
      <div className="bg-white dark:bg-primaryDark rounded-2xl w-full max-w-xl p-6 shadow-xl relative my-8 max-h-[90vh] overflow-y-auto">
        <button type="button" onClick={handleCloseModal} className="absolute top-4 left-4 text-gray-400 hover:text-gray-600 dark:hover:text-surface cursor-pointer">
          <LuX className="w-5 h-5" />
        </button>

        {invoiceType === 'none' ? (
          <div className="py-8">
            <div className="flex flex-col items-center justify-center mb-8">
              <div className="p-3 bg-primary/10 rounded-full text-primary dark:text-primaryLight mb-4">
                <LuFilePlus className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-gray-900 dark:text-surface">إنشاء فاتورة جديدة</h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm mt-2">الرجاء تحديد نوع الفاتورة للمتابعة</p>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button 
                onClick={() => setInvoiceType('products')}
                className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-gray-100 hover:border-primary dark:border-primary/20 dark:hover:border-primaryLight transition-all bg-gray-50 hover:bg-white dark:bg-primary/10 dark:hover:bg-primary/20 cursor-pointer"
              >
                <span className="text-lg font-bold text-gray-800 dark:text-surface">فاتورة منتجات</span>
                <span className="text-xs text-gray-500 dark:text-gray-400 text-center">سحب منتج من المستودع للعميل</span>
              </button>
              
              <button 
                onClick={() => setInvoiceType('customer')}
                className="flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-gray-100 hover:border-primary dark:border-primary/20 dark:hover:border-primaryLight transition-all bg-gray-50 hover:bg-white dark:bg-primary/10 dark:hover:bg-primary/20 cursor-pointer"
              >
                <span className="text-lg font-bold text-gray-800 dark:text-surface">فاتورة للعميل</span>
                <span className="text-xs text-gray-500 dark:text-gray-400 text-center">فاتورة تفصيلية بجميع البيانات للعميل</span>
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
                  {invoiceType === 'customer' ? 'إنشاء فاتورة تفصيلية' : 'إنشاء فاتورة منتجات'}
                </h3>
              </div>
              <button 
                onClick={() => setInvoiceType('none')} 
                className="text-xs flex items-center gap-1 text-gray-500 hover:text-primary transition-colors cursor-pointer"
              >
                <LuArrowRight className="w-4 h-4" />
                تغيير النوع
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5 text-right">
                  <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">اختر الزبون *</label>
                  <select 
                    required 
                    value={selectedCustomerId} 
                    onChange={(e) => setSelectedCustomerId(e.target.value)} 
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm text-gray-800 dark:text-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {loadingCustomers ? (
                      <option value="">جاري التحميل...</option>
                    ) : (
                      <>
                        <option value="">-- اختر من زبائن المعمل --</option>
                        {dbCustomers.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5 text-right">
                  <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">قيمة الخصم ($)</label>
                  <input 
                    type="number" 
                    min="0" 
                    value={discount} 
                    onChange={(e) => setDiscount(e.target.value)} 
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm font-mono focus:outline-none" 
                  />
                </div>
              </div>

              {invoiceType === 'products' && (
                <div className="flex flex-col gap-1.5 text-right pt-2 border-t border-dashed border-gray-200 dark:border-primary/20">
                  <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">اختر المنتج من المستودع *</label>
                  <select 
                    required={invoiceType === 'products'} 
                    value={selectedProductId} 
                    onChange={(e) => setSelectedProductId(e.target.value)} 
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm text-gray-800 dark:text-surface focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    {loadingProducts ? (
                      <option value="">جاري تحميل المنتجات...</option>
                    ) : (
                      <>
                        <option value="">-- اختر المنتج --</option>
                        {dbProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (المتوفر: {p.stock})
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
              )}

              {invoiceType === 'customer' && (
                <>
                  <div className="border-t border-dashed border-gray-200 dark:border-primary/20 pt-3">
                    <h4 className="text-xs font-black text-primary dark:text-primaryLight mb-2">تفاصيل الصنف الأساسية</h4>
                  </div>

                  <div className="flex flex-col gap-1.5 text-right">
                    <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">الوصف / اسم المادة الأساسي *</label>
                    <input type="text" required={invoiceType === 'customer'} placeholder="مثال: بوليمر عالي الكثافة (HDPE)" value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">الاسم الفرعي / الموديل</label>
                      <input type="text" placeholder="مثال: صناعي - HDPE - Grade A-88" value={itemSubTitle} onChange={(e) => setItemSubTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">رقم المرجع / الدفعة</label>
                      <input type="text" placeholder="مثال: رقم الدفعة: HDPE-992-01#" value={itemReference} onChange={(e) => setItemReference(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" />
                    </div>
                  </div>

                  <div className="border-t border-dashed border-gray-200 dark:border-primary/20 pt-2">
                    <h4 className="text-xs font-black text-primary dark:text-primaryLight mb-2">المواد، الأوزان والأزمنة</h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">نوع المواد</label>
                      <input type="text" placeholder="بلاستيك مقوى" value={itemMaterialType} onChange={(e) => setItemMaterialType(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">كمية المواد</label>
                      <input type="text" placeholder="1,125 كجم" value={itemMaterialQty} onChange={(e) => setItemMaterialQty(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">وزن القطعة</label>
                      <input type="text" placeholder="0.45 كجم" value={itemItemWeight} onChange={(e) => setItemItemWeight(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">زمن القطعة</label>
                      <input type="text" placeholder="26 ثانية" value={itemItemTime} onChange={(e) => setItemItemTime(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" />
                    </div>
                    <div className="flex flex-col gap-1.5 text-right">
                      <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">الزمن الكلي</label>
                      <input type="text" placeholder="18.0 ساعة" value={itemTotalTime} onChange={(e) => setItemTotalTime(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" />
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="flex flex-col gap-1.5 text-right">
                  <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">الكمية المطلوبة *</label>
                  <input 
                    type="number" 
                    required 
                    min="1" 
                    value={itemQuantity} 
                    onChange={(e) => setItemQuantity(e.target.value)} 
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm font-mono focus:outline-none" 
                  />
                </div>
                <div className="flex flex-col gap-1.5 text-right">
                  <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">السعر الفردي ($) *</label>
                  <input 
                    type="number" 
                    required 
                    min="0" 
                    step="0.01" 
                    value={itemPrice} 
                    onChange={(e) => setItemPrice(e.target.value)} 
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm font-mono focus:outline-none" 
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5 text-right">
                <label className="text-xs font-bold text-gray-700 dark:text-secondaryLight">ملاحظات الفاتورة</label>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-primary/40 bg-white dark:bg-primary text-sm focus:outline-none" placeholder="أي شروط أو ملاحظات أخرى..." />
              </div>

              <div className="flex gap-3 pt-2 border-t border-gray-100 dark:border-primary/20 mt-4">
                <button 
                  type="submit" 
                  disabled={loadingCustomers || dbCustomers.length === 0}
                  className="flex-1 bg-primary dark:bg-primaryLight text-white dark:text-primaryDark font-bold text-sm py-3 rounded-xl hover:bg-primary/90 dark:hover:bg-primaryLight/90 transition shadow-sm text-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  حفظ وتوليد الفاتورة
                </button>
                <button type="button" onClick={handleCloseModal} className="px-4 border border-gray-200 dark:border-primary/40 text-gray-500 font-bold text-sm py-3 rounded-xl hover:bg-gray-50 transition cursor-pointer">
                  إلغاء
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default AddInvoiceModal;