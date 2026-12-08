/** json-server stores ids as strings ("1", "33c1"); older records and form values may be numbers. */
export type Id = string | number;

export interface ProductData {
  id: Id;
  name: string;
  quantity: number;
  price: number;
  category: string;
  supplierId: Id;
  description: string;
  reorderPoint: number;
}

export interface SupplierData {
  id: Id;
  name: string;
  email: string;
  phone: string;
  address: string;
  rating: number;
  productsCount: number;
  leadTime: number;
  status: 'Actif' | 'Surveillance' | 'Suspendu';
}

export interface Category {
  id: Id;
  name: string;
  description: string;
}

export interface OrderItem {
  productId: Id;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderData {
  id: Id;
  orderNumber: string;
  supplierId: Id;
  status: 'En préparation' | 'Livré' | 'En attente' | 'Annulé';
  totalAmount: number;
  expectedDate: string;
  /** Id of the user who placed the order; set by the server. */
  createdBy: Id;
  createdAt: string;
  items: OrderItem[];
  // Customer details, filled in by the "new order" form (absent on older orders)
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
}

export interface InventoryMovement {
  id: Id;
  productId: Id;
  type: 'IN' | 'OUT';
  quantity: number;
  reference: string;
  date: string;
  notes: string;
}

// Utility functions for ID comparison and data transformation

/** Compares two ids regardless of whether they are stored as strings or numbers. */
export function sameId(a: Id | null | undefined, b: Id | null | undefined): boolean {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return String(a) === String(b);
}

export function populateOrderItemFromProduct(item: OrderItem, product: ProductData | undefined): OrderItem {
  if (!product) {
    return item;
  }
  return {
    ...item,
    name: item.name || product.name,
    unitPrice: item.unitPrice || product.price,
    productId: item.productId || product.id,
  };
}

export function calculateOrderTotal(items: OrderItem[]): number {
  return items.reduce((sum, item) => {
    if (item.productId && item.quantity > 0 && item.unitPrice > 0) {
      return sum + item.quantity * item.unitPrice;
    }
    return sum;
  }, 0);
}

export function transformOrderData(order: OrderData, products: ProductData[]): OrderData {
  // Fix missing order item fields from product data
  const fixedItems = order.items
    .map((item) => {
      if (!item.productId || item.name === '' || item.unitPrice === 0) {
        const product = products.find((p) => sameId(p.id, item.productId));
        if (product) {
          return populateOrderItemFromProduct(item, product);
        }
        // Remove items with null productId
        return null;
      }
      return item;
    })
    .filter((item): item is OrderItem => item !== null);

  // Recalculate totalAmount
  const totalAmount = calculateOrderTotal(fixedItems);

  return {
    ...order,
    items: fixedItems,
    totalAmount: order.totalAmount || totalAmount,
  };
}

export function calculateSupplierProductsCount(supplierId: Id, products: ProductData[]): number {
  return products.filter((p) => sameId(p.supplierId, supplierId)).length;
}
