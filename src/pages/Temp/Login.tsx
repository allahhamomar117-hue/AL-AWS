import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSupabaseClient, isEnvReady } from '../../utils/supabaseClient';
import { applyDirection, isLang, type Lang } from '../../i18n';
import { setAppEnv, type AppEnv } from '../../utils/appEnv';
import { useNavigate } from 'react-router-dom';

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
          window.location.reload();
          return;
        }

        // بيانات غير صحيحة على هذا المشروع → نجرّب التالي بصمت
        if (isInvalidCredentialsError(signInError)) continue;

        // خطأ آخر (بريد غير مؤكد، تجاوز حد المحاولات...) نعرضه كما هو
        console.error(`Sign-in error on "${env}":`, signInError.message);
      } catch (err) {
        // تعذّر الوصول للمشروع (شبكة / مشروع متوقف) → نجرّب التالي
        console.error(`Could not reach the "${env}" project:`, err);
      }
    }

    setError(t('auth.invalid_credentials'));
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background font-cairo px-4 py-8">
      <div className="w-full max-w-md bg-white p-6 sm:p-8 rounded-xl shadow-lg border border-gray-100">
        <img
          src="/logo.png"
          alt="AL AWS"
          onError={(event) => {
            event.currentTarget.src = '/logo.png';
          }}
          className="mx-auto mb-5 h-16 w-auto object-contain"
        />
        <div className="flex justify-end mb-2">
          <button
            type="button"
            onClick={toggleLang}
            className="
              text-xs font-bold px-3 py-1.5 rounded-lg
              text-gray-600 border border-gray-300
              hover:bg-gray-100 transition cursor-pointer
            "
          >
            {isArabic ? 'EN' : 'AR'}
          </button>
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-center text-gray-800 mb-6">
          {t('auth.login_title')}
        </h2>

        {error && (
          <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.email')}
            </label>
            <input
              type="email"
              required
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              placeholder="admin@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('auth.password')}
            </label>
            <input
              type="password"
              required
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-4 cursor-pointer"
          >
            {loading ? t('auth.logging_in') : t('auth.login')}
          </button>
        </form>
        <button
          type="button"
          onClick={() => navigate('/demo')}
          className="mt-3 w-full rounded-lg border border-primary-100 bg-primary-50 px-4 py-2.5 font-bold text-primary-700 transition hover:bg-primary-100"
        >
          دخول مباشر للتجربة (بدون كلمة سر)
        </button>
      </div>
    </div>
  );
};

export default Login;
