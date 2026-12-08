import { randomBytes } from 'node:crypto';
import { AuthError, callerFrom, createToken, findUser, getAuthSecret, login, signup } from './auth.js';
import type { Caller } from './auth.js';
import { clientAddress, retryAfterSeconds } from './rateLimit.js';
import type { RateLimits } from './rateLimit.js';
import { ConflictError } from './store.js';
import type { CollectionStore, Item } from './store.js';

/**
 * A small REST API, shaped like json-server 1.0 (the app's first mock API),
 * for the routes the frontend calls:
 *
 *   GET    /api/:collection        list
 *   POST   /api/:collection        create (generated id, 201)
 *   GET    /api/:collection/:id    read
 *   PUT    /api/:collection/:id    replace
 *   PATCH  /api/:collection/:id    merge
 *   DELETE /api/:collection/:id    delete (other records' <singular>Id set to null)
 *
 * Every route needs a signed-in caller (see server/auth.ts for /api/auth/*):
 *   - anyone signed in can read; a user sees only the orders they placed
 *   - anyone signed in can place an order (POST /api/orders), as themselves
 *   - every other change needs the admin role
 *
 * Rate limits (server/rateLimit.ts) answer 429 with Retry-After: sign-in and
 * sign-up attempts per client address, changes per account.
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
export function newId(items: Item[]): string {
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

/** 429 Too Many Requests, with the number of seconds to wait. */
const tooManyRequests = (reset: number, message: string) =>
  error(429, message, { 'Retry-After': String(retryAfterSeconds(reset)) });

const AUTH_ROUTES: Record<string, string> = { login: 'POST', signup: 'POST', me: 'GET' };

async function handleAuthRequest(
  request: Request,
  store: CollectionStore,
  { secret, limits }: { secret: string | null; limits: RateLimits | null },
  action?: string,
) {
  const method = request.method.toUpperCase();
  const expected = action ? AUTH_ROUTES[action] : undefined;
  if (!expected) return error(404, 'Not found');
  if (method !== expected) return error(405, 'Method not allowed', { Allow: expected });
  if (!secret) return error(503, 'La connexion n’est pas configurée sur ce serveur (AUTH_SECRET manquant).');

  try {
    if (action === 'me') {
      const caller = callerFrom(request, secret);
      const user = caller ? await findUser(store, caller.id) : null;
      return user ? json(user) : error(401, 'Session expirée. Reconnectez-vous.');
    }
    if (limits) {
      const { success, reset } = await limits.signIn.limit(clientAddress(request));
      if (!success) {
        const minutes = Math.ceil(retryAfterSeconds(reset) / 60);
        return tooManyRequests(reset, `Trop de tentatives de connexion. Réessayez dans ${minutes}\u00A0min.`);
      }
    }
    const body = (await readBody(request)) ?? {};
    const user =
      action === 'login'
        ? await login(store, body.email, body.password)
        : await signup(store, { username: body.username, email: body.email, password: body.password }, newId);
    return json({ user, token: createToken(user, secret) }, action === 'signup' ? 201 : 200);
  } catch (caught) {
    if (caught instanceof AuthError) return error(caught.status, caught.message);
    if (caught instanceof ConflictError) return error(409, caught.message);
    console.error('[api] sign-in failed:', action, caught);
    return error(500, 'Internal server error');
  }
}

/** Whether the caller may make this change; reading is open to anyone signed in. */
const canWrite = (caller: Caller, method: string, collection: string, id?: string) =>
  caller.role === 'admin' || (collection === 'orders' && method === 'POST' && id === undefined);

/** A user sees only their own orders; an admin sees them all. */
const visibleTo = (caller: Caller, collection: string, items: Item[]) =>
  caller.role === 'admin' || collection !== 'orders'
    ? items
    : items.filter((item) => String(item.createdBy) === caller.id);

export interface ApiOptions {
  /** Key that signs the tokens; null refuses every request (AUTH_SECRET missing on Vercel). */
  secret?: string | null;
  /** Sign-in and write limits; none when left out. */
  limits?: RateLimits | null;
}

export async function handleApiRequest(
  request: Request,
  store: CollectionStore,
  { secret = getAuthSecret(), limits = null }: ApiOptions = {},
): Promise<Response> {
  const segments = new URL(request.url).pathname
    .replace(/^\/api\/?/, '')
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent);
  const [collection, id] = segments;

  if (collection === 'auth' && segments.length <= 2) {
    return handleAuthRequest(request, store, { secret, limits }, id);
  }

  if (!collection || segments.length > 2 || !COLLECTIONS.includes(collection)) {
    return error(404, 'Not found');
  }

  const method = request.method.toUpperCase();
  const allowed = id === undefined ? ['GET', 'POST'] : ['GET', 'PUT', 'PATCH', 'DELETE'];
  if (!allowed.includes(method)) {
    return error(405, 'Method not allowed', { Allow: allowed.join(', ') });
  }

  if (!secret) return error(503, 'Sign-in is not configured on this server (AUTH_SECRET is missing).');
  const caller = callerFrom(request, secret);
  if (!caller) return error(401, 'Sign in first.', { 'WWW-Authenticate': 'Bearer' });

  try {
    if (method === 'GET') {
      const items = visibleTo(caller, collection, await store.list(collection));
      if (id === undefined) return json(items);
      const item = items.find((candidate) => matches(candidate, id));
      return item ? json(item) : error(404, 'Not found');
    }

    if (!canWrite(caller, method, collection, id)) {
      return error(403, 'Only an administrator can make this change.');
    }

    if (!store.writable) {
      return error(503, 'The database is not configured yet, so data is read-only.');
    }

    if (limits) {
      const { success, reset } = await limits.write.limit(caller.id);
      if (!success) return tooManyRequests(reset, 'Too many changes in a short time. Wait a moment, then try again.');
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
      // An order is always placed by the caller; a user's order starts as waiting.
      const fields: Record<string, unknown> =
        collection === 'orders'
          ? { ...body, createdBy: caller.id, ...(caller.role === 'admin' ? {} : { status: 'En attente' }) }
          : body;
      let created: Item | undefined;
      await store.update(collection, (items) => {
        // Like json-server, the generated id wins over any id in the body.
        created = { ...fields, id: newId(items) };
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
