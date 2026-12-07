import {
  calculateOrderTotal,
  calculateSupplierProductsCount,
  sameId,
  transformOrderData,
} from '../api';
import type { OrderData, ProductData } from '../api';

const product = (overrides: Partial<ProductData>): ProductData => ({
  id: '1',
  name: 'Clavier',
  quantity: 10,
  price: 90,
  category: 'Accessoires',
  supplierId: '33c1',
  description: '',
  reorderPoint: 5,
  ...overrides,
});

describe('sameId', () => {
  it('matches string and number forms of the same id', () => {
    expect(sameId('1', 1)).toBe(true);
    expect(sameId(1, '1')).toBe(true);
    expect(sameId('33c1', '33c1')).toBe(true);
  });

  it('rejects different or missing ids', () => {
    expect(sameId('1', '2')).toBe(false);
    expect(sameId('1', null)).toBe(false);
    expect(sameId(undefined, undefined)).toBe(false);
  });
});

describe('calculateSupplierProductsCount', () => {
  it('counts products whose supplierId is stored as a number or a string', () => {
    const products = [
      product({ id: '1', supplierId: 1 }),
      product({ id: '2', supplierId: '1' }),
      product({ id: '3', supplierId: '33c1' }),
    ];
    expect(calculateSupplierProductsCount('1', products)).toBe(2);
    expect(calculateSupplierProductsCount('33c1', products)).toBe(1);
  });
});

describe('calculateOrderTotal', () => {
  it('sums quantity x unit price and skips invalid lines', () => {
    expect(
      calculateOrderTotal([
        { productId: '1', name: 'A', quantity: 2, unitPrice: 10 },
        { productId: '2', name: 'B', quantity: 0, unitPrice: 10 },
        { productId: '', name: 'C', quantity: 1, unitPrice: 10 },
      ]),
    ).toBe(20);
  });
});

describe('transformOrderData', () => {
  const baseOrder: OrderData = {
    id: '1',
    orderNumber: 'ORD-1',
    supplierId: '33c1',
    status: 'En attente',
    totalAmount: 0,
    expectedDate: '2026-01-01',
    createdBy: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    items: [],
  };

  it('fills a missing name and price from a product whose id type differs', () => {
    const order = { ...baseOrder, items: [{ productId: 4, name: '', unitPrice: 0, quantity: 3 }] };
    const result = transformOrderData(order, [product({ id: '4', name: 'Écran', price: 350 })]);
    expect(result.items).toEqual([{ productId: 4, name: 'Écran', unitPrice: 350, quantity: 3 }]);
    expect(result.totalAmount).toBe(1050);
  });

  it('drops lines whose product cannot be found', () => {
    const order = { ...baseOrder, items: [{ productId: '99', name: '', unitPrice: 0, quantity: 1 }] };
    expect(transformOrderData(order, []).items).toEqual([]);
  });
});
