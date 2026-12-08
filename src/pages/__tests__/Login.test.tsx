import { useState } from 'react';
import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { AuthContext } from '../../contexts/useAuth';
import type { AuthContextType } from '../../contexts/useAuth';
import type { LoginCredentials, User } from '../../utils/auth';
import Login from '../Login';

const ADMIN: User = {
  id: '1',
  username: 'admin',
  email: 'admin@inventory.com',
  role: 'admin',
  createdAt: '2025-01-01',
};

/** Minimal auth state: login() accepts admin123 and rejects anything else. */
function TestAuth({
  children,
  onLogin,
  sessionError = null,
}: {
  children: ReactNode;
  onLogin: jest.Mock;
  sessionError?: string | null;
}) {
  const [user, setUser] = useState<User | null>(null);
  const value: AuthContextType = {
    user,
    loading: false,
    isAuthenticated: Boolean(user),
    sessionError,
    login: async (credentials: LoginCredentials) => {
      onLogin(credentials);
      if (credentials.password !== 'admin123') throw new Error('E-mail ou mot de passe incorrect.');
      setUser(ADMIN);
    },
    signup: async () => undefined,
    logout: async () => undefined,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function renderLogin(onLogin = jest.fn(), sessionError: string | null = null) {
  render(
    <ThemeProvider theme={theme}>
      <TestAuth onLogin={onLogin} sessionError={sessionError}>
        <MemoryRouter
          initialEntries={[{ pathname: '/login', state: { from: { pathname: '/app/orders', search: '', hash: '' } } }]}
        >
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/app/orders" element={<p>Page des commandes</p>} />
          </Routes>
        </MemoryRouter>
      </TestAuth>
    </ThemeProvider>,
  );
  return onLogin;
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Se connecter' }));

describe('Login', () => {
  it('shows errors next to the fields and focuses the first one', () => {
    const onLogin = renderLogin();
    submit();
    const email = screen.getByLabelText(/Adresse e-mail/);
    expect(screen.getByText('Saisissez votre adresse e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Saisissez votre mot de passe.')).toBeInTheDocument();
    expect(email).toHaveFocus();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(onLogin).not.toHaveBeenCalled();
  });

  it('shows the server error when the credentials are wrong', async () => {
    renderLogin();
    fireEvent.change(screen.getByLabelText(/Adresse e-mail/), { target: { value: 'admin@inventory.com' } });
    fireEvent.change(screen.getByLabelText(/^Mot de passe/), { target: { value: 'faux' } });
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect.');
  });

  it('explains why the previous session ended, until a sign-in error replaces it', async () => {
    renderLogin(jest.fn(), 'Votre session a expiré. Reconnectez-vous.');
    expect(screen.getByRole('alert')).toHaveTextContent('Votre session a expiré. Reconnectez-vous.');

    fireEvent.change(screen.getByLabelText(/Adresse e-mail/), { target: { value: 'admin@inventory.com' } });
    fireEvent.change(screen.getByLabelText(/^Mot de passe/), { target: { value: 'faux' } });
    submit();
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect.'));
  });

  it('returns to the page the user asked for after logging in', async () => {
    renderLogin();
    fireEvent.click(screen.getByRole('button', { name: 'Utiliser le compte administrateur' }));
    submit();
    await waitFor(() => expect(screen.getByText('Page des commandes')).toBeInTheDocument());
  });

  it('labels the show/hide password button', () => {
    renderLogin();
    fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
    expect(screen.getByLabelText(/^Mot de passe/)).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Masquer le mot de passe' })).toBeInTheDocument();
  });
});
