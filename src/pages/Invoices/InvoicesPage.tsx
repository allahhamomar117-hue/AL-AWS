import React, { useState, useEffect } from 'react';
import { LuHistory, LuEye, LuPencil, LuTrash2 } from 'react-icons/lu';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../../utils/supabaseClient';
import EditInvoiceModal from './EditInvoiceModal';
import AddInvoiceModal from './AddInvoiceModal';
import EditInvoiceItemModal from './EditInvoiceItemModal';
import DeleteConfirmModal from './DeleteConfirmModal'; // استيراد بوب أب الحذف الجديد
import type { NewInvoiceFormData } from './AddInvoiceModal';

interface InvoiceRowProps {
  id: string;
  invoiceNumber: number;
  client: string;
  date: string;
  amount: number;
  onView: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

const InvoiceHistoryRow: React.FC<InvoiceRowProps> = ({
  invoiceNumber,
  client,
  date,
  amount,
  onView,
  onEdit,
  onDelete,
}) => (
  <div className="grid grid-cols-5 items-center p-4 border-b border-secondaryLighter dark:border-primary/20 hover:bg-secondaryLighter/10 dark:hover:bg-primary/30 transition-colors text-right text-xs md:text-sm text-secondary dark:text-secondaryLight font-medium">
    <div
      className="flex items-center justify-end gap-1 font-mono font-bold text-gray-900 dark:text-surface"
      dir="ltr"
    >
      <span>$</span>
      <span className="select-all">
        {amount.toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}
      </span>
    </div>

    <div
      className="text-secondary/80 dark:text-secondaryLight/80 font-mono text-center"
      dir="ltr"
    >
      {new Date(date).toLocaleDateString('en-GB')}
    </div>

    <div className="text-primary dark:text-surface font-bold truncate px-2 text-center">
      {client}
    </div>

    <div className="text-secondary/60 dark:text-secondaryLight/50 font-mono text-center">
      #{invoiceNumber}
    </div>

    <div className="flex items-center justify-end gap-1.5">
      <button
        onClick={(e) => {
          e.stopPropagation();
          onView();
        }}
        title="عرض الفاتورة"
        className="p-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-400 transition active:scale-95 cursor-pointer"
      >
        <LuEye className="w-4 h-4" />
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onEdit?.();
        }}
        title="تعديل الفاتورة"
        className="p-1.5 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-400 transition active:scale-95 cursor-pointer"
      >
        <LuPencil className="w-4 h-4" />
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete?.();
        }}
        title="حذف الفاتورة"
        className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 transition active:scale-95 cursor-pointer"
      >
        <LuTrash2 className="w-4 h-4" />
      </button>
    </div>
  </div>
);

const InvoicesPage: React.FC = () => {
  const navigate = useNavigate();
  const { lang } = useParams<{ lang: string }>();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // التحكم في مودال تعديل الحقول الفردية للفاتورة
  const [isEditItemModalOpen, setIsEditItemModalOpen] = useState(false);
  const [selectedInvoiceToEdit, setSelectedInvoiceToEdit] = useState<{
    id: string;
    invoiceNumber: number;
    client: string;
    amount: number;
    date: string;
  } | null>(null);

  // التحكم في بوب أب تأكيد الحذف المخصص
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState<{
    id: string;
    number: number;
  } | null>(null);

  const [invoiceHeader, setInvoiceHeader] = useState({
    title: 'فاتورة',
    factoryName: 'معمل الأوس (صناعة قوالب وحقن بلاستيك)',
    address: 'العنوان: القدم - قبل جسر سبينة',
    phone: '0944418415',
    invoiceNumber: '1',
  });

  const [recentInvoices, setRecentInvoices] = useState<InvoiceRowProps[]>([]);

  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });

  const fetchInvoicesPageData = async () => {
    setLoading(true);
    try {
      const { data: settingsData } = await supabase
        .from('invoice_settings')
        .select('*')
        .eq('id', 1)
        .single();

      const { data: invoicesData } = await supabase
        .from('invoices')
        .select('*')
        .order('invoice_number', { ascending: false })
        .limit(10);

      if (settingsData) {
        setInvoiceHeader({
          title: settingsData.title,
          factoryName: settingsData.factory_name,
          address: settingsData.address,
          phone: settingsData.phone,
          invoiceNumber: String(settingsData.invoice_counter || 1),
        });
      }

      if (invoicesData) {
        const mappedInvoices: InvoiceRowProps[] = invoicesData.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoice_number,
          client: inv.client_name,
          date: inv.date,
          amount: Number(inv.amount),
          onView: () => navigate(`/${lang || 'ar'}/invoices/${inv.id}`),
        }));
        setRecentInvoices(mappedInvoices);
      }
    } catch (err) {
      console.error('Error fetching invoices data:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchInvoicesPageData();
  }, [lang]);

  // دالة تحديث السيرفر والكاش المحلي عند حفظ التعديلات
  const handleUpdateInvoiceData = async (
    id: string,
    updatedData: { client: string; amount: number; date: string }
  ) => {
    try {
      const { error } = await supabase
        .from('invoices')
        .update({
          client_name: updatedData.client,
          amount: updatedData.amount,
          date: updatedData.date,
        })
        .eq('id', id);

      if (!error) {
        setRecentInvoices((prev) =>
          prev.map((inv) =>
            inv.id === id
              ? {
                  ...inv,
                  client: updatedData.client,
                  amount: updatedData.amount,
                  date: updatedData.date,
                }
              : inv
          )
        );
      } else {
        console.error('خطأ أثناء تحديث بيانات الفاتورة:', error);
      }
    } catch (err) {
      console.error('حدث خطأ غير متوقع أثناء التعديل:', err);
    }
  };

  // دالة فتح بوب أب الحذف المخصص مع تخزين بيانات السطر المحدد
  const openDeleteConfirmation = (id: string, invoiceNumber: number) => {
    setInvoiceToDelete({ id, number: invoiceNumber });
    setIsDeleteModalOpen(true);
  };

  // الدالة الفعلية للحذف التي يتم تشغيلها عند الضغط على زر "نعم، احذف" من المودال المخصص
  const handleConfirmDeleteInvoice = async () => {
    if (!invoiceToDelete) return;

    try {
      const { error } = await supabase
        .from('invoices')
        .delete()
        .eq('id', invoiceToDelete.id);
      if (!error) {
        setRecentInvoices((prev) =>
          prev.filter((inv) => inv.id !== invoiceToDelete.id)
        );
      } else {
        console.error('حدث خطأ أثناء الحذف:', error);
      }
    } catch (err) {
      console.error('حدث خطأ أثناء الحذف:', err);
    } finally {
      setIsDeleteModalOpen(false);
      setInvoiceToDelete(null);
    }
  };

  const handleSaveNewInvoice = async (invoiceData: NewInvoiceFormData) => {
    try {
      // 1. فصل product_id (و customer_id إن احتجت عدم إرساله لجدول الفواتير) عن باقي بيانات الفاتورة
      const { product_id, customer_id, ...invoiceDataToSave } = invoiceData as any;

      // 2. حفظ الفاتورة في السيرفر مع طلب إرجاع السطر المضاف باستخدام select().single()
      const { data: insertedInvoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert([invoiceDataToSave])
        .select()
        .single();

      if (invoiceError) {
        console.error('خطأ أثناء حفظ الفاتورة:', invoiceError);
        alert('حدث خطأ ولم يتم حفظ الفاتورة: ' + invoiceError.message);
        return;
      }

      // ==========================================
      // === التعديلات الجديدة: الديون والرصيد ===
      // ==========================================
      if (customer_id) {
        // أ. إضافة الحركة لسجل العميل (كـ دين عليه)
        const { error: txError } = await supabase
          .from('customer_transactions')
          .insert([{
            customer_id: customer_id,
            type: 'purchase', // نعتبرها مشتريات لتكون موجبة في حسابه
            title: `فاتورة مبيعات رقم #${insertedInvoice.invoice_number}`, 
            amount: Math.abs(invoiceData.amount), // القيمة المطلوبة للدفع
            date: new Date().toISOString().split('T')[0],
            status: 'completed' 
          }]);

        if (txError) console.error('خطأ في تسجيل حركة الزبون:', txError);

        // ب. تحديث الرصيد الإجمالي للعميل
        const { data: customerData, error: fetchError } = await supabase
          .from('customers')
          .select('balance')
          .eq('id', customer_id)
          .single();

        if (!fetchError && customerData) {
          const currentBalance = Number(customerData.balance) || 0;
          const newBalance = currentBalance + Number(invoiceData.amount);

          const { error: balanceError } = await supabase
            .from('customers')
            .update({ balance: newBalance })
            .eq('id', customer_id);

          if (balanceError) console.error('خطأ في تحديث رصيد الزبون:', balanceError);
        }
      }
      // ==========================================

      // 3. خصم الكمية من المستودع إذا كانت الفاتورة فاتورة منتجات
      if (product_id) {
        const { data: productData, error: fetchError } = await supabase
          .from('products')
          .select('stock')
          .eq('id', product_id)
          .single();

        if (!fetchError && productData) {
          const newStock = productData.stock - invoiceData.item_quantity;
          await supabase
            .from('products')
            .update({ stock: newStock })
            .eq('id', product_id);
        }
      }

      if (insertedInvoice) {
        // تحديث الجدول المحلي مباشرة لضمان ظهور الفاتورة عند العودة
        setRecentInvoices((prev) => [
          {
            id: insertedInvoice.id,
            invoiceNumber: insertedInvoice.invoice_number,
            client: insertedInvoice.client_name,
            date: insertedInvoice.date,
            amount: Number(insertedInvoice.amount),
            onView: () => navigate(`/${lang || 'ar'}/invoices/${insertedInvoice.id}`),
          },
          ...prev.slice(0, 9), // الحفاظ على آخر 10 فواتير فقط
        ]);

        // إغلاق مودال الإضافة
        setIsAddModalOpen(false);
        
        // التوجيه الفوري لصفحة عرض الفاتورة الجديدة
        navigate(`/${lang || 'ar'}/invoices/${insertedInvoice.id}`);
      }
    } catch (error) {
      console.error('خطأ غير متوقع:', error);
      alert('حدث خطأ غير متوقع.');
    }
  };

  const handleSaveHeaderSettings = async (newData: typeof invoiceHeader) => {
    try {
      const { error } = await supabase
        .from('invoice_settings')
        .update({
          title: newData.title,
          factory_name: newData.factoryName,
          address: newData.address,
          phone: newData.phone,
          invoice_counter: Number(newData.invoiceNumber),
        })
        .eq('id', 1);

      if (!error) {
        setInvoiceHeader(newData);
        setIsEditModalOpen(false);
      }
    } catch (err) {
      console.error('Error updating settings:', err);
    }
  };

  if (loading) {
    return (
      <div className="text-center p-20 font-cairo text-primary dark:text-surface">
        جاري جلب سجل الفواتير وإعدادات معمل الأوس...
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-background dark:bg-primary p-4 md:p-6 font-cairo flex transition-colors duration-300"
      dir="rtl"
    >
      <main className="flex-1 overflow-y-auto">
        {/* سيكشن هيدر الفاتورة المعروض الحالي */}
        <section className="bg-surface dark:bg-primaryDark rounded-2xl shadow-sm border border-secondaryLight dark:border-primary/40 p-6 md:p-8 mb-8 max-w-4xl mx-auto relative overflow-hidden transition-all duration-200 hover:shadow-md">
          <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-gray-100 dark:border-primary/20 pb-6 mb-6">
            <div className="text-right w-full sm:w-auto flex flex-col gap-1">
              <h2 className="text-4xl md:text-5xl font-black text-[#06372b] dark:text-surface mb-2 leading-none">
                {invoiceHeader.title}
              </h2>
              <p className="font-bold text-base text-gray-900 dark:text-secondaryLight">
                {invoiceHeader.factoryName}
              </p>
              <p className="text-xs text-gray-500 dark:text-secondaryLight/70">
                {invoiceHeader.address}
              </p>
              <p className="text-xs text-gray-500 dark:text-secondaryLight/70">
                الهاتف:{' '}
                <span className="font-mono text-gray-900 dark:text-surface font-bold">
                  {invoiceHeader.phone}
                </span>
              </p>
            </div>

            <div className="w-full sm:w-auto flex flex-col items-start sm:items-end gap-2">
              <div className="text-xl font-black text-[#06372b] dark:text-surface tracking-wider">
                AL-AWS
              </div>
              <div className="space-y-0.5 text-xs text-gray-500 dark:text-secondaryLight/70 mt-1">
                <p>
                  رقم الفاتورة القادمة:{' '}
                  <span className="font-mono text-gray-900 dark:text-surface font-bold">
                    #{invoiceHeader.invoiceNumber}
                  </span>
                </p>
                <p>
                  التاريخ الحالي:{' '}
                  <span className="text-gray-900 dark:text-surface font-bold font-mono inline-block dir-ltr">
                    {currentDate}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-start items-stretch gap-4">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="bg-primary dark:bg-primaryLight text-white dark:text-primaryDark font-bold text-xs px-5 py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-primary/90 dark:hover:bg-primaryLight/90 transition active:scale-95 shadow-sm cursor-pointer"
            >
              <span>إضافة فاتورة جديدة</span>
            </button>

            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="border border-secondaryLighter dark:border-primary/40 text-primary dark:text-primaryLight font-bold text-xs px-5 py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-primaryLight/20 dark:hover:bg-primary/50 transition active:scale-95 shadow-sm cursor-pointer"
            >
              <span>تعديل بيانات المعمل</span>
            </button>
          </div>
        </section>

        {/* سيكشن السجل التاريخي للفواتير */}
        <section className="bg-surface dark:bg-primaryDark rounded-2xl shadow-sm border border-secondaryLighter dark:border-primary/20 p-6 max-w-4xl mx-auto transition-all duration-200 hover:shadow-md">
          <div className="flex justify-between items-center mb-4">
            <div className="flex items-center gap-2 text-primary dark:text-surface">
              <LuHistory className="w-4 h-4 text-secondary dark:text-secondaryLight" />
              <h3 className="font-black text-base">
                سجل الفواتير الأخيرة (المسجلة حياً)
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-5 bg-secondaryLighter dark:bg-primary p-3 rounded-xl text-xs font-bold text-secondary dark:text-secondaryLight tracking-wider">
            <div className="text-right">المبلغ الإجمالي</div>
            <div className="text-center">التاريخ</div>
            <div className="text-center">العميل</div>
            <div className="text-center">رقم الفاتورة</div>
            <div className="text-left">التحكم والإجراءات</div>
          </div>

          <div className="divide-y divide-secondaryLighter/40 dark:divide-primary/10">
            {recentInvoices.length === 0 ? (
              <div className="p-8 text-center text-sm text-secondary">
                لا يوجد فواتير مسجلة في السيرفر حتى الآن.
              </div>
            ) : (
              recentInvoices.map((inv) => (
                <InvoiceHistoryRow
                  key={inv.id}
                  id={inv.id}
                  invoiceNumber={inv.invoiceNumber}
                  client={inv.client}
                  date={inv.date}
                  amount={inv.amount}
                  onView={inv.onView}
                  onEdit={() => {
                    setSelectedInvoiceToEdit({
                      id: inv.id,
                      invoiceNumber: inv.invoiceNumber,
                      client: inv.client,
                      amount: inv.amount,
                      date: inv.date,
                    });
                    setIsEditItemModalOpen(true);
                  }}
                  onDelete={() =>
                    openDeleteConfirmation(inv.id, inv.invoiceNumber)
                  }
                />
              ))
            )}
          </div>
        </section>
      </main>

      <EditInvoiceModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        currentData={invoiceHeader}
        onSave={handleSaveHeaderSettings}
      />

      <AddInvoiceModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveNewInvoice}
      />

      {/* بوب آب تعديل بيانات الفاتورة المربوط حياً بالـ API */}
      <EditInvoiceItemModal
        isOpen={isEditItemModalOpen}
        onClose={() => setIsEditItemModalOpen(false)}
        invoiceData={selectedInvoiceToEdit}
        onSave={handleUpdateInvoiceData}
      />

      {/* بوب آب تأكيد حذف الفاتورة المخصص والجديد */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setInvoiceToDelete(null);
        }}
        onConfirm={handleConfirmDeleteInvoice}
        invoiceNumber={invoiceToDelete?.number}
      />
    </div>
  );
};

export default InvoicesPage;