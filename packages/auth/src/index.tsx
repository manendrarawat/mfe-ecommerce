// ─── @shop/auth ──────────────────────────────────────────────────────
// Shared authentication library consumed by all MFEs.
// Calls the Express API server for login / token refresh.
// MFEs NEVER manage tokens directly — they only consume this package.
// ────────────────────────────────────────────────────────────────────
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ComponentType,
} from 'react';
import { authApi } from '@shop/api';
import type { LoginResponse } from '@shop/api';

// ── Types ─────────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  roles: string[];
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  hasRole: (role: string) => boolean;
  hasPermission: (scope: string) => boolean;
  clearError: () => void;
}

// ── Constants ─────────────────────────────────────────────────────────
const TOKEN_KEY = '__shop_auth_token__';

// ── Context ───────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextValue | null>(null);

// ── Role → permission map ─────────────────────────────────────────────
const ROLE_PERMISSIONS: Record<string, string[]> = {
  customer: ['cart:read', 'cart:write', 'orders:read', 'products:read'],
  admin: ['*'],
};

// ── Helpers ───────────────────────────────────────────────────────────
function readSession(): { user: User; token: string } | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.user && parsed?.token) return parsed as { user: User; token: string };
    return null;
  } catch {
    return null;
  }
}

function writeSession(user: User, token: string) {
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ user, token }));
}

function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
}

// ── AuthProvider ──────────────────────────────────────────────────────
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: true,
    error: null,
  });

  // Restore session from sessionStorage on mount (survives page refresh)
  useEffect(() => {
    const session = readSession();
    if (session) {
      setState({
        user: session.user,
        token: session.token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } else {
      setState((s) => ({ ...s, isLoading: false }));
    }
  }, []);

  // ── signIn ─────────────────────────────────────────────────────────
  // Calls POST /auth/login on the Express server → receives JWT + user.
  // Persists to sessionStorage so all MFEs can read the token.
  const signIn = useCallback(async (email: string, password: string) => {
    setState((s) => ({ ...s, isLoading: true, error: null }));
    try {
      const { user, token }: LoginResponse = await authApi.login(email, password);

      writeSession(user as User, token);

      setState({
        user: user as User,
        token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (err: any) {
      const message =
        err?.message ?? 'Sign in failed. Please check your credentials.';
      clearSession();
      setState({
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: message,
      });
      throw err; // re-throw so callers can handle
    }
  }, []);

  // ── signOut ────────────────────────────────────────────────────────
  const signOut = useCallback(() => {
    clearSession();
    setState({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  }, []);

  // ── clearError ─────────────────────────────────────────────────────
  const clearError = useCallback(() => {
    setState((s) => ({ ...s, error: null }));
  }, []);

  // ── hasRole ────────────────────────────────────────────────────────
  const hasRole = useCallback(
    (role: string) => state.user?.roles.includes(role) ?? false,
    [state.user]
  );

  // ── hasPermission ──────────────────────────────────────────────────
  const hasPermission = useCallback(
    (scope: string) =>
      (state.user?.roles ?? []).some((r) => {
        const perms = ROLE_PERMISSIONS[r] ?? [];
        return perms.includes('*') || perms.includes(scope);
      }),
    [state.user]
  );

  return (
    <AuthContext.Provider
      value={{ ...state, signIn, signOut, hasRole, hasPermission, clearError }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// ── Hooks ─────────────────────────────────────────────────────────────
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error(
      'useAuth() must be used within <AuthProvider>. ' +
      'Make sure the Shell app wraps the app with <AuthProvider>.'
    );
  }
  return ctx;
}

export function useUser(): User | null {
  return useAuth().user;
}

export function usePermission(scope: string): boolean {
  return useAuth().hasPermission(scope);
}

// ── Higher-Order Component ─────────────────────────────────────────────
export function withAuthGuard<P extends object>(
  WrappedComponent: ComponentType<P>,
  FallbackComponent?: ComponentType
): ComponentType<P> {
  const GuardedComponent = (props: P) => {
    const { isAuthenticated, isLoading } = useAuth();

    if (isLoading) {
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px',
          }}
        >
          <div style={{ color: '#888', fontFamily: 'monospace', fontSize: '12px' }}>
            Checking auth…
          </div>
        </div>
      );
    }

    if (!isAuthenticated) {
      if (FallbackComponent) return <FallbackComponent />;
      return (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            color: '#888',
            fontFamily: 'monospace',
          }}
        >
          🔒 Please sign in to access this page.
        </div>
      );
    }

    return <WrappedComponent {...props} />;
  };

  GuardedComponent.displayName = `withAuthGuard(${
    WrappedComponent.displayName || WrappedComponent.name
  })`;
  return GuardedComponent;
}

export default AuthContext;
