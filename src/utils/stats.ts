/**
 * Figures shared by the dashboard and the statistics page, kept pure so they
 * can be tested and so both pages always agree.
 */
import type { OrderData, ProductData } from './api';
import type { User } from './auth';
import { DEFAULT_REORDER_POINT, getStockLevel } from './stock';
import { formatMonth } from './format';

export interface Datum {
  key: string;
  label: string;
  value: number;
}

const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const reorderPointOf = (product: ProductData) =>
  Number.isFinite(Number(product.reorderPoint)) ? Number(product.reorderPoint) : DEFAULT_REORDER_POINT;

export interface StockSummary {
  total: number;
  /** Products strictly above their reorder point. */
  healthy: number;
  low: number;
  out: number;
  /** Sum of price × quantity. */
  value: number;
}

export function stockSummary(products: ProductData[]): StockSummary {
  const summary: StockSummary = { total: products.length, healthy: 0, low: 0, out: 0, value: 0 };
  for (const product of products) {
    const level = getStockLevel(product.quantity, reorderPointOf(product));
    if (level === 'ok') summary.healthy += 1;
    else if (level === 'low') summary.low += 1;
    else summary.out += 1;
    summary.value += num(product.price) * Math.max(0, num(product.quantity));
  }
  return summary;
}

/** Products at or below their reorder point, the most urgent (lowest quantity / threshold) first. */
export function productsToReorder(products: ProductData[]): ProductData[] {
  const ratio = (p: ProductData) => num(p.quantity) / Math.max(1, reorderPointOf(p));
  return products
    .filter((p) => getStockLevel(p.quantity, reorderPointOf(p)) !== 'ok')
    .sort((a, b) => ratio(a) - ratio(b));
}

/** Count per category, merging spellings that differ only by case or spaces ("Informatique" / "informatique "). */
export function countByCategory(products: ProductData[]): Datum[] {
  const groups = new Map<string, Datum>();
  for (const product of products) {
    const label = String(product.category ?? '').trim() || 'Sans catégorie';
    const key = label.toLocaleLowerCase('fr-FR');
    const group = groups.get(key);
    if (group) group.value += 1;
    else groups.set(key, { key, label, value: 1 });
  }
  return [...groups.values()].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, 'fr'));
}

/** Same grouping key as countByCategory, for filtering by category. */
export const categoryKey = (category: unknown) =>
  String(category ?? '')
    .trim()
    .toLocaleLowerCase('fr-FR') || 'sans catégorie';

export const PRICE_RANGES = [
  { key: '0-50', label: 'Moins de 50 €', min: 0, max: 50 },
  { key: '50-100', label: '50 à 100 €', min: 50, max: 100 },
  { key: '100-200', label: '100 à 200 €', min: 100, max: 200 },
  { key: '200-500', label: '200 à 500 €', min: 200, max: 500 },
  { key: '500+', label: '500 € et plus', min: 500, max: Infinity },
];

/** Number of products per price range, in price order (not ranked: the ranges have a natural order). */
export function countByPriceRange(products: ProductData[]): Datum[] {
  return PRICE_RANGES.map(({ key, label, min, max }) => ({
    key,
    label,
    value: products.filter((p) => num(p.price) >= min && num(p.price) < max).length,
  }));
}

/** The n products with the highest stock value (price × quantity). */
export function topProductsByValue(products: ProductData[], n = 5): Datum[] {
  return products
    .map((p) => ({ key: String(p.id), label: p.name, value: num(p.price) * Math.max(0, num(p.quantity)) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, n);
}

/** Admins see every order; other users only the orders they placed. */
export function visibleOrders(orders: OrderData[], user: User | null): OrderData[] {
  if (user?.role === 'admin') return orders;
  return orders.filter((order) => user !== null && String(order.createdBy) === String(user.id));
}

/** An order that is neither delivered nor cancelled. */
export const isOpenOrder = (order: OrderData) => order.status !== 'Livré' && order.status !== 'Annulé';

/** Units on open orders. */
export function unitsOnOpenOrders(orders: OrderData[]): number {
  return orders
    .filter(isOpenOrder)
    .reduce((sum, order) => sum + (order.items ?? []).reduce((s, item) => s + Math.max(0, num(item.quantity)), 0), 0);
}

const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

/**
 * Order amounts per calendar month of creation, for the `months` months up to
 * and including the month of `now`. Cancelled orders are left out.
 */
export function monthlyOrderTotals(orders: OrderData[], months: number, now = new Date()): Datum[] {
  const buckets: Datum[] = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: monthKey(date), label: formatMonth(date), value: 0 });
  }
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (const order of orders) {
    if (order.status === 'Annulé') continue;
    const created = new Date(order.createdAt);
    if (Number.isNaN(created.getTime())) continue;
    const bucket = byKey.get(monthKey(created));
    if (bucket) bucket.value += num(order.totalAmount);
  }
  return buckets;
}

/** Relative change from `previous` to `current`; null when there is no base to compare with. */
export function relativeChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return (current - previous) / previous;
}

/** Clean axis ticks from 0 to at least `max`: steps of 1, 2, 2.5 or 5 × 10^n. */
export function niceTicks(max: number, count = 4): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 1];
  const rough = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? 10 * magnitude;
  const top = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let value = 0; value <= top + step / 2; value += step) ticks.push(Math.round(value * 1e6) / 1e6);
  return ticks;
}
