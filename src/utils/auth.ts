import { API_BASE_URL } from '../config';

export interface User {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'user';
  createdAt: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface SignupCredentials {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

/** localStorage key of the signed token the API gives at sign-in. */
export const TOKEN_KEY = 'authToken';

/** Sent on window when the API refuses the stored token (expired): AuthProvider then signs out. */
export const SESSION_EXPIRED_EVENT = 'auth:expired';

const NETWORK_ERROR = 'Le serveur ne répond pas. Vérifiez votre connexion et réessayez.';
const UNKNOWN_ERROR = 'Une erreur est survenue. Réessayez dans un instant.';

/** Calls /api/auth/<path>. Errors carry the server's message, written for the person signing in. */
async function callAuth<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/${path}`, init);
  } catch {
    throw new Error(NETWORK_ERROR);
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = (body as { error?: unknown } | null)?.error;
    // The sign-in routes answer in French; other failures (500, proxy errors) get a generic message.
    const shown = response.status < 500 || response.status === 503 ? message : undefined;
    throw new Error(typeof shown === 'string' ? shown : UNKNOWN_ERROR);
  }
  return body as T;
}

const postJson = <T>(path: string, data: unknown) =>
  callAuth<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

export const authAPI = {
  login: (credentials: LoginCredentials): Promise<AuthResponse> =>
    postJson<AuthResponse>('login', { email: credentials.email, password: credentials.password }),

  signup: async (credentials: SignupCredentials): Promise<AuthResponse> => {
    if (credentials.password !== credentials.confirmPassword) {
      throw new Error('Les mots de passe ne correspondent pas.');
    }
    const { username, email, password } = credentials;
    return postJson<AuthResponse>('signup', { username, email, password });
  },

  /** The signed-in user, or null when there is no token or the server refuses it. */
  getCurrentUser: async (): Promise<User | null> => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    } catch {
      throw new Error(NETWORK_ERROR);
    }
    if (response.status === 401) return null;
    if (!response.ok) throw new Error(UNKNOWN_ERROR);
    return (await response.json()) as User;
  },
};
