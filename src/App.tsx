import { useEffect, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import MainRoutes from './MainRoutes.tsx';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ScrollToTop from './ScrollToTop.tsx';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './utils/supabaseClient';
import Login from './pages/Temp/Login.tsx';
import LoadingSpinner from './shared/components/LoadingSpinner';
const queryClient = new QueryClient();

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // تطبيق الوضع الليلي المحفوظ عند الإقلاع.
  // (كان يتم داخل Sidebar، وانتقل هنا بعد نقل التفضيلات لصفحة الإعدادات
  //  حتى يعمل حتى قبل ظهور القائمة الجانبية مثل شاشة تسجيل الدخول)
  useEffect(() => {
    const savedDarkMode = localStorage.getItem('darkMode') === 'true';
    document.documentElement.classList.toggle('dark', savedDarkMode);
  }, []);

  useEffect(() => {
    // جلب حالة تسجيل الدخول عند أول تحميل للتطبيق
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setIsInitializing(false);
    });

    // الاستماع لأي تغيير (تسجيل دخول أو خروج)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 1. شاشة تحميل أثناء التأكد من هوية المستخدم
  if (isInitializing) {
    // قبل معرفة الجلسة ما في layout بعد، فمنستخدم دوّارة تملأ الشاشة
    return <LoadingSpinner fullScreen />;
  }

  // 2. إذا لم يكن هناك مستخدم مسجل الدخول، اعرض شاشة تسجيل الدخول فقط
  if (!session) {
    return <Login />;
  }

  // 3. إذا كان المستخدم مسجلاً، اعرض تطبيقك بالكامل مع المحافظة على بنيتك
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <MainRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
