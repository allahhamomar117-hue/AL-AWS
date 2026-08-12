import {
  FaBox,
  FaMoneyBill,
  FaUsers,
  FaClipboardList,
  FaPlus,
  FaCog,
  FaSignOutAlt,
  FaChevronRight,
  FaCubes,
} from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
// استيراد عميل السوبابيس (تأكد من صحة المسار النسبي بحسب مجلد الـ Sidebar لديك)
import { supabase } from '../utils/supabaseClient';
import AddInvoiceModal from '../pages/Invoices/AddInvoiceModal';

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [view, setView] = useState('menu');
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem('darkMode') === 'true'
  );

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // حل مشكلة /ar/ وطريقة استخراج اللغة الحالية من الرابط
  const segments = location.pathname.split('/').filter(Boolean);
  const currentLang =
    segments[0] === 'en' || segments[0] === 'ar' ? segments[0] : 'ar';

  const isActiveRoute = (path: string) => {
    const lastSegment = segments[segments.length - 1];
    return lastSegment === path || location.pathname.includes(`/${path}`);
  };

  const menu = [
    { name: 'القوالب', icon: FaCubes, path: 'molds' },
    { name: 'المستودع', icon: FaBox, path: 'inventory' },
    { name: 'المدفوعات', icon: FaMoneyBill, path: 'expenses' },
    { name: 'العملاء', icon: FaUsers, path: 'customers' },
    { name: 'الفواتير', icon: FaClipboardList, path: 'invoices' },
  ];

  const openSidebarIfNeeded = () => {
    if (collapsed) setCollapsed(false);
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('darkMode', String(darkMode));
  }, [darkMode]);

  // ربط دالة الحفظ بـ Supabase حياً وتضمين كافة الأعمدة التفصيلية
  const handleSaveNewInvoice = async (formData: {
    client_name: string;
    client_address: string;
    discount: number;
    notes: string;
    amount: number;
    item_title?: string;
    item_subtitle?: string;
    item_reference?: string;
    item_material_type?: string;
    item_material_qty?: string;
    item_quantity?: number;
    item_weight?: string;
    item_time?: string;
    item_total_time?: string;
    item_price?: number;
  }) => {
    try {
      // 1. جلب الرقم التسلسلي الحالي للفاتورة مباشرة من السيرفر لضمان الدقة
      const { data: settingsData, error: settingsError } = await supabase
        .from('invoice_settings')
        .select('invoice_counter')
        .eq('id', 1)
        .single();

      if (settingsError || !settingsData) {
        console.error('خطأ أثناء جلب عداد الفواتير:', settingsError);
        alert('حدث خطأ أثناء جلب إعدادات الفاتورة');
        return;
      }

      const currentCounter = Number(settingsData.invoice_counter) || 1;

      // 2. إدراج بيانات الفاتورة الجديدة كاملة (الحقول الأساسية والتفصيلية الصناعية)
      const { data: insertedInvoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert([
          {
            invoice_number: currentCounter,
            client_name: formData.client_name,
            client_address: formData.client_address,
            discount: formData.discount,
            notes: formData.notes,
            date: new Date().toISOString().split('T')[0], // تاريخ اليوم الحالي
            amount: formData.amount, // القيمة الإجمالية المحسوبة بالمودال تلقائياً

            // الأعمدة الجديدة التفصيلية لحفظ كل المعلومات
            item_title: formData.item_title,
            item_subtitle: formData.item_subtitle,
            item_reference: formData.item_reference,
            item_material_type: formData.item_material_type,
            item_material_qty: formData.item_material_qty,
            item_quantity: formData.item_quantity,
            item_weight: formData.item_weight,
            item_time: formData.item_time,
            item_total_time: formData.item_total_time,
            item_price: formData.item_price,
          },
        ])
        .select()
        .single();

      if (invoiceError) {
        console.error('خطأ أثناء حفظ الفاتورة الجديدة:', invoiceError);
        alert('فشل حفظ الفاتورة، يرجى التحقق من الحقول');
        return;
      }

      // 3. تحديث العداد في جدول الإعدادات للفاتورة القادمة (+1)
      await supabase
        .from('invoice_settings')
        .update({ invoice_counter: currentCounter + 1 })
        .eq('id', 1);

      // 4. إغلاق المودال بعد إتمام العمليات بنجاح
      setIsAddModalOpen(false);

      // 5. إطلاق حدث مخصص لتحديث البيانات في جداول النظام حياً
      window.dispatchEvent(new Event('invoiceSavedFromSidebar'));

      // 6. التوجيه الفوري والمباشر إلى الفاتورة التي تم إنشاؤها لتعرض معلوماتها دغري
      if (insertedInvoice && insertedInvoice.id) {
        navigate(`/${currentLang}/invoices/${insertedInvoice.id}`);
      } else {
        // في حال عدم توفر معرف فرعي مخصص للمعاينة، يوجهك لجدول الفواتير العام
        navigate(`/${currentLang}/invoices`);
      }
    } catch (err) {
      console.error('حدث خطأ غير متوقع في القائمة الجانبية:', err);
    }
  };

  // دالة تسجيل الخروج المعدلة
 // دالة تسجيل الخروج المعدلة
  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('خطأ أثناء تسجيل الخروج:', error.message);
        alert('حدث خطأ أثناء محاولة تسجيل الخروج.');
        return;
      }
      // توجيه المتصفح للمسار الرئيسي للمشروع (الجذر)
      // النظام سيكتشف عدم وجود جلسة (Session) وسيعرض صفحة الدخول تلقائياً
      window.location.replace('/'); 
    } catch (err) {
      console.error('حدث خطأ غير متوقع:', err);
    }
  };
  return (
    <>
      <div
        className={`
          relative
          ${collapsed ? 'w-20' : 'w-64'}
          h-screen sticky top-0
          bg-primaryHover dark:bg-primary
          text-surface flex flex-col justify-between
          p-4 border-l border-secondaryLighter
          transition-all duration-300
          hover:shadow-2xl
        `}
      >
        {/* collapse button */}
        <button
          onClick={() => {
            setCollapsed(!collapsed);
            setView('menu');
          }}
          className="
            absolute -left-3 top-6
            bg-primaryDark border border-secondaryLighter
            rounded-full p-2 shadow-md
            hover:scale-110 hover:bg-primaryHover
            transition-all duration-300 cursor-pointer z-50
          "
        >
          <FaChevronRight
            className={`transition-transform duration-300 ${
              collapsed ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* TOP */}
        <div>
          {!collapsed && (
            <div
              onClick={() => navigate('/')}
              className="
                mb-8 flex justify-center items-center
                transition-transform cursor-pointer duration-200 
                hover:scale-105 max-w-[160px] md:max-w-[180px] mx-auto
              "
            >
              <img
                src="/logo.png"
                alt="Al-Aws Logo"
                className="w-22 h-auto object-contain block"
              />
            </div>
          )}

          {/* MENU */}
          <div className="flex flex-col gap-2">
            {view === 'menu' &&
              menu.map((item, i) => {
                const Icon = item.icon;
                const isActive = isActiveRoute(item.path);

                return (
                  <button
                    key={i}
                    onClick={() => navigate(`/${currentLang}/${item.path}`)}
                    title={collapsed ? item.name : ''}
                    className={`
                      group relative flex items-center
                      ${collapsed ? 'justify-center' : 'gap-3 px-4'}
                      py-3 rounded-xl cursor-pointer
                      transition-all duration-300 ease-out
                      hover:bg-primaryDark
                      hover:scale-[1.03]
                      hover:shadow-lg hover:shadow-black/20
                      active:scale-95
                      ${
                        isActive
                          ? 'text-primaryLight bg-primaryDark shadow-md'
                          : 'text-secondaryLight hover:text-primaryLight'
                      }
                    `}
                  >
                    <Icon className="text-lg transition-transform duration-300 group-hover:translate-x-1" />

                    {!collapsed && (
                      <span className="font-medium text-sm relative">
                        {item.name}
                        {isActive && (
                          <div className="absolute left-0 right-0 -bottom-1 h-[2px] bg-primaryLight rounded-full" />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}

            {/* SETTINGS */}
            {view === 'settings' && (
              <div className="flex flex-col gap-1">
                <button
                  onClick={() => setView('menu')}
                  className="
                    mb-4 flex items-center gap-2 text-xs
                    text-primaryLight hover:underline px-2
                    cursor-pointer
                  "
                >
                  ← رجوع للقائمة
                </button>

                <button
                  onClick={() => setDarkMode(!darkMode)}
                  className="
                    flex justify-between items-center px-3 py-3 rounded-xl
                    hover:bg-primaryDark hover:scale-[1.02]
                    transition-all duration-300
                    text-secondaryLight cursor-pointer
                  "
                >
                  <span className="text-sm">الوضع الليلي</span>
                  <span className="text-lg">{darkMode ? '☀️' : '🌙'}</span>
                </button>

                <button
                  className="
                    flex justify-between items-center px-3 py-3 rounded-xl
                    hover:bg-primaryDark hover:scale-[1.02]
                    transition-all duration-300
                    text-secondaryLight cursor-pointer
                  "
                >
                  <span>اللغة</span>
                  <span className="text-xs opacity-70">AR / EN</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM */}
        <div className="flex flex-col gap-3 border-t border-secondaryLighter pt-4">
          {/* Add invoice */}
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="
              bg-primaryLight text-primaryDarker
              py-3 rounded-xl flex items-center justify-center
              font-bold text-sm cursor-pointer
              transition-all duration-300
              hover:scale-[1.04]
              hover:shadow-xl
              hover:brightness-110
              active:scale-95
            "
          >
            <FaPlus />
            {!collapsed && <span className="ml-2">إضافة فاتورة</span>}
          </button>

          {/* Settings */}
          <button
            onClick={() => {
              openSidebarIfNeeded();
              setView((prev) => (prev === 'settings' ? 'menu' : 'settings'));
            }}
            className={`
              flex items-center py-2 cursor-pointer
              transition-all duration-300
              ${collapsed ? 'justify-center' : 'gap-3 px-4'}
              ${
                view === 'settings'
                  ? 'text-primaryLight'
                  : 'text-secondaryLight hover:text-primaryLight'
              }
              hover:scale-[1.02]
            `}
          >
            <FaCog />
            {!collapsed && <span className="text-sm">الإعدادات</span>}
          </button>

          {/* Logout */}
          <button
            onClick={handleLogout}
            className={`
              flex items-center text-error
              hover:text-error/70 transition-all duration-300
              py-2 cursor-pointer hover:scale-[1.02]
              ${collapsed ? 'justify-center' : 'gap-3 px-4'}
            `}
          >
            <FaSignOutAlt />
            {!collapsed && <span className="text-sm">خروج</span>}
          </button>
        </div>
      </div>

      <AddInvoiceModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveNewInvoice}
      />
    </>
  );
}