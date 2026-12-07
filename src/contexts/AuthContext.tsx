import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { authAPI } from '../utils/auth';
import type { User, LoginCredentials, SignupCredentials } from '../utils/auth';
import { AuthContext } from './useAuth';
import type { AuthContextType } from './useAuth';

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const token = localStorage.getItem('authToken');
        if (token) {
          const currentUser = await authAPI.getCurrentUser();
          setUser(currentUser);
        }
      } catch (error) {
        console.error('Failed to initialize auth:', error);
        localStorage.removeItem('authToken');
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Errors propagate to the Login / Signup pages, which display them.
  const login = async (credentials: LoginCredentials) => {
    const response = await authAPI.login(credentials);
    localStorage.setItem('authToken', response.token);
    setUser(response.user);
  };

  const signup = async (credentials: SignupCredentials) => {
    const response = await authAPI.signup(credentials);
    localStorage.setItem('authToken', response.token);
    setUser(response.user);
  };

  const logout = async () => {
    try {
      await authAPI.logout();
      localStorage.removeItem('authToken');
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
      // Still clear local state even if server logout fails
      localStorage.removeItem('authToken');
      setUser(null);
    }
  };

  const value: AuthContextType = {
    user,
    loading,
    login,
    signup,
    logout,
    isAuthenticated: !!user,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
