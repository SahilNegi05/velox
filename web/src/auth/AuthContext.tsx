// auth/AuthContext.tsx — ByteJar authentication context
//
// Provides:
//   - `useAuth()` hook to access { user, isAuthenticated, login, signup, logout }
//   - Hydrates from localStorage on mount so page refreshes don't log users out.
//   - Persists tokens via the API client's TokenStore.

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { authApi, TokenStore, type LoginPayload, type SignupPayload } from '../api/client';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AuthUser {
  email: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login:  (payload: LoginPayload)  => Promise<void>;
  signup: (payload: SignupPayload) => Promise<void>;
  logout: () => Promise<void>;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const AuthContext = createContext<AuthContextValue | null>(null);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On mount: if tokens exist, consider the user authenticated.
  // A real implementation would validate the token or hit /me.
  useEffect(() => {
    const access = TokenStore.getAccess();
    if (access) {
      try {
        // Decode the JWT payload to get the email (no signature verification needed client-side).
        const [, payloadB64] = access.split('.');
        const payload = JSON.parse(atob(payloadB64));
        if (payload?.email) {
          setUser({ email: payload.email });
        }
      } catch {
        // Malformed token — clear it.
        TokenStore.clearTokens();
      }
    }
    setIsLoading(false);
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await authApi.login(payload);
    TokenStore.setTokens(res.access_token, res.refresh_token);
    // Decode email from access token.
    try {
      const [, payloadB64] = res.access_token.split('.');
      const tokenPayload = JSON.parse(atob(payloadB64));
      setUser({ email: tokenPayload.email ?? payload.email });
    } catch {
      setUser({ email: payload.email });
    }
  }, []);

  const signup = useCallback(async (payload: SignupPayload) => {
    const res = await authApi.signup(payload);
    TokenStore.setTokens(res.access_token, res.refresh_token);
    setUser({ email: payload.email });
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
