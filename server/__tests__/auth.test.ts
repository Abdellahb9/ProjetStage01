import { createToken, getAuthSecret, hashPassword, verifyPassword, verifyToken } from '../auth.js';
import { handleApiRequest } from '../rest.js';
import { KeyValueStore, MemoryClient, ReadOnlySeedStore, loadSeed } from '../store.js';
import type { CollectionStore, Item } from '../store.js';

const SECRET = 'a-test-secret-that-is-long-enough-for-hmac';

let adminHash = '';
let userHash = '';

beforeAll(async () => {
  adminHash = await hashPassword('admin123');
  userHash = await hashPassword('user123');
});

const seed = (): Record<string, Item[]> => ({
  users: [
    {
      id: '1',
      username: 'admin',
      email: 'admin@inventory.com',
      role: 'admin',
      createdAt: '2025-01-01',
      passwordHash: adminHash,
    },
    {
      id: '2',
      username: 'user',
      email: 'user@inventory.com',
      role: 'user',
      createdAt: '2025-01-02',
      passwordHash: userHash,
    },
  ],
  products: [{ id: '1', name: 'Laptop', quantity: 5 }],
  suppliers: [{ id: '1', name: 'Acme' }],
  orders: [
    { id: '1', orderNumber: 'ORD-1', createdBy: 1, status: 'Livré', items: [] },
    { id: '2', orderNumber: 'ORD-2', createdBy: 2, status: 'En attente', items: [] },
  ],
  inventoryMovements: [],
  categories: [],
});

function call(store: CollectionStore, method: string, path: string, options: { body?: unknown; token?: string } = {}) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  const init: RequestInit = { method, headers };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(options.body);
  }
  return handleApiRequest(new Request(`http://localhost${path}`, init), store, { secret: SECRET });
}

async function signIn(store: CollectionStore, email: string, password: string) {
  const response = await call(store, 'POST', '/api/auth/login', { body: { email, password } });
  return { status: response.status, body: (await response.json()) as { token?: string; user?: Item; error?: string } };
}

describe('passwords and tokens', () => {
  it('verifies a password against its hash only', async () => {
    const hash = await hashPassword('secret-pass');
    expect(hash).toMatch(/^scrypt\$[\w-]+\$[\w-]+$/);
    expect(await verifyPassword('secret-pass', hash)).toBe(true);
    expect(await verifyPassword('wrong-pass', hash)).toBe(false);
    expect(await verifyPassword('secret-pass', 'not-a-hash')).toBe(false);
  });

  it('accepts its own tokens and refuses forged or expired ones', () => {
    const now = Date.now();
    const token = createToken({ id: '7', role: 'user' }, SECRET, now);
    expect(verifyToken(token, SECRET, now)).toEqual({ id: '7', role: 'user' });
    expect(verifyToken(token, 'another-secret-that-is-long-enough-too', now)).toBeNull();

    // Changing the payload (here: the role) breaks the signature.
    const [, signature] = token.split('.');
    const forged = `${Buffer.from(JSON.stringify({ sub: '7', role: 'admin', exp: now / 1000 + 60 })).toString('base64url')}.${signature}`;
    expect(verifyToken(forged, SECRET, now)).toBeNull();

    const eightDays = 8 * 24 * 60 * 60 * 1000;
    expect(verifyToken(token, SECRET, now + eightDays)).toBeNull();
    expect(verifyToken('mock-jwt-token-1-1700000000000', SECRET, now)).toBeNull();
  });

  it('needs AUTH_SECRET on Vercel, with a development key elsewhere', () => {
    expect(getAuthSecret({ AUTH_SECRET: SECRET })).toBe(SECRET);
    expect(getAuthSecret({ VERCEL: '1' })).toBeNull();
    expect(getAuthSecret({ AUTH_SECRET: 'too-short', VERCEL: '1' })).toBeNull();
    expect(getAuthSecret({})).toEqual(expect.any(String));
  });
});

describe('sign-in routes', () => {
  let store: KeyValueStore;

  beforeEach(() => {
    store = new KeyValueStore(new MemoryClient(), seed);
  });

  it('signs in with the right password, without sending the hash back', async () => {
    const { status, body } = await signIn(store, ' Admin@Inventory.com ', 'admin123');
    expect(status).toBe(200);
    expect(body.user).toEqual({
      id: '1',
      username: 'admin',
      email: 'admin@inventory.com',
      role: 'admin',
      createdAt: '2025-01-01',
    });
    expect(verifyToken(body.token!, SECRET)).toEqual({ id: '1', role: 'admin' });
  });

  it('gives the same answer for a wrong password and an unknown e-mail', async () => {
    const wrong = await signIn(store, 'admin@inventory.com', 'nope');
    const unknown = await signIn(store, 'nobody@inventory.com', 'admin123');
    expect(wrong).toEqual({ status: 401, body: { error: 'E-mail ou mot de passe incorrect.' } });
    expect(unknown).toEqual(wrong);
  });

  it('creates a user account that can sign in again later', async () => {
    const response = await call(store, 'POST', '/api/auth/signup', {
      body: { username: 'Salma', email: 'salma@example.com', password: 'motdepasse', role: 'admin' },
    });
    expect(response.status).toBe(201);
    const { user, token } = (await response.json()) as { user: Item; token: string };
    // The role always comes from the server, whatever the request says.
    expect(user).toMatchObject({ username: 'Salma', email: 'salma@example.com', role: 'user' });

    const me = await call(store, 'GET', '/api/auth/me', { token });
    expect(await me.json()).toEqual(user);
    expect((await signIn(store, 'salma@example.com', 'motdepasse')).status).toBe(200);
  });

  it('refuses a taken e-mail or name and a short password', async () => {
    const attempt = (body: Record<string, string>) => call(store, 'POST', '/api/auth/signup', { body });
    const taken = await attempt({ username: 'autre', email: 'USER@inventory.com', password: 'motdepasse' });
    expect(taken.status).toBe(409);
    expect(await taken.json()).toEqual({ error: 'Un compte existe déjà avec cet e-mail.' });
    expect((await attempt({ username: 'Admin', email: 'new@example.com', password: 'motdepasse' })).status).toBe(409);
    expect((await attempt({ username: 'new', email: 'new@example.com', password: '123' })).status).toBe(400);
    expect((await attempt({ username: 'new', email: 'not-an-email', password: 'motdepasse' })).status).toBe(400);
  });

  it('refuses sign-up on the read-only demo, but still signs in', async () => {
    const readOnly = new ReadOnlySeedStore(seed);
    const response = await call(readOnly, 'POST', '/api/auth/signup', {
      body: { username: 'new', email: 'new@example.com', password: 'motdepasse' },
    });
    expect(response.status).toBe(503);
    expect((await signIn(readOnly, 'user@inventory.com', 'user123')).status).toBe(200);
  });

  it('answers 401 on /me without a valid token, and 405 on a wrong method', async () => {
    expect((await call(store, 'GET', '/api/auth/me')).status).toBe(401);
    expect((await call(store, 'GET', '/api/auth/me', { token: 'mock-jwt-token-1-1' })).status).toBe(401);
    expect((await call(store, 'GET', '/api/auth/login')).status).toBe(405);
    expect((await call(store, 'POST', '/api/auth/other')).status).toBe(404);
  });

  it('refuses to work without a signing key', async () => {
    const response = await handleApiRequest(new Request('http://localhost/api/products'), store, { secret: null });
    expect(response.status).toBe(503);
  });
});

describe('who can do what', () => {
  let store: KeyValueStore;
  const admin = createToken({ id: '1', role: 'admin' }, SECRET);
  const user = createToken({ id: '2', role: 'user' }, SECRET);

  beforeEach(() => {
    store = new KeyValueStore(new MemoryClient(), seed);
  });

  it('needs a valid token for every collection', async () => {
    const anonymous = await call(store, 'GET', '/api/products');
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get('WWW-Authenticate')).toBe('Bearer');
    expect((await call(store, 'DELETE', '/api/products/1')).status).toBe(401);
    expect((await call(store, 'GET', '/api/products', { token: 'mock-jwt-token-1-1' })).status).toBe(401);
  });

  it('never exposes the accounts as a collection', async () => {
    expect((await call(store, 'GET', '/api/users', { token: admin })).status).toBe(404);
  });

  it('shows a user only their own orders', async () => {
    const mine = (await (await call(store, 'GET', '/api/orders', { token: user })).json()) as Item[];
    expect(mine.map((o) => o.orderNumber)).toEqual(['ORD-2']);
    expect((await call(store, 'GET', '/api/orders/1', { token: user })).status).toBe(404);
    const all = (await (await call(store, 'GET', '/api/orders', { token: admin })).json()) as Item[];
    expect(all).toHaveLength(2);
  });

  it('lets a user place an order as themselves only', async () => {
    const response = await call(store, 'POST', '/api/orders', {
      token: user,
      body: { orderNumber: 'ORD-3', createdBy: '1', status: 'Livré', items: [] },
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ orderNumber: 'ORD-3', createdBy: '2', status: 'En attente' });
  });

  it('keeps every other change for administrators', async () => {
    const refused = [
      call(store, 'POST', '/api/products', { token: user, body: { name: 'Keyboard' } }),
      call(store, 'PUT', '/api/products/1', { token: user, body: { name: 'Keyboard' } }),
      call(store, 'DELETE', '/api/suppliers/1', { token: user }),
      call(store, 'PATCH', '/api/orders/2', { token: user, body: { status: 'Livré' } }),
    ];
    for (const response of await Promise.all(refused)) expect(response.status).toBe(403);

    expect((await call(store, 'PATCH', '/api/orders/2', { token: admin, body: { status: 'Livré' } })).status).toBe(200);
    expect((await call(store, 'POST', '/api/products', { token: admin, body: { name: 'Keyboard' } })).status).toBe(201);
  });
});

describe('repository data', () => {
  it('seeds the two demo accounts with hashed passwords that match the login page', async () => {
    const users = loadSeed().users ?? [];
    const admin = users.find((u) => u.email === 'admin@inventory.com');
    const user = users.find((u) => u.email === 'user@inventory.com');
    expect(admin?.role).toBe('admin');
    expect(user?.role).toBe('user');
    expect(await verifyPassword('admin123', String(admin?.passwordHash))).toBe(true);
    expect(await verifyPassword('user123', String(user?.passwordHash))).toBe(true);
    expect(JSON.stringify(users)).not.toContain('admin123');
  });
});
