const API_BASE_URL = 'http://localhost:3001';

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
  createdBy: number;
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

// Utility functions for ID normalization and data transformation

/** Compares two ids regardless of whether they are stored as strings or numbers. */
export function sameId(a: Id | null | undefined, b: Id | null | undefined): boolean {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return String(a) === String(b);
}

export function normalizeId(id: string | number | null | undefined): number {
  if (id === null || id === undefined) {
    throw new Error('ID cannot be null or undefined');
  }
  if (typeof id === 'number') {
    return id;
  }
  if (typeof id === 'string') {
    const parsed = parseInt(id, 10);
    if (isNaN(parsed)) {
      throw new Error(`Invalid ID format: ${id}`);
    }
    return parsed;
  }
  throw new Error(`Invalid ID type: ${typeof id}`);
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
  const fixedItems = order.items.map(item => {
    if (!item.productId || item.name === '' || item.unitPrice === 0) {
      const product = products.find(p => sameId(p.id, item.productId));
      if (product) {
        return populateOrderItemFromProduct(item, product);
      }
      // Remove items with null productId
      return null;
    }
    return item;
  }).filter((item): item is OrderItem => item !== null);

  // Recalculate totalAmount
  const totalAmount = calculateOrderTotal(fixedItems);

  return {
    ...order,
    items: fixedItems,
    totalAmount: order.totalAmount || totalAmount,
  };
}

export function calculateSupplierProductsCount(supplierId: Id, products: ProductData[]): number {
  return products.filter(p => sameId(p.supplierId, supplierId)).length;
}

export async function updateSupplierProductsCount(supplierId: Id, products: ProductData[]): Promise<void> {
  const productsCount = calculateSupplierProductsCount(supplierId, products);
  try {
    // PATCH merges; PUT would replace the whole supplier with just { productsCount }.
    await patchData<SupplierData>('suppliers', supplierId, { productsCount });
  } catch (error) {
    console.error(`Error updating productsCount for supplier ${supplierId}:`, error);
  }
}

// Generic API functions
async function fetchData<T>(endpoint: string): Promise<T[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/${endpoint}`);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error(`Error fetching ${endpoint}:`, error);
    return [];
  }
}

async function fetchSingle<T>(endpoint: string): Promise<T | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/${endpoint}`);
    if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error(`Error fetching ${endpoint}:`, error);
    return null;
  }
}

// Write helpers throw on failure (network error or non-2xx status) so the
// calling page can show an error instead of a false "saved" message.
async function sendJson<T>(method: 'POST' | 'PUT' | 'PATCH', path: string, data: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error(`${method} /${path} failed with status ${response.status}`);
  return (await response.json()) as T;
}

function postData<T>(endpoint: string, data: Omit<T, 'id'>): Promise<T> {
  return sendJson<T>('POST', endpoint, data);
}

function putData<T>(endpoint: string, id: Id, data: Partial<T>): Promise<T> {
  return sendJson<T>('PUT', `${endpoint}/${id}`, data);
}

function patchData<T>(endpoint: string, id: Id, data: Partial<T>): Promise<T> {
  return sendJson<T>('PATCH', `${endpoint}/${id}`, data);
}

async function deleteData(endpoint: string, id: Id): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/${endpoint}/${id}`, { method: 'DELETE' });
  if (!response.ok) throw new Error(`DELETE /${endpoint}/${id} failed with status ${response.status}`);
}

// Product API functions
export const productAPI = {
  getAll: () => fetchData<ProductData>('products'),
  getById: (id: Id) => fetchSingle<ProductData>(`products/${id}`),
  create: (data: Omit<ProductData, 'id'>) => postData<ProductData>('products', data),
  update: (id: Id, data: Partial<ProductData>) => putData<ProductData>('products', id, data),
  delete: (id: Id) => deleteData('products', id),
};

// Supplier API functions
export const supplierAPI = {
  getAll: () => fetchData<SupplierData>('suppliers'),
  getById: (id: Id) => fetchSingle<SupplierData>(`suppliers/${id}`),
  create: (data: Omit<SupplierData, 'id'>) => postData<SupplierData>('suppliers', data),
  update: (id: Id, data: Partial<SupplierData>) => putData<SupplierData>('suppliers', id, data),
  delete: (id: Id) => deleteData('suppliers', id),
};

// Category API functions
export const categoryAPI = {
  getAll: () => fetchData<Category>('categories'),
};

// Orders API functions
export const orderAPI = {
  getAll: async (): Promise<OrderData[]> => {
    const orders = await fetchData<OrderData>('orders');
    const products = await fetchData<ProductData>('products');
    return orders.map(order => transformOrderData(order, products));
  },
  getById: async (id: Id): Promise<OrderData | null> => {
    const order = await fetchSingle<OrderData>(`orders/${id}`);
    if (!order) return null;
    const products = await fetchData<ProductData>('products');
    return transformOrderData(order, products);
  },
  create: (data: Omit<OrderData, 'id'>) => postData<OrderData>('orders', data),
  update: (id: Id, data: Partial<OrderData>) => putData<OrderData>('orders', id, data),
  delete: (id: Id) => deleteData('orders', id),
};

// Inventory movement API
export const movementAPI = {
  getAll: () => fetchData<InventoryMovement>('inventoryMovements'),
  create: (data: Omit<InventoryMovement, 'id'>) => postData<InventoryMovement>('inventoryMovements', data),
};

