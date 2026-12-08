import { createContext, useContext } from 'react';
import type { User, LoginCredentials, SignupCredentials } from '../utils/auth';

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  signup: (credentials: SignupCredentials) => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
  /** Why the previous session could not be restored (server unreachable, session expired), for the login page. */
  sessionError: string | null;
}

// Kept separate from the AuthProvider component so React Fast Refresh works.
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
