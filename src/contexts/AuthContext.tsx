import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { SESSION_EXPIRED_EVENT, TOKEN_KEY, authAPI } from '../utils/auth';
import type { User, LoginCredentials, SignupCredentials } from '../utils/auth';
import { AuthContext } from './useAuth';
import type { AuthContextType } from './useAuth';

interface AuthProviderProps {
  children: ReactNode;
}

const SESSION_EXPIRED = 'Votre session a expiré. Reconnectez-vous.';

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    // Restore the session from the stored token (page reload, new tab).
    const restore = async () => {
      if (!localStorage.getItem(TOKEN_KEY)) return;
      try {
        const current = await authAPI.getCurrentUser();
        if (!active) return;
        if (current) {
          setUser(current);
        } else {
          localStorage.removeItem(TOKEN_KEY);
          setSessionError(SESSION_EXPIRED);
        }
      } catch (error) {
        // Server unreachable: the login page says so, and the token stays for the next visit.
        if (active) setSessionError(error instanceof Error ? error.message : String(error));
      }
    };
    restore().finally(() => {
      if (active) setLoading(false);
    });

    // The API refused the token during the visit (it expired): back to the login page.
    const onExpired = () => {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
      setSessionError(SESSION_EXPIRED);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

    return () => {
      active = false;
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
    };
  }, []);

  // Errors propagate to the Login / Signup pages, which display them.
  const login = async (credentials: LoginCredentials) => {
    const response = await authAPI.login(credentials);
    localStorage.setItem(TOKEN_KEY, response.token);
    setSessionError(null);
    setUser(response.user);
  };

  const signup = async (credentials: SignupCredentials) => {
    const response = await authAPI.signup(credentials);
    localStorage.setItem(TOKEN_KEY, response.token);
    setSessionError(null);
    setUser(response.user);
  };

  // Tokens are not stored on the server: signing out forgets this browser's copy.
  const logout = async () => {
    localStorage.removeItem(TOKEN_KEY);
    setSessionError(null);
    setUser(null);
  };

  const value: AuthContextType = {
    user,
    loading,
    login,
    signup,
    logout,
    isAuthenticated: !!user,
    sessionError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
