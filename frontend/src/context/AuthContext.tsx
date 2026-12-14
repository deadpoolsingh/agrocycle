import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  loginWithCredentials: (email: string, password: string) => Promise<User>;
  loginAsDemoUser: (userId: number) => Promise<User>;
  registerUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'farmer' | 'buyer';
    state: 'Punjab' | 'Haryana' | 'Uttar Pradesh' | 'Karnataka';
    district: string;
    phone: string;
    organization?: string;
  }) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const loginWithCredentials = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const loginAsDemoUser = async (userId: number) => {
    const res = await api.login({ userId });
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const registerUser = async (payload: {
    name: string;
    email: string;
    password: string;
    role: 'farmer' | 'buyer';
    state: 'Punjab' | 'Haryana' | 'Uttar Pradesh' | 'Karnataka';
    district: string;
    phone: string;
    organization?: string;
  }) => {
    const res = await api.register(payload);
    setStoredToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithCredentials, loginAsDemoUser, registerUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
