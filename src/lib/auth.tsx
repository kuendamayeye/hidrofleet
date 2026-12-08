import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, getToken, setToken } from './api';
import type { AuthResponse, MeResponse, Organization, SafeUser } from './types';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  user: SafeUser | null;
  organization: Organization | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setOrganization(null);
    setStatus('anonymous');
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setStatus('anonymous');
      return;
    }
    try {
      const me = await api.get<MeResponse>('/auth/me');
      setUser(me.user);
      setOrganization(me.organization);
      setStatus('authenticated');
    } catch {
      logout();
    }
  }, [logout]);

  useEffect(() => {
    void refresh();
    const handleUnauthorized = () => {
      setUser(null);
      setOrganization(null);
      setStatus('anonymous');
    };
    window.addEventListener('hydrofleet:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('hydrofleet:unauthorized', handleUnauthorized);
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await api.post<AuthResponse>('/auth/login', { email, password });
    setToken(response.accessToken);
    setUser(response.user);
    setOrganization(response.organization);
    setStatus('authenticated');
  }, []);

  const value = useMemo(
    () => ({ user, organization, status, login, logout, refresh }),
    [user, organization, status, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
