import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

type AuthState = { user: User | null; session: Session | null; loading: boolean; sessionUnlocked: boolean; lockSession: () => void };
const AuthContext = createContext<AuthState>({ user: null, session: null, loading: true, sessionUnlocked: false, lockSession: () => {} });

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionUnlocked, setSessionUnlocked] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) console.warn('Session restore failed:', error.message);
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (mounted) {
        setSession(nextSession);
        if (event === 'SIGNED_IN') setSessionUnlocked(true);
        if (event === 'SIGNED_OUT') setSessionUnlocked(false);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={{ user: session?.user ?? null, session, loading, sessionUnlocked, lockSession: () => setSessionUnlocked(false) }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
