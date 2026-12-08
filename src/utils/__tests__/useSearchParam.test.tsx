import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useClearSearchParams, useSearchParam } from '../useSearchParam';

let setStatus: (value: string) => void = () => {};
let clearFilters: () => void = () => {};

function Filters() {
  const [status, set] = useSearchParam('statut', 'tous');
  setStatus = set;
  clearFilters = useClearSearchParams(['q', 'statut']);
  return <p>{`${status} ${useLocation().search}`}</p>;
}

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Filters />
    </MemoryRouter>,
  );

describe('useSearchParam', () => {
  it('reads the fallback, and drops the parameter when set back to it', () => {
    renderAt('/commandes');
    expect(screen.getByText('tous')).toBeInTheDocument();

    act(() => setStatus('Livrée'));
    expect(screen.getByText('Livrée ?statut=Livr%C3%A9e')).toBeInTheDocument();

    act(() => setStatus('tous'));
    expect(screen.getByText('tous')).toBeInTheDocument();
  });
});

describe('useClearSearchParams', () => {
  it('removes every listed parameter at once and keeps the others', () => {
    renderAt('/commandes?q=sara&statut=Livr%C3%A9e&commande=c436');

    act(() => clearFilters());
    expect(screen.getByText('tous ?commande=c436')).toBeInTheDocument();
  });
});
