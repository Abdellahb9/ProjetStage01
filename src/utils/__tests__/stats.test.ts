import type { OrderData, ProductData } from '../api';
import type { User } from '../auth';
import {
  countByCategory,
  countByPriceRange,
  monthlyOrderTotals,
  niceTicks,
  productsToReorder,
  relativeChange,
  stockSummary,
  topProductsByValue,
  unitsOnOpenOrders,
  visibleOrders,
} from '../stats';

const product = (
  id: string,
  quantity: number,
  reorderPoint: number,
  price = 10,
  category = 'Accessoires',
): ProductData => ({
  id,
  name: `Produit ${id}`,
  quantity,
  reorderPoint,
  price,
  category,
  supplierId: '1',
  description: '',
});

const order = (
  id: string,
  status: OrderData['status'],
  createdAt: string,
  totalAmount: number,
  createdBy = 2,
  units = 1,
): OrderData => ({
  id,
  orderNumber: `ORD-${id}`,
  supplierId: '1',
  status,
  totalAmount,
  expectedDate: createdAt,
  createdBy,
  createdAt,
  items: [{ productId: '1', name: 'Produit 1', quantity: units, unitPrice: totalAmount / units }],
});

describe('stockSummary', () => {
  it('splits products by stock level against their own reorder point', () => {
    const summary = stockSummary([
      product('a', 50, 20),
      product('b', 20, 20),
      product('c', 0, 5),
      product('d', 6, 5, 100),
    ]);
    expect(summary).toEqual({ total: 4, healthy: 2, low: 1, out: 1, value: 500 + 200 + 0 + 600 });
  });
});

describe('productsToReorder', () => {
  it('lists low and empty products, most urgent first', () => {
    const list = productsToReorder([
      product('a', 50, 20),
      product('b', 18, 20),
      product('c', 0, 5),
      product('d', 5, 20),
    ]);
    expect(list.map((p) => p.id)).toEqual(['c', 'd', 'b']);
  });
});

describe('countByCategory', () => {
  it('merges spellings that differ by case or spaces and ranks by count', () => {
    const data = countByCategory([
      product('a', 1, 1, 1, 'Informatique'),
      product('b', 1, 1, 1, 'informatique '),
      product('c', 1, 1, 1, 'Affichage'),
    ]);
    expect(data).toEqual([
      { key: 'informatique', label: 'Informatique', value: 2 },
      { key: 'affichage', label: 'Affichage', value: 1 },
    ]);
  });
});

describe('countByPriceRange', () => {
  it('keeps the ranges in price order', () => {
    const data = countByPriceRange([product('a', 1, 1, 30), product('b', 1, 1, 50), product('c', 1, 1, 900)]);
    expect(data.map((d) => d.value)).toEqual([1, 1, 0, 0, 1]);
  });
});

describe('topProductsByValue', () => {
  it('ranks by price × quantity', () => {
    const data = topProductsByValue([product('a', 1, 1, 10), product('b', 10, 1, 10), product('c', 2, 1, 10)], 2);
    expect(data.map((d) => d.key)).toEqual(['b', 'c']);
  });
});

describe('orders', () => {
  const admin: User = { id: '1', username: 'admin', email: 'a@x.fr', role: 'admin', createdAt: '' };
  const user: User = { id: '2', username: 'user', email: 'u@x.fr', role: 'user', createdAt: '' };
  const orders = [
    order('1', 'En attente', '2025-11-03T10:00:00Z', 100, 2, 3),
    order('2', 'Livré', '2025-10-12T10:00:00Z', 50, 1, 5),
    order('3', 'Annulé', '2025-11-20T10:00:00Z', 999, 2, 7),
    order('4', 'En préparation', '2025-09-30T10:00:00Z', 20, 1, 2),
  ];

  it('shows non-admins only their own orders', () => {
    expect(visibleOrders(orders, admin)).toHaveLength(4);
    expect(visibleOrders(orders, user).map((o) => o.id)).toEqual(['1', '3']);
    expect(visibleOrders(orders, null)).toEqual([]);
  });

  it('counts units on open orders only', () => {
    expect(unitsOnOpenOrders(orders)).toBe(3 + 2);
  });

  it('sums monthly totals without cancelled orders', () => {
    const data = monthlyOrderTotals(orders, 3, new Date(2025, 10, 25));
    expect(data.map((d) => d.key)).toEqual(['2025-09', '2025-10', '2025-11']);
    expect(data.map((d) => d.value)).toEqual([20, 50, 100]);
  });
});

describe('relativeChange', () => {
  it('signs the change and refuses a zero base', () => {
    expect(relativeChange(110, 100)).toBeCloseTo(0.1);
    expect(relativeChange(90, 100)).toBeCloseTo(-0.1);
    expect(relativeChange(10, 0)).toBeNull();
  });
});

describe('niceTicks', () => {
  it('rounds to clean steps that cover the maximum', () => {
    expect(niceTicks(1234)).toEqual([0, 500, 1000, 1500]);
    expect(niceTicks(5, 5)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});
