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
      <defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#fef3c7"/><stop offset="1" stop-color="#fde68a"/></linearGradient><linearGradient id="box" x2="1" y2="1"><stop stop-color="#34d399"/><stop offset="1" stop-color="#059669"/></linearGradient></defs>
      <rect width="240" height="160" rx="18" fill="url(#bg)"/>
      <ellipse cx="120" cy="130" rx="64" ry="11" fill="#d6a839" opacity=".35"/>
      <path d="M72 66h96l-8 54a10 10 0 0 1-10 9H90a10 10 0 0 1-10-9z" fill="url(#box)" stroke="#047857" stroke-width="4"/>
      <path d="M68 58q0-9 10-9h84q10 0 10 9v12H68z" fill="#6ee7b7" stroke="#047857" stroke-width="4"/>
      <path d="M94 83h52m-56 20h60" stroke="#a7f3d0" stroke-width="4" stroke-linecap="round"/>
      <circle cx="181" cy="37" r="10" fill="#fb7185"/>
    </svg>`
  );

const productImageByKeyword: Array<[string[], string]> = [
  [['أسافين', 'اسفين', 'إسفين'], '/product-images/wedge-boxes.svg'],
  [['منظم', 'أدوات مطبخ', 'ادوات مطبخ', 'مطبخ'], '/product-images/kitchen-organizer.svg'],
  [['طشت', 'حوض غسيل'], '/product-images/wash-basin.svg'],
  [['سلة', 'غسيل'], '/product-images/laundry-basket.svg'],
  [['كرسي'], '/product-images/plastic-chair.svg'],
  [['حافظة', 'علبة', 'علب', 'صندوق'], '/product-images/food-container.svg'],
];

export const getProductImageFallback = (name?: string | null): string => {
  const normalizedName = (name ?? '').trim().toLocaleLowerCase();
  const matchingImage = productImageByKeyword.find(([keywords]) =>
    keywords.some((keyword) => normalizedName.includes(keyword))
  );

  return matchingImage?.[1] ?? PRODUCT_IMAGE_FALLBACK;
};

/** هل الرابط صالح للاستخدام كـ src (يمنع القيم الفارغة أو المسارات المكسورة القديمة) */
export const resolveImageSrc = (
  image?: string | null,
  productName?: string | null
): string => {
  const src = (image ?? '').trim();
  if (!src) return getProductImageFallback(productName);

  // نقبل الروابط الكاملة، الـ data URIs، والمسارات المطلقة داخل الموقع فقط.
  // المنتجات القديمة أحياناً بتحمل مسارات نسبية (مثل "uploads/x.png") ما عادت موجودة.
  if (/^(https?:|data:|blob:|\/)/i.test(src)) return src;

  return getProductImageFallback(productName);
};
