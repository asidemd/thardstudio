import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, logOutFirebase, signInWithGoogle } from './firebase.ts';
import type { AuthUser } from '../types/cms.ts';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authMode: 'memory' | 'firebase' | null;
  loginWithPassword: (email: string, password: string) => Promise<void>;
  setupFirstAdmin: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogleAccount: () => Promise<void>;
  logout: () => Promise<void>;
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [memoryToken, setMemoryToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'memory' | 'firebase' | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          const res = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok && active) {
            const data = (await res.json()) as { user: AuthUser };
            setUser(data.user);
            setAuthMode('firebase');
          }
        } catch {
          // Ignore silent check failure
        }
      }
      if (active) setLoading(false);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const loginWithPassword = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Sign in failed');
    }
    setMemoryToken(data.token);
    setUser(data.user);
    setAuthMode('memory');
  }, []);

  const setupFirstAdmin = useCallback(async (name: string, email: string, password: string) => {
    const res = await fetch('/api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Setup failed');
    }
    setMemoryToken(data.token);
    setUser(data.user);
    setAuthMode('memory');
  }, []);

  const loginWithGoogleAccount = useCallback(async () => {
    const cred = await signInWithGoogle();
    const token = await cred.user.getIdToken();
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      await logOutFirebase();
      throw new Error(data.error || 'Your Google account does not have studio access.');
    }
    setMemoryToken(null);
    setUser(data.user);
    setAuthMode('firebase');
  }, []);

  const logout = useCallback(async () => {
    setMemoryToken(null);
    setUser(null);
    setAuthMode(null);
    if (auth.currentUser) {
      await logOutFirebase();
    }
  }, []);

  const authFetch = useCallback(
    async (input: string, init: RequestInit = {}) => {
      let token = memoryToken;
      if (!token && auth.currentUser) {
        token = await auth.currentUser.getIdToken();
      }
      if (!token) {
        throw new Error('Authentication required');
      }
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (typeof init.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(input, { ...init, headers });
    },
    [memoryToken],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authMode,
        loginWithPassword,
        setupFirstAdmin,
        loginWithGoogleAccount,
        logout,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
