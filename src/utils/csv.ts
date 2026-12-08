/**
 * CSV for spreadsheets set to French: ";" between fields (the "," is the
 * decimal mark), a BOM so Excel reads the file as UTF-8, and CRLF line ends.
 */
import type { OrderData } from './api';
import { toIsoDate } from './format';

export type CsvCell = string | number | null | undefined;

const SEPARATOR = ';';

/**
 * A spreadsheet runs a cell that starts with = + - @ (or a tab or carriage
 * return) as a formula. Order fields are typed by users, so such cells get a
 * leading apostrophe and are shown as plain text.
 */
function escapeCell(cell: CsvCell): string {
  if (cell === null || cell === undefined) return '';
  let text = typeof cell === 'number' ? String(cell).replace('.', ',') : cell;
  if (typeof cell === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: CsvCell[][]): string {
  return '\uFEFF' + rows.map((row) => row.map(escapeCell).join(SEPARATOR)).join('\r\n') + '\r\n';
}

const isoDay = (value: string | undefined) => {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : toIsoDate(date);
};

/** One row per order, in the order given. */
export function ordersToCsv(orders: OrderData[], supplierName: (order: OrderData) => string): string {
  const header = [
    'N° de commande',
    'Passée le',
    'Livraison prévue',
    'Fournisseur',
    'Client',
    'Téléphone',
    'Adresse',
    'Articles',
    'Montant (EUR)',
    'Statut',
  ];
  const rows = orders.map((order) => [
    order.orderNumber,
    isoDay(order.createdAt),
    // Already a calendar day; parsing it could shift it by the time zone.
    order.expectedDate,
    supplierName(order),
    order.customerName,
    order.customerPhone,
    order.customerAddress,
    order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    Math.round((Number(order.totalAmount) || 0) * 100) / 100,
    order.status,
  ]);
  return toCsv([header, ...rows]);
}

/** Starts a download of `content` in the browser. */
export function downloadCsv(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
