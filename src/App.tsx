import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, useLocation } from 'react-router-dom';
import MainRoutes from './MainRoutes.tsx';
import { QueryClientProvider } from '@tanstack/react-query';
import ScrollToTop from './ScrollToTop.tsx';
import type { Session } from '@supabase/supabase-js';
import { setProductionAuthPaused, supabase } from './utils/supabaseClient';
const Login = lazy(() => import('./pages/Temp/Login.tsx'));
import FactoryBackground from './components/ui/FactoryBackground';
import PageLoader from './components/ui/PageLoader';
import { TenantProvider } from './shared/contexts/TenantContext';
import { initializeDarkMode } from './shared/hooks/useDarkMode';
import { demoQueryClient, queryClient } from './shared/queryClient';
import { isLang } from './i18n';
import { resetDemoDatabase } from './utils/demoDatabase';

initializeDarkMode();

function DemoAppContent() {
  useEffect(() => {
    resetDemoDatabase();
    setProductionAuthPaused(true);
    return () => setProductionAuthPaused(false);
  }, []);

  return (
    <QueryClientProvider client={demoQueryClient}>
      <TenantProvider userId="" isDemoGuest>
        <ScrollToTop />
        <MainRoutes />
      </TenantProvider>
    </QueryClientProvider>
  );
}

function AuthenticatedAppContent() {
  const [session, setSession] = useState<Session | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const location = useLocation();
  const isDemoQuery =
    new URLSearchParams(location.search).get('demo') === 'true';
  const requestedLanguage = location.pathname.split('/').filter(Boolean)[0];
  const demoLanguage = isLang(requestedLanguage) ? requestedLanguage : 'ar';

  useEffect(() => {
    let isMounted = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (isMounted) setSession(session);
      })
      .catch((error: unknown) => {
        console.error('Failed to restore authentication session:', error);
        if (isMounted) setSession(null);
      })
      .finally(() => {
        if (isMounted) setIsInitializing(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // 1. شاشة تحميل أثناء التأكد من هوية المستخدم
  if (isInitializing) {
    return <PageLoader />;
  }

  if (isDemoQuery) {
    return <Navigate to={`/demo/${demoLanguage}`} replace />;
  }

  if (!session) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Login />
      </Suspense>
    );
  }

  const app = (
    <>
      <ScrollToTop />
      <MainRoutes />
    </>
  );

  return (
    <TenantProvider key={session.user.id} userId={session.user.id}>
      {app}
    </TenantProvider>
  );
}

function AppContent() {
  const location = useLocation();
  if (/^\/demo(?:\/|$)/.test(location.pathname)) return <DemoAppContent />;
  return <AuthenticatedAppContent />;
}

function App() {
  return (
    <>
      <QueryClientProvider client={queryClient}>
        <FactoryBackground />
        <div className="relative z-10 min-h-screen">
          <BrowserRouter>
            <AppContent />
          </BrowserRouter>
        </div>
      </QueryClientProvider>
      <div
        id="print-root"
        className="hidden print:block w-full bg-white text-navy-900"
      />
    </>
  );
}

export default App;
