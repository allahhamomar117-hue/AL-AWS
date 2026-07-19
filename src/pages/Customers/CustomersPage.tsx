import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  LuSearch,
  LuPrinter,
  LuFilter,
  LuEye,
  LuPencil,
  LuCreditCard,
} from 'react-icons/lu';
import { supabase } from '../../utils/supabaseClient'; // استدعاء عميل سوبابيز المشترك
import AddCustomerPopup from './AddCustomerPopup';
import type { NewCustomerData } from './AddCustomerPopup';
import AddTransactionPopup from './AddTransactionPopup';

// --- Types ---
interface CustomerRowProps {
  id: string;
  initials: string;
  name: string;
  location: string;
  balance: number;
  lastPayment: string;
  phone?: string;
  notes?: string;
}

interface CustomerRecord {
  id: string;
  name: string;
  initials?: string;
  location?: string;
  balance?: number;
  phone?: string;
  notes?: string;
  last_payment?: string;
}

// --- Components ---
const CustomerRow: React.FC<CustomerRowProps & { onNavigate: () => void }> = ({
  initials,
  name,
  location,
  balance,
  lastPayment,
  phone,
  notes,
  onNavigate,
}) => {
  const isNegative = balance < 0;

  return (
    <div className="grid grid-cols-7 items-center py-4 px-6 border-b border-secondaryLighter dark:border-primary hover:bg-secondaryLighter/20 transition-colors">
      {/* العميل والشركة (2 أعمدة) */}
      <div className="flex items-center gap-3 col-span-2">
        <div className="w-10 h-10 rounded-lg bg-primaryLight/20 flex items-center justify-center font-bold text-primary dark:text-primaryLight flex-shrink-0">
          {initials}
        </div>
        <div className="truncate">
          <h5 className="font-bold text-primary dark:text-surface truncate">
            {name}
          </h5>
          <p className="text-xs text-secondary dark:text-secondaryLight truncate">
            {location}
          </p>
        </div>
      </div>

      {/* رقم الموبايل (عمود واحد) */}
      <div
        className="text-right text-secondary dark:text-secondaryLight text-sm"
        dir="ltr"
      >
        {phone || '—'}
      </div>

      {/* الرصيد الحالي (عمود واحد) */}
      <div
        className={`text-right font-bold dir-ltr ${isNegative ? 'text-error' : 'text-success'}`}
      >
        {balance.toLocaleString()} $
      </div>

      {/* آخر عملية دفع (عمود واحد) */}
      <div className="text-right text-secondary dark:text-secondaryLight text-sm">
        {lastPayment ? new Date(lastPayment).toLocaleDateString('ar-SY') : '—'}
      </div>

      {/* خانة الملاحظات (عمود واحد) */}
      <div className="text-right text-secondary dark:text-secondaryLight text-sm truncate px-2 italic">
        {notes || (
          <span className="text-secondaryLighter dark:text-primaryLight">
            لا يوجد
          </span>
        )}
      </div>

      {/* الإجراءات (عمود واحد) */}
      <div className="flex justify-end gap-3">
        <button
          onClick={onNavigate}
          className="text-secondary hover:text-primary transition-colors cursor-pointer"
        >
          <LuEye size={18} />
        </button>
        <button className="text-secondary hover:text-primary transition-colors cursor-pointer">
          <LuPencil size={18} />
        </button>
      </div>
    </div>
  );
};

const CustomersPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTransactionOpen, setIsTransactionOpen] = useState(false);
  const [customers, setCustomers] = useState<CustomerRowProps[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();
  const { lang } = useParams<{ lang: string }>();

  // جلب بيانات العملاء من السيرفر حياً
  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .order('name', { ascending: true });

      if (!error && data) {
        const mapped: CustomerRowProps[] = data.map((c: CustomerRecord) => ({
          id: c.id,
          name: c.name,
          initials: c.initials || c.name.substring(0, 2).toUpperCase(),
          location: c.location || '',
          balance: Number(c.balance || 0),
          lastPayment: c.last_payment || '',
          phone: c.phone || '',
          notes: c.notes || '',
        }));
        setCustomers(mapped);
      }
    } catch (err) {
      console.error('Error fetching customers:', err);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchCustomers();
  }, [fetchCustomers]);

  // إضافة عميل جديد لقاعدة البيانات وحفظه
  const handleSaveCustomer = async (newCustomer: NewCustomerData) => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .insert([
          {
            name: newCustomer.name,
            initials:
              newCustomer.initials ||
              newCustomer.name.substring(0, 2).toUpperCase(),
            location: newCustomer.location,
            phone: newCustomer.phone,
            balance: Number(newCustomer.balance) || 0,
            notes: newCustomer.notes,
            last_payment: new Date().toISOString().split('T')[0],
          },
        ])
        .select();

      if (!error && data) {
        // إعادة تحديث القائمة فوراً لضمان جلب الـ ID المتولد من السيرفر
        fetchCustomers();
        setIsModalOpen(false);
      }
    } catch (err) {
      console.error('Error creating customer:', err);
    }
  };

  const handleAddTransaction = () => {
    // هنا يمكن ربط إضافة الحركات المالية لاحقاً وتعديل رصيد العميل حياً
    setIsTransactionOpen(false);
  };

  // تصفية العملاء برمجياً بناءً على حقل البحث (الاسم أو الموبايل)
  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery))
  );

  // حساب متأخرات السداد تلقائياً (مجموع الأرصدة السالبة فقط)
  const totalDebts = customers
    .filter((c) => c.balance < 0)
    .reduce((sum, c) => sum + Math.abs(c.balance), 0);

  return (
    <div
      className="p-6 font-cairo bg-background dark:bg-primary min-h-screen"
      dir="rtl"
    >
      {/* Page Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-2xl font-black text-primary dark:text-surface">
            إدارة العملاء
          </h1>
          <p className="text-secondary dark:text-secondaryLight">
            تتبع وإدارة بيانات العملاء والشركات المتعاقدة حياً
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-gradient-to-r from-primary to-primaryLight text-surface cursor-pointer
           px-6 py-2.5 rounded-xl font-bold flex items-center gap-2 transition-all duration-300
           hover:scale-105 hover:shadow-lg hover:animate-pulse"
        >
          <LuCreditCard /> إضافة عميل جديد
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-6 mb-8">
        <div className="bg-surface dark:bg-primaryDark p-6 rounded-2xl border-r-4 border-error shadow-sm">
          <p className="text-secondary text-sm mb-1">
            متأخرات السداد الإجمالية
          </p>
          <h2 className="text-3xl font-black text-error dir-ltr text-right">
            {totalDebts.toLocaleString()} $
          </h2>
        </div>
        <div className="bg-surface dark:bg-primaryDark p-6 rounded-2xl border-r-4 border-success shadow-sm">
          <p className="text-secondary text-sm mb-1">إجمالي العملاء المسجلين</p>
          <h2 className="text-3xl font-black text-primary dark:text-surface">
            {loading ? '...' : customers.length}
          </h2>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-surface dark:bg-primaryDark rounded-2xl shadow-sm border border-secondaryLighter overflow-hidden">
        <div className="p-4 border-b border-secondaryLighter flex gap-2">
          <div className="relative flex-1">
            <LuSearch className="absolute right-3 top-3 text-secondary" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-secondaryLighter/30 p-2 pr-10 rounded-lg outline-none text-primary dark:text-surface text-sm"
              placeholder="ابحث باسم العميل أو رقم الجوال..."
            />
          </div>
          <button className="flex items-center gap-2 px-4 py-2 border border-secondaryLighter rounded-lg text-secondary text-sm cursor-pointer hover:bg-secondaryLighter/20">
            <LuFilter /> تصفية
          </button>
          <button
            onClick={() => window.print()}
            className="p-2 border border-secondaryLighter rounded-lg text-secondary cursor-pointer hover:bg-secondaryLighter/20"
          >
            <LuPrinter />
          </button>
        </div>

        {/* Table Head */}
        <div className="grid grid-cols-7 p-4 text-sm font-bold text-secondary bg-secondaryLighter/10">
          <div className="col-span-2">العميل والشركة</div>
          <div className="text-right">رقم الموبايل</div>
          <div className="text-right">الرصيد الحالي</div>
          <div className="text-right">آخر عملية دفع</div>
          <div className="text-right">الملاحظات</div>
          <div className="text-left pl-2">الإجراءات</div>
        </div>

        {/* Rows Container */}
        {loading ? (
          <div className="p-10 text-center text-secondary text-sm">
            جاري جلب قائمة العملاء بأمان...
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-10 text-center text-secondary text-sm">
            لا يوجد عملاء يطابقون محددات البحث.
          </div>
        ) : (
          filteredCustomers.map((customer) => (
            <CustomerRow
              key={customer.id}
              {...customer}
              onNavigate={() =>
                navigate(`/${lang || 'ar'}/customers/${customer.id}`)
              }
            />
          ))
        )}
      </div>

      {/* Popups */}
      <AddCustomerPopup
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveCustomer}
      />

      <AddTransactionPopup
        isOpen={isTransactionOpen}
        onClose={() => setIsTransactionOpen(false)}
        onAdd={handleAddTransaction}
      />
    </div>
  );
};

export default CustomersPage;
