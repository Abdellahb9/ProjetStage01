import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useClearSearchParams, useSearchParam } from '../useSearchParam';

/** The hooks as a filter bar uses them, plus the URL query they produce. */
function useFilters() {
  const [status, setStatus] = useSearchParam('statut', 'tous');
  const clearFilters = useClearSearchParams(['q', 'statut']);
  return { status, setStatus, clearFilters, search: useLocation().search };
}

const renderAt = (url: string) =>
  renderHook(useFilters, {
    wrapper: ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>,
  });

describe('useSearchParam', () => {
  it('reads the fallback, and drops the parameter when set back to it', () => {
    const { result } = renderAt('/commandes');
    expect(result.current).toMatchObject({ status: 'tous', search: '' });

    act(() => result.current.setStatus('Livrée'));
    expect(result.current).toMatchObject({ status: 'Livrée', search: '?statut=Livr%C3%A9e' });

    act(() => result.current.setStatus('tous'));
    expect(result.current).toMatchObject({ status: 'tous', search: '' });
  });
});

describe('useClearSearchParams', () => {
  it('removes every listed parameter at once and keeps the others', () => {
    const { result } = renderAt('/commandes?q=sara&statut=Livr%C3%A9e&commande=c436');

    act(() => result.current.clearFilters());
    expect(result.current).toMatchObject({ status: 'tous', search: '?commande=c436' });
  });
});
