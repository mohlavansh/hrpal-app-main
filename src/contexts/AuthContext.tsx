import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { User, UserRole } from '@/types';
import { toast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

const DEMO_USERS: Record<string, { password: string; user: User }> = {
  'hr@hotel.com': { password: 'hr123', user: { email: 'hr@hotel.com', name: 'HR Manager', role: 'hr' } },
  'ufc@hotel.com': { password: 'ufc123', user: { email: 'ufc@hotel.com', name: 'Finance Controller', role: 'ufc' } },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('hr_user');
    if (saved) {
      const parsed = JSON.parse(saved);
      // Migrate old roles to new ones
      if (parsed.role === 'admin' || parsed.role === 'manager') {
        localStorage.removeItem('hr_user');
        return null;
      }
      return parsed;
    }
    return null;
  });

  const login = useCallback((email: string, password: string) => {
    const entry = DEMO_USERS[email];
    if (entry && entry.password === password) {
      setUser(entry.user);
      localStorage.setItem('hr_user', JSON.stringify(entry.user));
      toast({ title: 'Welcome back!', description: `Logged in as ${entry.user.name}` });
      return true;
    }
    toast({ title: 'Login failed', description: 'Invalid email or password', variant: 'destructive' });
    return false;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('hr_user');
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
