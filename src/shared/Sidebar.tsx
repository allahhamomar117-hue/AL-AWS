import {
  FaBox,
  FaMoneyBill,
  FaUsers,
  FaClipboardList,
  FaPlus,
  FaCog,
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
    {
      name: 'أمانات الزبائن والتشغيل',
      icon: FaCubes,
      path: 'customer-custody',
    },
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

  return (
    <>
      {/* طبقة تعتيم خلف الدرج على الجوال */}
      {mobileOpen && (
        <div
          onClick={onMobileClose}
          className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-[1px] lg:hidden"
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
          border-e border-slate-200 bg-white text-slate-800 shadow-sm
          transition-[width,transform] duration-300
          fixed inset-y-0 inset-s-0 z-50
          ${mobileOpen ? 'translate-x-0' : 'drawer-closed'}
          lg:translate-x-0 lg:h-screen lg:sticky lg:top-0
        `}
      >
        {/* زر إغلاق الدرج — جوال فقط */}
        <button
          onClick={onMobileClose}
          aria-label={t('common.close')}
          className="
            lg:hidden absolute top-4 inset-e-4 z-10 rounded-lg p-2
            text-slate-500 transition hover:bg-slate-100 hover:text-slate-900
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
            absolute -inset-e-4 top-6 z-50
            w-8 h-8
            rounded-full border border-slate-300 bg-white text-slate-700 shadow-sm
            hover:bg-slate-50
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
        <div className="flex h-full flex-col justify-between overflow-y-auto p-3">
          {/* TOP */}
          <div>
            {showLabels && (
              <button
                type="button"
                onClick={goHome}
                aria-label={t('nav.dashboard')}
                className="
                mb-5 flex min-h-14 w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-3
                transition-colors duration-150 hover:bg-slate-800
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
            <nav aria-label={t('nav.menu')} className="flex flex-col gap-1">
              {menu.map((item) => {
                const Icon = item.icon;
                const isActive = isActiveRoute(item.path);

                return (
                  <button
                    key={item.path}
                    onClick={() => go(item.path)}
                    aria-current={isActive ? 'page' : undefined}
                    title={showLabels ? '' : item.name}
                    className={`
                      group relative flex items-center
                      ${showLabels ? 'gap-3 px-3' : 'justify-center'}
                      min-h-11 border-s-2 py-2.5 rounded-lg cursor-pointer
                      transition-colors duration-150 ease-out
                      hover:bg-slate-50
                      ${
                        isActive
                          ? 'border-slate-900 bg-slate-100 font-bold text-slate-900'
                          : 'border-transparent text-slate-600 hover:text-slate-900'
                      }
                    `}
                  >
                    <Icon className="shrink-0 text-base" />

                    {showLabels && (
                      <span className="font-medium text-sm relative">
                        {item.name}
                        {isActive && (
                          <span className="sr-only">الصفحة الحالية</span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* BOTTOM */}
          <div className="flex flex-col gap-2 border-t border-slate-200 pt-3">
            {/* Add invoice */}
            <button
              onClick={() =>
                isDemoGuest ? notifyDemoBlocked() : setIsAddModalOpen(true)
              }
              className="
              flex min-h-11 items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2.5
              text-sm font-bold text-white transition-colors duration-150 hover:bg-slate-700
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
                className="flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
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
              flex min-h-10 items-center rounded-lg py-2 cursor-pointer
              transition-colors duration-150
              ${showLabels ? 'gap-3 px-3' : 'justify-center'}
              ${
                isActiveRoute('settings')
                  ? 'bg-slate-100 font-bold text-slate-900'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }
            `}
            >
              <FaCog />
              {showLabels && (
                <span className="text-sm">{t('nav.settings')}</span>
              )}
            </button>
          </div>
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
