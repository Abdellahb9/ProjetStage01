import { randomBytes } from 'node:crypto';
import { ConflictError } from './store.js';
import type { CollectionStore, Item } from './store.js';

/**
 * A small REST API with the same behavior as json-server 1.0 (which the app
 * uses locally), for the routes the frontend calls:
 *
 *   GET    /api/:collection        list
 *   POST   /api/:collection        create (generated id, 201)
 *   GET    /api/:collection/:id    read
 *   PUT    /api/:collection/:id    replace
 *   PATCH  /api/:collection/:id    merge
 *   DELETE /api/:collection/:id    delete (other records' <singular>Id set to null)
 */

// Collection name -> foreign key other records use to point at it (json-server convention).
const FOREIGN_KEYS: Record<string, string> = {
  products: 'productId',
  suppliers: 'supplierId',
  orders: 'orderId',
  inventoryMovements: 'inventoryMovementId',
  categories: 'categoryId',
};

export const COLLECTIONS = Object.keys(FOREIGN_KEYS);

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const error = (status: number, message: string, headers?: Record<string, string>) => {
  const response = json({ error: message }, status);
  for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
  return response;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const matches = (item: Item, id: string) => String(item.id) === id;

/** Same id shape as json-server 1.0: 8 random bytes in base64url, unique within the collection. */
function newId(items: Item[]): string {
  for (;;) {
    const id = randomBytes(8).toString('base64url');
    if (!items.some((item) => matches(item, id))) return id;
  }
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return isPlainObject(body) ? body : null;
  } catch {
    return null;
  }
}

export async function handleApiRequest(request: Request, store: CollectionStore): Promise<Response> {
  const segments = new URL(request.url).pathname
    .replace(/^\/api\/?/, '')
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent);
  const [collection, id] = segments;

  if (!collection || segments.length > 2 || !COLLECTIONS.includes(collection)) {
    return error(404, 'Not found');
  }

  const method = request.method.toUpperCase();
  const allowed = id === undefined ? ['GET', 'POST'] : ['GET', 'PUT', 'PATCH', 'DELETE'];
  if (!allowed.includes(method)) {
    return error(405, 'Method not allowed', { Allow: allowed.join(', ') });
  }

  try {
    if (method === 'GET') {
      const items = await store.list(collection);
      if (id === undefined) return json(items);
      const item = items.find((candidate) => matches(candidate, id));
      return item ? json(item) : error(404, 'Not found');
    }

    if (!store.writable) {
      return error(503, 'The database is not configured yet, so data is read-only.');
    }

    if (method === 'DELETE') {
      let deleted: Item | undefined;
      await store.update(collection, (items) => {
        deleted = items.find((item) => matches(item, id!));
        return deleted ? items.filter((item) => item !== deleted) : null;
      });
      if (!deleted) return error(404, 'Not found');
      // Like json-server: records in other collections that pointed at it get null.
      const foreignKey = FOREIGN_KEYS[collection];
      for (const other of COLLECTIONS.filter((name) => name !== collection)) {
        await store.update(other, (items) =>
          items.some((item) => item[foreignKey] === id)
            ? items.map((item) => (item[foreignKey] === id ? { ...item, [foreignKey]: null } : item))
            : null,
        );
      }
      return json(deleted);
    }

    const body = await readBody(request);
    if (!body) return error(400, 'The request body must be a JSON object');

    if (method === 'POST') {
      let created: Item | undefined;
      await store.update(collection, (items) => {
        // Like json-server, the generated id wins over any id in the body.
        created = { ...body, id: newId(items) };
        return [...items, created];
      });
      return json(created, 201);
    }

    // PUT replaces the record, PATCH merges into it; the id never changes.
    let updated: Item | undefined;
    await store.update(collection, (items) => {
      const index = items.findIndex((item) => matches(item, id!));
      if (index === -1) {
        updated = undefined;
        return null;
      }
      const current = items[index];
      updated = method === 'PATCH' ? { ...current, ...body, id: current.id } : { ...body, id: current.id };
      return items.map((item, i) => (i === index ? updated! : item));
    });
    return updated ? json(updated) : error(404, 'Not found');
  } catch (caught) {
    if (caught instanceof ConflictError) return error(409, caught.message);
    console.error('[api] request failed:', method, collection, id ?? '', caught);
    return error(500, 'Internal server error');
  }
}
