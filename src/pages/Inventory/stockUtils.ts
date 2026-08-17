// حدود التخزين الافتراضية عندما لا يكون max_stock محدداً في قاعدة البيانات
export const DEFAULT_MAX_MATERIAL = 2000; // كغ
export const DEFAULT_MAX_DYE = 100; // كغ
export const DEFAULT_MAX_PRODUCT = 100; // قطعة

/**
 * نسبة امتلاء المخزون (0-100) بشكل آمن.
 * يتعامل مع القيم المفقودة أو الصفرية أو غير الرقمية بدل ما ينتج NaN/Infinity
 * فيصير شريط التقدم فارغ أو مكسور.
 */
export const getStockPercentage = (
  current: number | string | null | undefined,
  max: number | string | null | undefined,
  fallbackMax: number
): number => {
  const amount = Number(current);
  const parsedMax = Number(max);

  // نستخدم الحد الافتراضي إذا كان max غير صالح أو صفر (لتفادي القسمة على صفر)
  const limit =
    Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : fallbackMax;

  if (!Number.isFinite(amount) || amount <= 0 || limit <= 0) return 0;

  const percentage = (amount / limit) * 100;

  // نحصر النتيجة بين 0 و 100، مع حد أدنى مرئي حتى تظهر الكميات الصغيرة جداً
  return Math.min(100, Math.max(2, percentage));
};

/** المخزون منخفض (أقل من ربع الحد) فنعرض الشريط بالأحمر */
export const isLowStock = (percentage: number) => percentage < 25;

/** صورة بديلة (SVG مضمّنة) تظهر عند فشل تحميل صورة المنتج */
export const PRODUCT_IMAGE_FALLBACK =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">
      <rect width="240" height="160" fill="#e9edf2"/>
      <g fill="none" stroke="#9aa7b6" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
        <path d="M120 52 L152 70 L152 106 L120 124 L88 106 L88 70 Z"/>
        <path d="M88 70 L120 88 L152 70"/>
        <path d="M120 88 L120 124"/>
      </g>
    </svg>`
  );

/** هل الرابط صالح للاستخدام كـ src (يمنع القيم الفارغة أو المسارات المكسورة القديمة) */
export const resolveImageSrc = (image?: string | null): string => {
  const src = (image ?? '').trim();
  if (!src) return PRODUCT_IMAGE_FALLBACK;

  // نقبل الروابط الكاملة، الـ data URIs، والمسارات المطلقة داخل الموقع فقط.
  // المنتجات القديمة أحياناً بتحمل مسارات نسبية (مثل "uploads/x.png") ما عادت موجودة.
  if (/^(https?:|data:|blob:|\/)/i.test(src)) return src;

  return PRODUCT_IMAGE_FALLBACK;
};
