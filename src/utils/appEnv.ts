/** بيئة العمل: النسخة التجريبية أو النسخة الحقيقية */
export type AppEnv = 'demo' | 'real';

/** مفتاح التخزين المحلي لبيئة العمل المختارة */
export const APP_ENV_STORAGE_KEY = 'app_env';

/** البيئة الافتراضية عند عدم وجود اختيار محفوظ (الأأمن: التجريبية) */
export const DEFAULT_APP_ENV: AppEnv = 'demo';

export const isAppEnv = (value: unknown): value is AppEnv =>
  value === 'demo' || value === 'real';

/**
 * البيئة المختارة حالياً من localStorage.
 * أي قيمة غير صالحة أو غياب التخزين (SSR / وضع خاص بالمتصفح) يرجع للتجريبية.
 */
export const getAppEnv = (): AppEnv => {
  try {
    const stored = localStorage.getItem(APP_ENV_STORAGE_KEY);
    return isAppEnv(stored) ? stored : DEFAULT_APP_ENV;
  } catch {
    return DEFAULT_APP_ENV;
  }
};

/** حفظ البيئة المختارة (التطبيق يحتاج إعادة تحميل بعدها) */
export const setAppEnv = (env: AppEnv): void => {
  try {
    localStorage.setItem(APP_ENV_STORAGE_KEY, env);
  } catch (err) {
    console.error('Failed to persist app environment:', err);
  }
};

/**
 * مفاتيح البيئة لكل نسخة كما هي معرّفة بملف .env
 *
 * للبيئة التجريبية (وهي الافتراضية) نقبل أيضاً الأسماء القديمة
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY كخيار أخير، حتى يبقى
 * أي ملف .env قديم شغالاً بدون تعديل.
 */
export const getEnvCredentials = (env: AppEnv) =>
  env === 'real'
    ? {
        url: import.meta.env.VITE_REAL_SUPABASE_URL,
        anonKey: import.meta.env.VITE_REAL_SUPABASE_ANON_KEY,
      }
    : {
        url:
          import.meta.env.VITE_DEMO_SUPABASE_URL ||
          import.meta.env.VITE_SUPABASE_URL,
        anonKey:
          import.meta.env.VITE_DEMO_SUPABASE_ANON_KEY ||
          import.meta.env.VITE_SUPABASE_ANON_KEY,
      };
