import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_APP_ENV,
  getAppEnv,
  getEnvCredentials,
  type AppEnv,
} from './appEnv';
import { getActiveQueryClient } from '../shared/queryClient';
import { handleDemoFetch } from './demoDatabase';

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
    void getActiveQueryClient().invalidateQueries({
      queryKey: ['dashboardActivity'],
    });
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

/** كاش لكل بيئة: يمنع إنشاء أكثر من عميل للبيئة نفسها. */
const clientCache = new Map<AppEnv, SupabaseClient>();
let demoClient: SupabaseClient | undefined;
let productionAuthPaused = false;

export function setProductionAuthPaused(paused: boolean): void {
  productionAuthPaused = paused;
  for (const client of clientCache.values()) {
    if (paused) void client.auth.stopAutoRefresh();
    else void client.auth.startAutoRefresh();
  }
}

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
    {
      auth: { autoRefreshToken: !productionAuthPaused },
      global: { fetch: fetchAndInvalidateDashboard },
    }
  );

  clientCache.set(env, client);
  return client;
};

const getDemoClient = (): SupabaseClient => {
  if (!demoClient) {
    demoClient = createClient(
      window.location.origin,
      'demo-only-anon-key',
      {
        auth: {
          autoRefreshToken: false,
          detectSessionInUrl: false,
          persistSession: false,
        },
        global: { fetch: handleDemoFetch },
      }
    );
  }
  return demoClient;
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

/** Resolve clients lazily so a direct demo visit never initializes production auth. */
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, property) {
    const isDemo =
      typeof window !== 'undefined' &&
      /^\/demo(?:\/|$)/.test(window.location.pathname);
    const client = isDemo ? getDemoClient() : getSupabaseClient(activeAppEnv);
    const value = Reflect.get(client, property, client) as unknown;
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
