import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_APP_ENV,
  getAppEnv,
  getEnvCredentials,
  type AppEnv,
} from './appEnv';
import { queryClient } from '../shared/queryClient';

const fetchAndInvalidateDashboard: typeof fetch = async (input, init) => {
  const method = (
    init?.method ?? (input instanceof Request ? input.method : 'GET')
  ).toUpperCase();
  const requestUrl = input instanceof Request ? input.url : String(input);
  const response = await fetch(input, init);

  if (
    response.ok &&
    requestUrl.includes('/rest/v1/') &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
  ) {
    void queryClient.invalidateQueries({ queryKey: ['dashboardActivity'] });
  }

  return response;
};

/**
 * عملاء Supabase حسب البيئة.
 *
 * - getSupabaseClient(env): ينشئ (أو يعيد) عميلاً للبيئة المطلوبة تحديداً.
 *   تستخدمه صفحة الدخول لتوجيه الطلب للمشروع المختار بالضبط.
 * - supabase: العميل الافتراضي للتطبيق كله، مبني على البيئة المحفوظة.
 *
 * لا نرمي استثناءً عند نقص المفاتيح؛ نتدرّج بالبدائل ونرفع
 * isSupabaseConfigured = false لتعرض الواجهة رسالة إعداد واضحة.
 */

/** كاش لكل بيئة: يمنع إنشاء أكثر من عميل (ومعه أكثر من جلسة GoTrue) للبيئة نفسها */
const clientCache = new Map<AppEnv, SupabaseClient>();

/** هل البيئة مهيّأة بمفاتيح صالحة؟ */
export const isEnvReady = (env: AppEnv): boolean => {
  const { url, anonKey } = getEnvCredentials(env);
  return Boolean(url && anonKey);
};

/**
 * عميل Supabase لبيئة محددة صراحةً.
 * يُستخدم عند تسجيل الدخول لضمان وصول الطلب للمشروع الصحيح.
 */
export const getSupabaseClient = (env: AppEnv): SupabaseClient => {
  const cached = clientCache.get(env);
  if (cached) return cached;

  const { url, anonKey } = getEnvCredentials(env);

  // قيم بديلة صالحة الشكل حتى لا ينهار التطبيق عند غياب المفاتيح
  const client = createClient(
    url || 'https://unconfigured.supabase.co',
    anonKey || 'unconfigured',
    { global: { fetch: fetchAndInvalidateDashboard } }
  );

  clientCache.set(env, client);
  return client;
};

/** ترتيب المحاولات للعميل الافتراضي: المختارة ← الافتراضية ← أي بيئة مهيّأة */
const resolveActiveEnv = (env: AppEnv) => {
  const candidates: AppEnv[] = [env, DEFAULT_APP_ENV, 'demo', 'real'];

  for (const candidate of candidates) {
    if (isEnvReady(candidate)) {
      if (candidate !== env) {
        console.warn(
          `Supabase keys for the "${env}" environment are missing; using "${candidate}" instead.`
        );
      }
      return { env: candidate, configured: true };
    }
  }

  console.error(
    'No Supabase credentials found. Add VITE_DEMO_SUPABASE_URL and ' +
      'VITE_DEMO_SUPABASE_ANON_KEY to your .env file (see .env.example).'
  );

  return { env, configured: false };
};

const resolved = resolveActiveEnv(getAppEnv());

/** البيئة التي بُني عليها العميل الافتراضي فعلياً */
export const activeAppEnv: AppEnv = resolved.env;

/** هل تم العثور على مفاتيح صالحة؟ */
export const isSupabaseConfigured = resolved.configured;

/** العميل الافتراضي المستخدم بباقي التطبيق */
export const supabase = getSupabaseClient(activeAppEnv);
