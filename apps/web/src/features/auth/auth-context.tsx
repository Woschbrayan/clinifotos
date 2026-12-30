import type { AuthClinicDto, AuthResponse, AuthUserDto, LoginInput, RegisterInput } from '@clinifotos/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, refreshSession, tokenStore } from '@/lib/api';
import { queryClient } from '@/lib/query-client';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUserDto | null;
  clinic: AuthClinicDto | null;
  login(input: LoginInput): Promise<void>;
  register(input: RegisterInput): Promise<void>;
  logout(): Promise<void>;
  setUser(user: AuthUserDto): void;
  /** Re-reads user and clinic (e.g. after a plan change). */
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [clinic, setClinic] = useState<AuthClinicDto | null>(null);

  const applySession = useCallback((session: AuthResponse | null) => {
    tokenStore.set(session?.accessToken ?? null);
    setUser(session?.user ?? null);
    setClinic(session?.clinic ?? null);
    setStatus(session ? 'authenticated' : 'anonymous');
  }, []);

  // Fade out the HTML boot splash once we know whether there is a session.
  useEffect(() => {
    if (status === 'loading') return;
    const boot = document.getElementById('boot');
    if (!boot) return;
    boot.classList.add('hide');
    const timer = window.setTimeout(() => boot.remove(), 400);
    return () => window.clearTimeout(timer);
  }, [status]);

  // Restore the session from the refresh cookie on first load.
  useEffect(() => {
    refreshSession().then(applySession);
    tokenStore.onExpired(() => {
      applySession(null);
      queryClient.clear();
    });
  }, [applySession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      clinic,
      async login(input) {
        applySession(await api.post<AuthResponse>('/auth/login', input));
      },
      async register(input) {
        applySession(await api.post<AuthResponse>('/auth/register', input));
      },
      async logout() {
        await api.post('/auth/logout').catch(() => undefined);
        applySession(null);
        queryClient.clear();
      },
      setUser,
      async refresh() {
        const session = await refreshSession();
        if (session) applySession(session);
      },
    }),
    [status, user, clinic, applySession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
