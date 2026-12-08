import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../theme';
import { AuthContext } from '../../contexts/useAuth';
import type { AuthContextType } from '../../contexts/useAuth';
import NotFound from '../NotFound';

function renderNotFound(path: string, isAuthenticated: boolean, inApp = false) {
  const auth: AuthContextType = {
    user: isAuthenticated
      ? { id: '1', username: 'admin', email: 'admin@inventory.com', role: 'admin', createdAt: '2025-01-01' }
      : null,
    loading: false,
    isAuthenticated,
    sessionError: null,
    login: async () => undefined,
    signup: async () => undefined,
    logout: async () => undefined,
  };
  render(
    <ThemeProvider theme={theme}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[path]}>
          <NotFound inApp={inApp} />
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  );
}

describe('NotFound', () => {
  it('names the page, shows the address and leads back home when signed out', () => {
    renderNotFound('/ancienne-page', false);
    expect(screen.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.getByText('/ancienne-page')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour à l’accueil' })).toHaveAttribute('href', '/');
  });

  it('leads to the dashboard when signed in', () => {
    renderNotFound('/app/produits', true, true);
    expect(screen.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aller au tableau de bord' })).toHaveAttribute('href', '/app');
  });
});
