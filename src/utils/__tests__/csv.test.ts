import { ordersToCsv, toCsv } from '../csv';
import type { OrderData } from '../api';

const lines = (csv: string) =>
  csv
    .replace(/^\uFEFF/, '')
    .split('\r\n')
    .filter(Boolean);

describe('toCsv', () => {
  it('starts with a BOM, separates with ";" and ends lines with CRLF', () => {
    const csv = toCsv([
      ['a', 'b'],
      [1, 2],
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFFa;b\r\n1;2\r\n');
  });

  it('quotes cells that hold a separator, a quote or a line break', () => {
    expect(lines(toCsv([['Rue 1; bloc A', 'Écran 27" 4K', 'ligne 1\nligne 2']]))).toEqual([
      '"Rue 1; bloc A";"Écran 27"" 4K";"ligne 1\nligne 2"',
    ]);
  });

  it('writes decimals with a comma and leaves empty cells blank', () => {
    expect(lines(toCsv([[1216.5, null, undefined, '']]))).toEqual(['1216,5;;;']);
  });

  it('turns cells that a spreadsheet would run as formulas into text', () => {
    expect(lines(toCsv([['=HYPERLINK("x")', '+212 600', '-2+3', '@SUM(A1)', 'Normal']]))).toEqual([
      `"'=HYPERLINK(""x"")";'+212 600;'-2+3;'@SUM(A1);Normal`,
    ]);
  });
});

describe('ordersToCsv', () => {
  const order: OrderData = {
    id: '1',
    orderNumber: 'ORD-1001',
    supplierId: '1',
    status: 'Livré',
    totalAmount: 1335.5,
    expectedDate: '2025-09-30',
    createdBy: 2,
    createdAt: '2025-09-20T12:00:00.000Z',
    items: [
      { productId: '1', name: 'Ordinateur Portable', quantity: 1, unitPrice: 1216 },
      { productId: '2', name: 'Souris sans fil', quantity: 4, unitPrice: 29.875 },
    ],
    customerName: 'Sara Alaoui',
    customerPhone: '0612345678',
    customerAddress: 'Laâyoune',
  };

  it('has a header and one row per order', () => {
    const [header, row] = lines(ordersToCsv([order], () => 'Atlas Informatique'));
    expect(header).toBe(
      'N° de commande;Passée le;Livraison prévue;Fournisseur;Client;Téléphone;Adresse;Articles;Montant (EUR);Statut',
    );
    expect(row).toBe(
      'ORD-1001;2025-09-20;2025-09-30;Atlas Informatique;Sara Alaoui;0612345678;Laâyoune;5;1335,5;Livré',
    );
  });

  it('leaves the customer fields blank on older orders', () => {
    const older = { ...order, customerName: undefined, customerPhone: undefined, customerAddress: undefined };
    const [, row] = lines(ordersToCsv([older], () => '—'));
    expect(row).toContain(';—;;;;5;');
  });
});
