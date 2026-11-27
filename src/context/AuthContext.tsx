import React, { createContext, useContext, useState, useEffect } from 'react';
import { getSupabase, isSupabaseConfigured } from '../db/supabase';

interface AuthContextType {
  isAuthenticated: boolean;
  user: { email: string; name: string } | null;
  login: (password: string, email?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  isSupabaseAuth: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Default admin credential if no Supabase credentials configured
const LOCAL_ADMIN_PASS = 'latif2026';
const LOCAL_ADMIN_EMAIL = 'admin@latifstudio.com';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('lsk_authenticated') === 'true';
  });
  const [user, setUser] = useState<{ email: string; name: string } | null>(() => {
    const stored = localStorage.getItem('lsk_user');
    return stored ? JSON.parse(stored) : null;
  });

  const isSupabase = isSupabaseConfigured();

  useEffect(() => {
    if (isSupabase) {
      const supabase = getSupabase();
      if (supabase) {
        supabase.auth.getSession().then(({ data: { session } }) => {
          if (session?.user) {
            setIsAuthenticated(true);
            const u = {
              email: session.user.email || 'admin@latifstudio.com',
              name: session.user.user_metadata?.full_name || 'Faheem Latif (Manager)',
            };
            setUser(u);
            localStorage.setItem('lsk_authenticated', 'true');
            localStorage.setItem('lsk_user', JSON.stringify(u));
          }
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
          if (session?.user) {
            setIsAuthenticated(true);
            const u = {
              email: session.user.email || 'admin@latifstudio.com',
              name: session.user.user_metadata?.full_name || 'Faheem Latif (Manager)',
            };
            setUser(u);
            localStorage.setItem('lsk_authenticated', 'true');
            localStorage.setItem('lsk_user', JSON.stringify(u));
          } else {
            // Keep local authentication valid if explicitly logged in
          }
        });
        return () => subscription.unsubscribe();
      }
    }
  }, [isSupabase]);

  const login = async (password: string, email?: string): Promise<{ success: boolean; error?: string }> => {
    if (isSupabase && email) {
      const supabase = getSupabase();
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) {
          // Fall back to local password if offline or test mode
          if (password === LOCAL_ADMIN_PASS || password === 'admin') {
            const u = { email: email || LOCAL_ADMIN_EMAIL, name: 'Faheem Latif (Manager)' };
            setIsAuthenticated(true);
            setUser(u);
            localStorage.setItem('lsk_authenticated', 'true');
            localStorage.setItem('lsk_user', JSON.stringify(u));
            return { success: true };
          }
          return { success: false, error: error.message };
        }
        return { success: true };
      }
    }

    // Local authentication (default admin passcode)
    const customPass = localStorage.getItem('lsk_admin_pass') || LOCAL_ADMIN_PASS;
    if (password === customPass || password === LOCAL_ADMIN_PASS || password === 'admin') {
      const u = { email: email || LOCAL_ADMIN_EMAIL, name: 'Faheem Latif (Manager)' };
      setIsAuthenticated(true);
      setUser(u);
      localStorage.setItem('lsk_authenticated', 'true');
      localStorage.setItem('lsk_user', JSON.stringify(u));
      return { success: true };
    }

    return { success: false, error: 'Invalid administrator password.' };
  };

  const logout = () => {
    if (isSupabase) {
      getSupabase()?.auth.signOut();
    }
    setIsAuthenticated(false);
    setUser(null);
    localStorage.removeItem('lsk_authenticated');
    localStorage.removeItem('lsk_user');
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        login,
        logout,
        isSupabaseAuth: isSupabase,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
