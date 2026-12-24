import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../../utils/supabaseClient';

/**
 * المستخدم المسجّل حالياً من جلسة Supabase.
 *
 * لا يوجد Auth Context بالتطبيق (الجلسة محفوظة داخل App فقط)، فنقرأها هنا
 * مباشرة ونستمع لتغيّرها حتى تبقى الواجهة متزامنة عند الدخول أو الخروج.
 */
export const useAuthUser = () => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!isMounted) return;
        setUser(session?.user ?? null);
        setIsLoading(false);
      })
      .catch(() => {
        if (isMounted) setIsLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const email = user?.email ?? '';

  return {
    user,
    email,
    isLoading,
    /** أول حرف من الإيميل للأفاتار، أو '?' إن لم يتوفر */
    initial: email ? email.charAt(0).toUpperCase() : '?',
  };
};

export default useAuthUser;
