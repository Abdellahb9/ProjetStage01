import type { ReactElement, ReactNode } from 'react';
import { fireEvent, render as rtlRender, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from '../../../theme';
import StockGauge from '../StockGauge';
import StatusChip from '../StatusChip';
import ConfirmDialog from '../ConfirmDialog';

// Render with the app theme, as in the real app (it also turns off the ripple).
const render = (ui: ReactElement) =>
  rtlRender(ui, {
    wrapper: ({ children }: { children: ReactNode }) => <ThemeProvider theme={theme}>{children}</ThemeProvider>,
  });

describe('StockGauge', () => {
  it('shows no warning above the reorder point', () => {
    render(<StockGauge quantity={50} reorderPoint={20} />);
    const meter = screen.getByRole('meter', { name: 'Niveau de stock' });
    expect(meter).toHaveAttribute('aria-valuenow', '50');
    expect(screen.queryByText('Stock bas')).not.toBeInTheDocument();
  });

  it('writes out low stock at or below the reorder point', () => {
    render(<StockGauge quantity={20} reorderPoint={20} />);
    expect(screen.getByText('Stock bas')).toBeInTheDocument();
    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toContain('stock bas');
  });

  it('writes out an empty stock', () => {
    render(<StockGauge quantity={0} />);
    expect(screen.getByText('Rupture')).toBeInTheDocument();
  });
});

describe('StatusChip', () => {
  it('uses the readable label for a status', () => {
    render(<StatusChip status="Surveillance" />);
    expect(screen.getByText('Sous surveillance')).toBeInTheDocument();
  });

  it('falls back to the raw value for an unknown status', () => {
    render(<StatusChip status="Inconnu" />);
    expect(screen.getByText('Inconnu')).toBeInTheDocument();
  });
});

describe('ConfirmDialog', () => {
  it('calls onConfirm and onClose from its buttons', () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    render(
      <ConfirmDialog
        open
        title="Supprimer ?"
        confirmLabel="Supprimer"
        destructive
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Supprimer ?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Annuler' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
