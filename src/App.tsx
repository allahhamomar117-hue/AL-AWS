import { useEffect, useState } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import MainRoutes from './MainRoutes.tsx';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ScrollToTop from './ScrollToTop.tsx';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './utils/supabaseClient';
import Login from './pages/Temp/Login.tsx';
import LoadingSpinner from './shared/components/LoadingSpinner';
import { TenantProvider } from './shared/contexts/TenantContext';
const queryClient = new QueryClient();

function AppContent() {
  const [session, setSession] = useState<Session | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const location = useLocation();
  const isDemoGuest =
    location.pathname === '/demo' || location.pathname.startsWith('/demo/');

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

  if (!session && !isDemoGuest) return <Login />;

  const app = (
    <>
      <ScrollToTop />
      <MainRoutes />
    </>
  );

  return isDemoGuest ? (
    <TenantProvider key="public-demo" userId="" isDemoGuest>
      {app}
    </TenantProvider>
  ) : (
    <TenantProvider key={session?.user.id} userId={session?.user.id ?? ''}>
      {app}
    </TenantProvider>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
