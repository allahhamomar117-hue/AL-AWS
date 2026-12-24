import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSupabaseClient, isEnvReady } from '../../utils/supabaseClient';
import { applyDirection, isLang, type Lang } from '../../i18n';
import { setAppEnv, type AppEnv } from '../../utils/appEnv';
import { useNavigate } from 'react-router-dom';
import { FaIndustry } from 'react-icons/fa';

/**
 * ترتيب محاولات الدخول: الحقيقية أولاً ثم التجريبية.
 * المستخدم لا يختار البيئة؛ نستنتجها من المشروع الذي نجحت عليه بياناته.
 */
const LOGIN_ENV_ORDER: AppEnv[] = ['real', 'demo'];

/** هل الخطأ سببه بيانات دخول غير صحيحة (فنجرّب البيئة التالية بصمت)؟ */
const isInvalidCredentialsError = (error: {
  message?: string;
  status?: number;
}) => {
  const message = (error.message || '').toLowerCase();
  return (
    error.status === 400 ||
    message.includes('invalid login credentials') ||
    message.includes('invalid credentials')
  );
};

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lang: Lang = isLang(i18n.language) ? (i18n.language as Lang) : 'ar';
  const isArabic = lang === 'ar';

  // صفحة الدخول خارج الراوتر، فتبديل اللغة هنا يغيّر i18n والاتجاه مباشرة
  const toggleLang = () => {
    const next: Lang = isArabic ? 'en' : 'ar';
    i18n.changeLanguage(next);
    applyDirection(next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    // البيئات المهيّأة فقط (تجاهل أي بيئة بلا مفاتيح بملف .env)
    const availableEnvs = LOGIN_ENV_ORDER.filter(isEnvReady);

    if (availableEnvs.length === 0) {
      setError(t('auth.not_configured'));
      return;
    }

    setLoading(true);
    setError(null);

    let connectionFailed = false;
    // نجرّب الحقيقية أولاً ثم التجريبية، والمشروع الذي تنجح عليه البيانات
    // هو البيئة التي يُثبّت عليها التطبيق.
    for (const env of availableEnvs) {
      try {
        const client = getSupabaseClient(env);
        const { error: signInError } = await client.auth.signInWithPassword({
          email,
          password,
        });

        if (!signInError) {
          // الجلسة محفوظة تحت مفتاح هذا المشروع؛ نثبّت البيئة ثم نعيد التحميل
          // ليُبنى عميل التطبيق على نفس المشروع ويلتقط الجلسة.
          setAppEnv(env);
          window.location.assign(`/${lang}`);
          return;
        }

        // بيانات غير صحيحة على هذا المشروع → نجرّب التالي بصمت
        if (isInvalidCredentialsError(signInError)) continue;

        // خطأ آخر (بريد غير مؤكد، تجاوز حد المحاولات...) نعرضه كما هو
        connectionFailed = true;
        console.error(`Sign-in error on "${env}":`, signInError.message);
      } catch (err) {
        // تعذّر الوصول للمشروع (شبكة / مشروع متوقف) → نجرّب التالي
        connectionFailed = true;
        console.error(`Could not reach the "${env}" project:`, err);
      }
    }

    setError(
      connectionFailed
        ? isArabic
          ? 'تعذر إكمال تسجيل الدخول. تحقق من الاتصال وأعد المحاولة.'
          : 'Unable to sign in. Check your connection and try again.'
        : t('auth.invalid_credentials')
    );
    setLoading(false);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-transparent px-4 py-8 font-cairo sm:px-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative hidden min-h-140 flex-col justify-between overflow-hidden bg-brand p-10 text-white lg:flex">
          <div className="absolute inset-x-0 top-0 h-1 bg-slate-500" />
          <div>
            <div className="inline-flex rounded-xl bg-slate-800/80 border border-slate-700/60 p-3 text-slate-300">
              <FaIndustry className="h-8 w-8" />
            </div>
            <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
              AL-AWS Enterprise
            </p>
            <h1 className="mt-3 max-w-xs text-3xl font-bold leading-tight">
              {t('auth.login_title')}
            </h1>
          </div>
          <p className="border-t border-white/15 pt-4 text-xs text-slate-300">
            {isArabic
              ? 'إدارة المعمل والمستودع المركزية'
              : 'Central factory and warehouse management'}
          </p>
        </aside>

        <section className="p-5 sm:p-8 lg:p-12">
          <div className="mb-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-slate-800 lg:hidden">
              <FaIndustry className="h-6 w-6 text-slate-700" />
              <span className="text-sm font-bold">AL-AWS</span>
            </div>
            <span className="hidden text-sm font-bold text-slate-700 lg:inline">
              AL-AWS System
            </span>
            <button
              type="button"
              onClick={toggleLang}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              {isArabic ? 'EN' : 'AR'}
            </button>
          </div>

          <h2 className="mb-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            {t('auth.login_title')}
          </h2>
          <p className="mb-7 text-sm text-slate-500">
            {isArabic
              ? 'سجّل الدخول للمتابعة إلى مساحة العمل.'
              : 'Sign in to continue to your workspace.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-bold text-slate-700"
              >
                {t('auth.email')}
              </label>
              <input
                id="login-email"
                autoComplete="username"
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="admin@example.com"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-bold text-slate-700"
              >
                {t('auth.password')}
              </label>
              <input
                id="login-password"
                autoComplete="current-password"
                type="password"
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 h-11 w-full rounded-lg bg-brand px-4 text-sm font-bold text-white shadow-sm shadow-brand/20 transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? t('auth.logging_in') : t('auth.login')}
            </button>
          </form>
          <button
            type="button"
            onClick={() => navigate('/demo')}
            className="mt-3 h-12 w-full rounded-lg border border-emerald-300 bg-emerald-50 px-4 text-sm font-bold text-emerald-900 transition hover:border-emerald-400 hover:bg-emerald-100"
          >
            {isArabic
              ? 'تصفح النسخة التجريبية الحية (Live Demo)'
              : 'Browse the Live Demo'}
          </button>
        </section>
      </div>
    </main>
  );
};

export default Login;
