import {
  getPasswordStrength,
  isValidEmail,
  parseFormNumber,
  validateOrderForm,
  validateProductForm,
  validateSupplierForm,
} from '../validation';
import type { OrderFormValues, ProductFormValues, SupplierFormValues } from '../validation';

describe('isValidEmail', () => {
  it.each(['admin@inventory.com', ' user@site.fr ', 'a.b+c@d.co'])('accepts %s', (email) => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each(['', 'admin', 'admin@', 'admin@site', 'ad min@site.fr'])('rejects "%s"', (email) => {
    expect(isValidEmail(email)).toBe(false);
  });
});

describe('getPasswordStrength', () => {
  it('follows the length thresholds', () => {
    expect(getPasswordStrength('12345')).toBe('tooShort');
    expect(getPasswordStrength('123456')).toBe('weak');
    expect(getPasswordStrength('12345678')).toBe('fair');
    expect(getPasswordStrength('1234567890')).toBe('strong');
  });
});

describe('validateProductForm', () => {
  const valid: ProductFormValues = {
    name: 'Webcam HD',
    category: 'Accessoires',
    supplierId: '1',
    quantity: '0',
    price: '45,5',
    reorderPoint: '',
    description: '',
  };

  it('accepts a complete product, a zero quantity, a decimal comma and an empty reorder point', () => {
    expect(validateProductForm(valid)).toEqual({});
  });

  it('flags each missing or invalid field', () => {
    const errors = validateProductForm({
      name: ' ',
      category: '',
      supplierId: '',
      quantity: '2.5',
      price: '0',
      reorderPoint: '-1',
      description: '',
    });
    expect(Object.keys(errors).sort()).toEqual(['category', 'name', 'price', 'quantity', 'reorderPoint', 'supplierId']);
  });
});

describe('validateSupplierForm', () => {
  const valid: SupplierFormValues = {
    name: 'Atlas Informatique',
    email: 'contact@atlas.ma',
    phone: '',
    address: '',
    rating: '4,5',
    leadTime: '7',
    status: 'Actif',
  };

  it('accepts a complete supplier', () => {
    expect(validateSupplierForm(valid)).toEqual({});
  });

  it('flags a bad e-mail, an out-of-range rating and a fractional lead time', () => {
    const errors = validateSupplierForm({ ...valid, email: 'contact@atlas', rating: '6', leadTime: '1.5' });
    expect(Object.keys(errors).sort()).toEqual(['email', 'leadTime', 'rating']);
  });
});

describe('validateOrderForm', () => {
  const valid: OrderFormValues = {
    customerName: 'Sara Alaoui',
    customerPhone: '0612345678',
    customerAddress: 'Laâyoune',
    supplierId: '1',
    expectedDate: '2026-12-15',
    items: [
      { productId: '1', quantity: '2' },
      { productId: '', quantity: '1' },
    ],
  };

  it('accepts a complete order and ignores lines without a product', () => {
    expect(validateOrderForm(valid, '2026-12-08')).toEqual({});
  });

  it('flags missing details, a past date, a bad quantity and no product', () => {
    expect(
      validateOrderForm(
        {
          ...valid,
          customerName: '',
          supplierId: '',
          expectedDate: '2026-12-01',
          items: [{ productId: '', quantity: '1' }],
        },
        '2026-12-08',
      ),
    ).toEqual({
      customerName: expect.any(String),
      supplierId: expect.any(String),
      expectedDate: 'Choisissez une date à partir d’aujourd’hui.',
      items: expect.any(String),
    });
    expect(
      validateOrderForm({ ...valid, items: [{ productId: '1', quantity: '0' }] }, '2026-12-08').itemQuantity,
    ).toEqual({
      0: expect.any(String),
    });
  });
});

describe('parseFormNumber', () => {
  it('reads decimal commas and falls back on blanks', () => {
    expect(parseFormNumber('12,5')).toBe(12.5);
    expect(parseFormNumber('', 20)).toBe(20);
    expect(parseFormNumber('abc', 3)).toBe(3);
  });
});
