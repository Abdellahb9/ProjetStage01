import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Redis } from '@upstash/redis';

/** One record of a collection, as stored by json-server: any JSON object with an id. */
export type Item = { id: string | number; [key: string]: unknown };

/**
 * Storage for the REST API. Each collection (products, suppliers, ...) is one
 * JSON array, like json-server's db.json, so the API keeps json-server's behavior.
 */
export interface CollectionStore {
  /** false when no database is configured: the API then serves db.json read-only. */
  readonly writable: boolean;
  list(collection: string): Promise<Item[]>;
  /**
   * Atomically replaces a collection with `change(current)`. If another request
   * changed it in the meantime, `change` runs again on the fresh data.
   * Return null from `change` to leave the collection unchanged.
   */
  update(collection: string, change: (items: Item[]) => Item[] | null): Promise<void>;
}

/** The minimal key-value operations the store needs; Redis in production, a Map in tests. */
export interface KeyValueClient {
  get(key: string): Promise<string | null>;
  /** Sets the key only if it does not exist yet. Returns true when it was set. */
  setIfAbsent(key: string, value: string): Promise<boolean>;
  /** Sets the key only if its current value equals `expected`. Returns true when it was set. */
  compareAndSet(key: string, expected: string, next: string): Promise<boolean>;
}

export class ConflictError extends Error {}

/** Keeps the keys in memory: for tests and the local API server (data is reset on restart). */
export class MemoryClient implements KeyValueClient {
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

const MAX_ATTEMPTS = 5;

/** Keeps each collection as a JSON string under `inv:<collection>`, seeded from db.json on first use. */
export class KeyValueStore implements CollectionStore {
  readonly writable = true;
  private readonly client: KeyValueClient;
  private readonly seed: () => Record<string, Item[]>;

  constructor(client: KeyValueClient, seed: () => Record<string, Item[]>) {
    this.client = client;
    this.seed = seed;
  }

  private key(collection: string) {
    return `inv:${collection}`;
  }

  private async read(collection: string): Promise<string> {
    const key = this.key(collection);
    const stored = await this.client.get(key);
    if (stored !== null) return stored;
    // First use of this collection: copy it from db.json. If two requests race,
    // only one write wins and both then read the same value.
    const initial = JSON.stringify(this.seed()[collection] ?? []);
    await this.client.setIfAbsent(key, initial);
    return (await this.client.get(key)) ?? initial;
  }

  async list(collection: string): Promise<Item[]> {
    return JSON.parse(await this.read(collection)) as Item[];
  }

  async update(collection: string, change: (items: Item[]) => Item[] | null): Promise<void> {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const current = await this.read(collection);
      const next = change(JSON.parse(current) as Item[]);
      if (next === null) return;
      if (await this.client.compareAndSet(this.key(collection), current, JSON.stringify(next))) return;
    }
    throw new ConflictError(`Too many concurrent changes to ${collection}, please retry`);
  }
}

/** Used when no database is configured: serves db.json, refuses writes. */
export class ReadOnlySeedStore implements CollectionStore {
  readonly writable = false;
  private readonly seed: () => Record<string, Item[]>;

  constructor(seed: () => Record<string, Item[]>) {
    this.seed = seed;
  }

  async list(collection: string): Promise<Item[]> {
    return structuredClone(this.seed()[collection] ?? []);
  }

  async update(): Promise<void> {
    throw new Error('Read-only store');
  }
}

// Compare-and-set as one atomic Redis operation.
const COMPARE_AND_SET = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  redis.call('SET', KEYS[1], ARGV[2])
  return 1
end
return 0`;

export function redisClient(redis: Redis): KeyValueClient {
  return {
    get: (key) => redis.get<string>(key),
    setIfAbsent: async (key, value) => (await redis.set(key, value, { nx: true })) === 'OK',
    compareAndSet: async (key, expected, next) =>
      Number(await redis.eval(COMPARE_AND_SET, [key], [expected, next])) === 1,
  };
}

let seedCache: Record<string, Item[]> | undefined;

/** Initial data: the repository's db.json (bundled with the functions via vercel.json includeFiles). */
export function loadSeed(): Record<string, Item[]> {
  seedCache ??= JSON.parse(readFileSync(join(process.cwd(), 'db.json'), 'utf8')) as Record<string, Item[]>;
  return seedCache;
}

/**
 * Upstash Redis REST credentials, or null when Redis is not connected. The
 * Vercel Marketplace integration adds KV_REST_API_URL / KV_REST_API_TOKEN.
 */
export function redisCredentials(env: NodeJS.ProcessEnv = process.env): { url: string; token: string } | null {
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

let storeCache: CollectionStore | undefined;

/** Upstash Redis when it is connected, otherwise read-only db.json. */
export function getStore(env: NodeJS.ProcessEnv = process.env): CollectionStore {
  if (storeCache) return storeCache;
  const credentials = redisCredentials(env);
  storeCache = credentials
    ? new KeyValueStore(
        // automaticDeserialization off: values must stay exact strings for compare-and-set.
        redisClient(new Redis({ ...credentials, automaticDeserialization: false })),
        loadSeed,
      )
    : new ReadOnlySeedStore(loadSeed);
  return storeCache;
}
