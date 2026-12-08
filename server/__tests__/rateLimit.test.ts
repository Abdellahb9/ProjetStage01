import { createToken, hashPassword } from '../auth.js';
import { clientAddress, getRateLimits, memoryRateLimit, retryAfterSeconds, SIGN_IN_LIMIT } from '../rateLimit.js';
import type { RateLimits } from '../rateLimit.js';
import { handleApiRequest } from '../rest.js';
import { KeyValueStore, MemoryClient } from '../store.js';
import type { CollectionStore, Item } from '../store.js';

const SECRET = 'a-test-secret-that-is-long-enough-for-hmac';
const ADMIN = createToken({ id: '1', role: 'admin' }, SECRET);
const OTHER_ADMIN = createToken({ id: '3', role: 'admin' }, SECRET);

describe('memoryRateLimit', () => {
  it('allows the maximum per window, then refuses until the window ends', async () => {
    let now = 1_000_000;
    const limit = memoryRateLimit(2, 60, () => now);

    expect(await limit.limit('a')).toEqual({ success: true, reset: now + 60_000 });
    expect((await limit.limit('a')).success).toBe(true);
    expect(await limit.limit('a')).toEqual({ success: false, reset: 1_060_000 });
    // Each key counts on its own.
    expect((await limit.limit('b')).success).toBe(true);

    now += 60_000;
    expect((await limit.limit('a')).success).toBe(true);
  });

  it('is what getRateLimits uses when Redis is not connected', async () => {
    const { signIn } = getRateLimits({});
    for (let attempt = 0; attempt < SIGN_IN_LIMIT.max; attempt += 1) {
      expect((await signIn.limit('203.0.113.7')).success).toBe(true);
    }
    expect((await signIn.limit('203.0.113.7')).success).toBe(false);
  });
});

describe('clientAddress / retryAfterSeconds', () => {
  it('takes the first address of x-forwarded-for', () => {
    const request = new Request('http://localhost/', { headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' } });
    expect(clientAddress(request)).toBe('203.0.113.7');
    expect(clientAddress(new Request('http://localhost/'))).toBe('unknown');
  });

  it('rounds up and never asks to wait less than a second', () => {
    expect(retryAfterSeconds(10_500, 10_000)).toBe(1);
    expect(retryAfterSeconds(70_001, 10_000)).toBe(61);
    expect(retryAfterSeconds(5_000, 10_000)).toBe(1);
  });
});

describe('rate limits in the API', () => {
  let store: CollectionStore;
  let limits: RateLimits;

  beforeEach(async () => {
    const passwordHash = await hashPassword('admin123');
    const seed: Record<string, Item[]> = {
      users: [
        {
          id: '1',
          username: 'admin',
          email: 'admin@inventory.com',
          role: 'admin',
          createdAt: '2025-01-01',
          passwordHash,
        },
      ],
      products: [{ id: '1', name: 'Laptop', quantity: 5 }],
    };
    store = new KeyValueStore(new MemoryClient(), () => seed);
    limits = { signIn: memoryRateLimit(2, 600), write: memoryRateLimit(2, 60) };
  });

  const call = (
    method: string,
    path: string,
    { body, token, from = '203.0.113.7' }: { body?: unknown; token?: string; from?: string } = {},
  ) => {
    const headers: Record<string, string> = { 'x-forwarded-for': from };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const init: RequestInit = { method, headers, body: body === undefined ? undefined : JSON.stringify(body) };
    return handleApiRequest(new Request(`http://localhost${path}`, init), store, { secret: SECRET, limits });
  };

  it('stops sign-in attempts from one address, with a message and Retry-After', async () => {
    const wrong = { email: 'admin@inventory.com', password: 'faux' };
    expect((await call('POST', '/api/auth/login', { body: wrong })).status).toBe(401);
    expect((await call('POST', '/api/auth/login', { body: wrong })).status).toBe(401);

    // Even the right password is refused until the window ends.
    const blocked = await call('POST', '/api/auth/login', {
      body: { email: 'admin@inventory.com', password: 'admin123' },
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('600');
    expect(((await blocked.json()) as { error: string }).error).toMatch(
      /^Trop de tentatives de connexion\. Réessayez dans 10\u00A0min\.$/,
    );

    // Sign-up counts too; another address is not affected.
    expect(
      (await call('POST', '/api/auth/signup', { body: { username: 'x', email: 'x@y.ma', password: 'secret1' } }))
        .status,
    ).toBe(429);
    expect((await call('POST', '/api/auth/login', { body: wrong, from: '198.51.100.2' })).status).toBe(401);
  });

  it('does not count /api/auth/me', async () => {
    for (let i = 0; i < 3; i += 1) expect((await call('GET', '/api/auth/me', { token: ADMIN })).status).toBe(200);
  });

  it('limits changes per account, not reads', async () => {
    const product = { name: 'Écran', quantity: 1 };
    expect((await call('POST', '/api/products', { token: ADMIN, body: product })).status).toBe(201);
    expect((await call('PATCH', '/api/products/1', { token: ADMIN, body: { quantity: 4 } })).status).toBe(200);

    const blocked = await call('DELETE', '/api/products/1', { token: ADMIN });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('Retry-After')).toBe('60');
    expect((await store.list('products')).some((item) => item.id === '1')).toBe(true);

    expect((await call('GET', '/api/products', { token: ADMIN })).status).toBe(200);
    expect((await call('DELETE', '/api/products/1', { token: OTHER_ADMIN })).status).toBe(200);
  });

  it('does not count refused changes (no token, wrong role)', async () => {
    const user = createToken({ id: '2', role: 'user' }, SECRET);
    for (let i = 0; i < 3; i += 1) {
      expect((await call('POST', '/api/products', { body: {} })).status).toBe(401);
      expect((await call('DELETE', '/api/products/1', { token: user })).status).toBe(403);
    }
    expect((await call('PATCH', '/api/products/1', { token: ADMIN, body: { quantity: 2 } })).status).toBe(200);
  });
});
