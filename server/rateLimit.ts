import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { redisCredentials } from './store.js';

/**
 * How often one visitor may try to sign in, and how often one account may
 * change data. With Upstash Redis the counts are shared by every function
 * instance. Without it (local server, tests, a deployment before Redis is
 * connected) each instance counts in memory, which still slows a script down.
 */

export interface LimitResult {
  success: boolean;
  /** When the caller may try again, in milliseconds since 1970. */
  reset: number;
}

export interface RateLimit {
  limit(key: string): Promise<LimitResult>;
}

export interface RateLimits {
  /** Sign-in and sign-up attempts, per client address. */
  signIn: RateLimit;
  /** Creates, changes and deletes, per signed-in account. */
  write: RateLimit;
}

/** 20 attempts per 10 minutes: enough for a class or an office behind one address. */
export const SIGN_IN_LIMIT = { max: 20, windowSeconds: 10 * 60 } as const;
/** 60 changes per minute: far above what a person does by hand. */
export const WRITE_LIMIT = { max: 60, windowSeconds: 60 } as const;

/** Fixed-window counter kept in this process. */
export function memoryRateLimit(max: number, windowSeconds: number, now: () => number = Date.now): RateLimit {
  const windows = new Map<string, { count: number; reset: number }>();
  return {
    async limit(key) {
      const time = now();
      // Forget finished windows now and then, so the map cannot grow without end.
      if (windows.size > 10_000) {
        for (const [name, window] of windows) if (window.reset <= time) windows.delete(name);
      }
      let window = windows.get(key);
      if (!window || window.reset <= time) {
        window = { count: 0, reset: time + windowSeconds * 1000 };
        windows.set(key, window);
      }
      window.count += 1;
      return { success: window.count <= max, reset: window.reset };
    },
  };
}

/** Sliding-window counter in Upstash Redis, shared by every instance. */
function upstashRateLimit(redis: Redis, name: string, max: number, windowSeconds: number): RateLimit {
  const limiter = new Ratelimit({
    redis,
    prefix: `inv:ratelimit:${name}`,
    limiter: Ratelimit.slidingWindow(max, `${windowSeconds} s`),
  });
  return {
    async limit(key) {
      const { success, reset } = await limiter.limit(key);
      return { success, reset };
    },
  };
}

export function getRateLimits(env: NodeJS.ProcessEnv = process.env): RateLimits {
  const credentials = redisCredentials(env);
  if (credentials) {
    const redis = new Redis(credentials);
    return {
      signIn: upstashRateLimit(redis, 'signin', SIGN_IN_LIMIT.max, SIGN_IN_LIMIT.windowSeconds),
      write: upstashRateLimit(redis, 'write', WRITE_LIMIT.max, WRITE_LIMIT.windowSeconds),
    };
  }
  return {
    signIn: memoryRateLimit(SIGN_IN_LIMIT.max, SIGN_IN_LIMIT.windowSeconds),
    write: memoryRateLimit(WRITE_LIMIT.max, WRITE_LIMIT.windowSeconds),
  };
}

/**
 * The caller's address. Vercel sets x-forwarded-for itself (it replaces any
 * value the client sends), and server/dev.ts does the same locally.
 */
export function clientAddress(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/** Seconds until the caller may try again, for the Retry-After header (at least 1). */
export const retryAfterSeconds = (reset: number, now = Date.now()) => Math.max(1, Math.ceil((reset - now) / 1000));
