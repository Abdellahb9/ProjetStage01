import { handleApiRequest } from '../rest.js';
import { KeyValueStore, ReadOnlySeedStore, loadSeed } from '../store.js';
import type { CollectionStore, Item, KeyValueClient } from '../store.js';

/** In-memory stand-in for Redis with the same get / set-if-absent / compare-and-set behavior. */
class MemoryClient implements KeyValueClient {
  readonly data = new Map<string, string>();

  async get(key: string) {
    return this.data.get(key) ?? null;
  }

  async setIfAbsent(key: string, value: string) {
    if (this.data.has(key)) return false;
    this.data.set(key, value);
    return true;
  }

  async compareAndSet(key: string, expected: string, next: string) {
    if (this.data.get(key) !== expected) return false;
    this.data.set(key, next);
    return true;
  }
}

const seed = (): Record<string, Item[]> => ({
  products: [
    { id: '1', name: 'Laptop', supplierId: '1', quantity: 5 },
    { id: '2', name: 'Mouse', supplierId: '2', quantity: 10 },
  ],
  suppliers: [
    { id: '1', name: 'Acme', email: 'acme@example.com', productsCount: 1 },
    { id: '2', name: 'Bolt', email: 'bolt@example.com', productsCount: 1 },
  ],
  orders: [{ id: '1', supplierId: '1', items: [] }],
  inventoryMovements: [{ id: '1', productId: '1', type: 'IN', quantity: 5 }],
  categories: [],
});

function call(store: CollectionStore, method: string, path: string, body?: unknown) {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  return handleApiRequest(new Request(`http://localhost${path}`, init), store);
}

async function list(store: CollectionStore, collection: string): Promise<Item[]> {
  return (await (await call(store, 'GET', `/api/${collection}`)).json()) as Item[];
}

describe('REST API (json-server compatible)', () => {
  let store: KeyValueStore;

  beforeEach(() => {
    store = new KeyValueStore(new MemoryClient(), seed);
  });

  it('lists a collection, seeded from db.json on first use', async () => {
    const response = await call(store, 'GET', '/api/products');
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual(seed().products);
  });

  it('reads one record, matching string and number ids', async () => {
    const response = await call(store, 'GET', '/api/products/2');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: '2', name: 'Mouse' });
    expect((await call(store, 'GET', '/api/products/99')).status).toBe(404);
  });

  it('creates a record with a new 4-character id and status 201', async () => {
    const response = await call(store, 'POST', '/api/products', { name: 'Keyboard', supplierId: '2' });
    expect(response.status).toBe(201);
    const created = (await response.json()) as Item;
    expect(created).toMatchObject({ name: 'Keyboard', supplierId: '2' });
    expect(created.id).toMatch(/^[0-9a-f]{4}$/);
    expect(await list(store, 'products')).toContainEqual(created);
  });

  it('PUT replaces the record and PATCH merges into it, keeping the id', async () => {
    const put = await call(store, 'PUT', '/api/suppliers/1', { id: 'other', name: 'Acme Ltd' });
    expect(put.status).toBe(200);
    expect(await put.json()).toEqual({ id: '1', name: 'Acme Ltd' });

    const patch = await call(store, 'PATCH', '/api/suppliers/2', { productsCount: 4 });
    expect(await patch.json()).toEqual({ id: '2', name: 'Bolt', email: 'bolt@example.com', productsCount: 4 });

    expect((await call(store, 'PATCH', '/api/suppliers/99', { name: 'x' })).status).toBe(404);
  });

  it('DELETE returns the record and clears references to it in other collections', async () => {
    const response = await call(store, 'DELETE', '/api/suppliers/1');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ id: '1', name: 'Acme' });

    expect((await list(store, 'suppliers')).map((s) => s.id)).toEqual(['2']);
    const products = await list(store, 'products');
    expect(products.find((p) => p.id === '1')?.supplierId).toBeNull();
    expect(products.find((p) => p.id === '2')?.supplierId).toBe('2');
    expect((await list(store, 'orders'))[0].supplierId).toBeNull();

    expect((await call(store, 'DELETE', '/api/suppliers/1')).status).toBe(404);
  });

  it('rejects unknown routes, wrong methods and bad bodies', async () => {
    expect((await call(store, 'GET', '/api/users')).status).toBe(404);
    expect((await call(store, 'GET', '/api/products/1/extra')).status).toBe(404);

    const notAllowed = await call(store, 'DELETE', '/api/products');
    expect(notAllowed.status).toBe(405);
    expect(notAllowed.headers.get('Allow')).toBe('GET, POST');
    expect((await call(store, 'POST', '/api/products/1', {})).status).toBe(405);

    expect((await call(store, 'POST', '/api/products', '{not json')).status).toBe(400);
    expect((await call(store, 'POST', '/api/products', [1, 2])).status).toBe(400);
  });

  it('re-applies a change on fresh data when another request wrote first', async () => {
    const client = new MemoryClient();
    const racing = new KeyValueStore(client, seed);
    await racing.list('products');

    // The first compare-and-set loses: another writer adds a product just before it.
    const compareAndSet = client.compareAndSet.bind(client);
    let raced = false;
    client.compareAndSet = async (key, expected, next) => {
      if (!raced) {
        raced = true;
        const items = JSON.parse(client.data.get(key) ?? '[]') as Item[];
        client.data.set(key, JSON.stringify([...items, { id: 'beef', name: 'Concurrent' }]));
      }
      return compareAndSet(key, expected, next);
    };

    expect((await call(racing, 'POST', '/api/products', { name: 'Keyboard' })).status).toBe(201);
    const names = (await list(racing, 'products')).map((p) => p.name);
    expect(names).toEqual(['Laptop', 'Mouse', 'Concurrent', 'Keyboard']);
  });

  it('answers 409 when the record keeps changing under it', async () => {
    const client = new MemoryClient();
    client.compareAndSet = async () => false;
    const busy = new KeyValueStore(client, seed);
    expect((await call(busy, 'POST', '/api/products', { name: 'Keyboard' })).status).toBe(409);
  });
});

describe('without a database', () => {
  it("serves the repository's db.json and refuses writes", async () => {
    const store = new ReadOnlySeedStore(loadSeed);
    const products = await list(store, 'products');
    expect(products.length).toBeGreaterThan(0);

    const response = await call(store, 'POST', '/api/products', { name: 'Keyboard' });
    expect(response.status).toBe(503);
    expect(await list(store, 'products')).toEqual(products);
  });
});
