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
  FaTimes,
  FaUserTie,
} from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
// استيراد عميل السوبابيس (تأكد من صحة المسار النسبي بحسب مجلد الـ Sidebar لديك)
import { supabase } from '../utils/supabaseClient';
import AddInvoiceModal from '../pages/Invoices/AddInvoiceModal';
import LogoutConfirmModal from './components/LogoutConfirmModal';
import {
  getNextInvoiceNumber,
  syncInvoiceCounter,
} from '../pages/Invoices/invoiceNumber';
import { useLang } from './hooks/useLang';
import { useTenant } from './contexts/TenantContext';

type SidebarProps = {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
};

export default function Sidebar({
  mobileOpen = false,
  onMobileClose,
}: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, isArabic } = useLang();
  const {
    companyId,
    company,
    appSettings,
    membership,
    isDemoGuest,
    notifyDemoBlocked,
  } = useTenant();
  const logoSrc = company?.logo_url || appSettings.logo_url || '/logo.png';

  const [collapsed, setCollapsed] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [processedLogoSrc, setProcessedLogoSrc] = useState(logoSrc);

  useEffect(() => {
    let active = true;
    setProcessedLogoSrc(logoSrc);

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context || !canvas.width || !canvas.height) return;

        context.drawImage(image, 0, 0);
        const imageData = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height
        );
        const pixels = imageData.data;
        for (let index = 0; index < pixels.length; index += 4) {
          const red = pixels[index];
          const green = pixels[index + 1];
          const blue = pixels[index + 2];
          if (
            red !== undefined &&
            green !== undefined &&
            blue !== undefined &&
            red >= 232 &&
            green >= 232 &&
            blue >= 232 &&
            Math.max(red, green, blue) - Math.min(red, green, blue) <= 18
          ) {
            pixels[index + 3] = 0;
          }
        }
        context.putImageData(imageData, 0, 0);
        if (active) setProcessedLogoSrc(canvas.toDataURL('image/png'));
      } catch {
        if (active) setProcessedLogoSrc(logoSrc);
      }
    };
    image.onerror = () => {
      if (active) setProcessedLogoSrc(logoSrc);
    };
    image.src = logoSrc;

    return () => {
      active = false;
    };
  }, [logoSrc]);

  // حل مشكلة /ar/ وطريقة استخراج اللغة الحالية من الرابط
  const segments = location.pathname.split('/').filter(Boolean);
  const isDemoPath = segments[0] === 'demo';
  const currentLang = isDemoPath
    ? segments[1] === 'en' || segments[1] === 'ar'
      ? segments[1]
      : 'ar'
    : segments[0] === 'en' || segments[0] === 'ar'
      ? segments[0]
      : 'ar';
  const routePrefix = isDemoPath ? `/demo/${currentLang}` : `/${currentLang}`;

  const isActiveRoute = (path: string) => {
    const lastSegment = segments[segments.length - 1];
    return lastSegment === path || location.pathname.includes(`/${path}`);
  };

  const menu = [
    { name: t('nav.molds'), icon: FaCubes, path: 'molds' },
    { name: t('nav.inventory'), icon: FaBox, path: 'inventory' },
    { name: 'أمانات الزبائن والتشغيل', icon: FaCubes, path: 'customer-custody' },
    { name: t('nav.expenses'), icon: FaMoneyBill, path: 'expenses' },
    { name: t('nav.customers'), icon: FaUsers, path: 'customers' },
    { name: 'الموظفين والرواتب', icon: FaUserTie, path: 'employees' },
    { name: t('nav.invoices'), icon: FaClipboardList, path: 'invoices' },
  ];

  // الطي خاص بالديسكتوب فقط — داخل درج الجوال تظهر العناوين دائماً
  const showLabels = !collapsed || mobileOpen;

  // نفس نقطة توقف lg بتيلويند (64rem) — نستخدم matchMedia حتى تبقى متطابقة
  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== 'undefined' &&
      !window.matchMedia('(width >= 64rem)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(width >= 64rem)');
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
      setIsMobile(!e.matches);
      // لو انتقلنا للديسكتوب والدرج مفتوح، نغلقه حتى لا يبقى قفل التمرير شغالاً
      if (e.matches) onMobileClose?.();
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [onMobileClose]);

  // إغلاق الدرج بمفتاح Escape
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMobileClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen, onMobileClose]);

  // إغلاق الدرج بعد الانتقال لصفحة جديدة
  const go = (path: string) => {
    navigate(`${routePrefix}/${path}`);
    onMobileClose?.();
  };

  // الرجوع للرئيسية مع الحفاظ على اللغة الحالية.
  // navigate('/') كان بيوقع على تحويل الجذر الثابت لـ /ar فيرجّع الواجهة للعربي.
  const goHome = () => {
    navigate(routePrefix);
    onMobileClose?.();
  };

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
  }): Promise<boolean> => {
    try {
      // 1. حساب الرقم التسلسلي التالي من السيرفر (أكبر رقم مستخدم أو العداد)
      const currentCounter = await getNextInvoiceNumber();

      // 2. إدراج بيانات الفاتورة الجديدة كاملة (الحقول الأساسية والتفصيلية الصناعية)
      const { data: insertedInvoice, error: invoiceError } = await supabase
        .from('invoices')
        .insert([
          {
            company_id: companyId,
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
        return false;
      }

      // 3. تحديث العداد في جدول الإعدادات للفاتورة القادمة (+1)
      await syncInvoiceCounter(currentCounter);

      // 4. إغلاق المودال بعد إتمام العمليات بنجاح
      setIsAddModalOpen(false);

      // 5. إطلاق حدث مخصص لتحديث البيانات في جداول النظام حياً
      window.dispatchEvent(new Event('invoiceSavedFromSidebar'));

      // 6. التوجيه الفوري والمباشر إلى الفاتورة التي تم إنشاؤها لتعرض معلوماتها دغري
      if (insertedInvoice && insertedInvoice.id) {
        navigate(`${routePrefix}/invoices/${insertedInvoice.id}`);
      } else {
        // في حال عدم توفر معرف فرعي مخصص للمعاينة، يوجهك لجدول الفواتير العام
        navigate(`${routePrefix}/invoices`);
      }

      return true;
    } catch (err) {
      console.error('حدث خطأ غير متوقع في القائمة الجانبية:', err);
      return false;
    }
  };

  // تسجيل الخروج لم يعد فورياً: نفتح مودال التأكيد أولاً
  // (منطق signOut نفسه صار داخل LogoutConfirmModal ليُستخدم من أكثر من مكان)
  const handleLogoutClick = () => {
    setIsLogoutModalOpen(true);
    onMobileClose?.();
  };

  return (
    <>
      {/* طبقة تعتيم خلف الدرج على الجوال */}
      {mobileOpen && (
        <div
          onClick={onMobileClose}
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/*
        الغلاف الخارجي = سياق التموضع فقط (بدون overflow) حتى لا يُقصّ زر الطي.
        التمرير انتقل للحاوية الداخلية، لأن أي عنصر فيه overflow بيقصّ
        كل شي بيطلع برّا حدوده حتى لو كان absolute.
      */}
      <div
        aria-label={t('nav.menu')}
        aria-hidden={!mobileOpen && isMobile}
        className={`
          ${collapsed ? 'lg:w-20' : 'lg:w-64'}
          w-72 max-w-[85vw]
          bg-primaryHover dark:bg-primary
          text-surface
          border-e border-secondaryLighter
          transition-transform duration-300
          fixed inset-y-0 start-0 z-50
          ${mobileOpen ? 'translate-x-0' : 'drawer-closed'}
          lg:translate-x-0 lg:h-screen lg:sticky lg:top-0
          lg:hover:shadow-2xl
        `}
      >
        {/* زر إغلاق الدرج — جوال فقط */}
        <button
          onClick={onMobileClose}
          aria-label={t('common.close')}
          className="
            lg:hidden absolute top-4 end-4 p-2 rounded-lg
            hover:bg-primaryDark transition cursor-pointer z-10
          "
        >
          <FaTimes />
        </button>

        {/*
          زر الطي — ديسكتوب فقط.
          خارج حاوية التمرير، ومزاح للخارج بـ -end-4 فيظهر الدائرة كاملة.
          end = يمين بالإنجليزي / يسار بالعربي، فبيتموضع تلقائياً على الحافة
          المواجهة للمحتوى بالاتجاهين.
        */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          aria-label={t('nav.menu')}
          aria-expanded={!collapsed}
          className="
            hidden lg:flex items-center justify-center
            absolute -end-4 top-6 z-50
            w-8 h-8
            bg-primaryDark border border-secondaryLighter
            rounded-full shadow-md
            hover:scale-110 hover:bg-primaryHover
            transition-all duration-300 cursor-pointer
          "
        >
          <FaChevronRight
            className={`text-xs transition-transform duration-300 ${
              // السهم يشير دائماً لجهة الحركة القادمة:
              // مفرود  → يشير للخارج (جهة الطي)
              // مطوي   → يشير للداخل (جهة الفرد)
              (isArabic ? collapsed : !collapsed) ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* حاوية التمرير الداخلية */}
        <div className="h-full overflow-y-auto flex flex-col justify-between p-4">
          {/* TOP */}
          <div>
            {showLabels && (
              <button
                type="button"
                onClick={goHome}
                aria-label={t('nav.dashboard')}
                className="
                mb-4 flex w-full items-center justify-center px-4 py-5
                transition-transform cursor-pointer duration-200
                hover:scale-105
              "
              >
                <img
                  key={logoSrc}
                  src={processedLogoSrc}
                  onError={(event) => {
                    event.currentTarget.src = '/logo.png';
                  }}
                  alt={`${company?.name || 'AL AWS'} Logo`}
                  className="mx-auto h-9 w-auto max-w-42.5 object-contain"
                />
              </button>
            )}

            {/* MENU */}
            <div className="flex flex-col gap-2">
              {menu.map((item, i) => {
                const Icon = item.icon;
                const isActive = isActiveRoute(item.path);

                return (
                  <button
                    key={i}
                    onClick={() => go(item.path)}
                    title={showLabels ? '' : item.name}
                    className={`
                      group relative flex items-center
                      ${showLabels ? 'gap-3 px-4' : 'justify-center'}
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

                    {showLabels && (
                      <span className="font-medium text-sm relative">
                        {item.name}
                        {isActive && (
                          <div className="absolute inset-x-0 -bottom-1 h-[2px] bg-primaryLight rounded-full" />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* BOTTOM */}
          <div className="flex flex-col gap-3 border-t border-secondaryLighter pt-4">
            {/* Add invoice */}
            <button
              onClick={() =>
                isDemoGuest ? notifyDemoBlocked() : setIsAddModalOpen(true)
              }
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
              {showLabels && (
                <span className="ms-2">{t('nav.add_invoice')}</span>
              )}
            </button>

            {membership.role === 'SUPER_ADMIN' && (
              <button
                onClick={() => go('companies')}
                className="flex items-center gap-3 px-4 py-2 text-sm text-secondaryLight hover:text-white"
              >
                <FaUsers />
                {showLabels && <span>إدارة الشركات والمعامل</span>}
              </button>
            )}
            {/* Settings — صار صفحة مستقلة تحتوي الحساب والتفضيلات */}
            <button
              onClick={() => go('settings')}
              title={showLabels ? '' : t('nav.settings')}
              className={`
              flex items-center py-2 cursor-pointer
              transition-all duration-300
              ${showLabels ? 'gap-3 px-4' : 'justify-center'}
              ${
                isActiveRoute('settings')
                  ? 'text-primaryLight'
                  : 'text-secondaryLight hover:text-primaryLight'
              }
              hover:scale-[1.02]
            `}
            >
              <FaCog />
              {showLabels && (
                <span className="text-sm">{t('nav.settings')}</span>
              )}
            </button>

            {/* Logout — مختصر؛ تفاصيل الحساب صارت بصفحة الإعدادات */}
            {!isDemoGuest && (
              <button
                onClick={handleLogoutClick}
                title={showLabels ? '' : t('nav.logout')}
                className={`
              flex items-center text-error
              hover:text-error/70 transition-all duration-300
              py-2 cursor-pointer hover:scale-[1.02]
              ${showLabels ? 'gap-3 px-4' : 'justify-center'}
            `}
              >
                <FaSignOutAlt />
                {showLabels && (
                  <span className="text-sm">{t('nav.logout')}</span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <AddInvoiceModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={handleSaveNewInvoice}
      />

      <LogoutConfirmModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
      />
    </>
  );
}
