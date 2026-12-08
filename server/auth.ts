import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { CollectionStore, Item } from './store.js';

/**
 * Sign-in for the API: accounts live in the `users` collection with scrypt
 * password hashes, and a signed token (HMAC-SHA256) proves who is calling.
 *
 *   POST /api/auth/login    { email, password }            -> { user, token }
 *   POST /api/auth/signup   { username, email, password }  -> { user, token } (role "user")
 *   GET  /api/auth/me       Authorization: Bearer <token>  -> user
 */

export type Role = 'admin' | 'user';

/** Who is calling, as proven by the token. */
export interface Caller {
  id: string;
  role: Role;
}

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: Role;
  createdAt: string;
}

/** Tokens are valid for 7 days. */
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;
const MIN_SECRET_LENGTH = 32;
/** Same rule as the sign-up form (src/utils/validation.ts). */
export const MIN_PASSWORD_LENGTH = 6;
const MAX_FIELD_LENGTH = 200;

/** Used only outside Vercel, so `npm run server` works without setup. Never in production. */
const LOCAL_DEV_SECRET = 'local-development-secret-not-for-production-use';

/**
 * The key that signs tokens: AUTH_SECRET (at least 32 characters). Outside
 * Vercel a fixed development key is used when it is missing; on Vercel, a
 * missing key returns null and the API refuses to work rather than run unsafe.
 */
export function getAuthSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const secret = env.AUTH_SECRET?.trim();
  if (secret && secret.length >= MIN_SECRET_LENGTH) return secret;
  if (secret) return null;
  return env.VERCEL ? null : LOCAL_DEV_SECRET;
}

// --- Passwords ---------------------------------------------------------------

const SCRYPT = { N: 16384, r: 8, p: 1, keyLength: 64 } as const;

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, SCRYPT.keyLength, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** Returns "scrypt$<salt>$<hash>", both base64url. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt);
  return `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64url'));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// A hash of a random password, checked when the e-mail is unknown so that the
// answer takes as long as for a wrong password (no hint about which accounts exist).
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString('hex')));

// --- Tokens ------------------------------------------------------------------

interface TokenPayload {
  sub: string;
  role: Role;
  /** Expiry, in seconds since 1970. */
  exp: number;
}

const sign = (data: string, secret: string) => createHmac('sha256', secret).update(data).digest('base64url');

export function createToken(caller: Caller, secret: string, now = Date.now()): string {
  const payload: TokenPayload = { sub: caller.id, role: caller.role, exp: Math.floor(now / 1000) + TOKEN_TTL_SECONDS };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${data}.${sign(data, secret)}`;
}

/** The caller a token was made for, or null if it is malformed, forged or expired. */
export function verifyToken(token: string, secret: string, now = Date.now()): Caller | null {
  const [data, signature, extra] = token.split('.');
  if (!data || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(data, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as Partial<TokenPayload>;
    if (typeof payload.sub !== 'string' || (payload.role !== 'admin' && payload.role !== 'user')) return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 <= now) return null;
    return { id: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

/** Reads "Authorization: Bearer <token>" and checks it. */
export function callerFrom(request: Request, secret: string): Caller | null {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match ? verifyToken(match[1], secret) : null;
}

// --- Accounts ----------------------------------------------------------------

const normalize = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const sameText = (a: unknown, b: string) => normalize(a).toLowerCase() === b.toLowerCase();

export function toPublicUser(user: Item): PublicUser {
  return {
    id: String(user.id),
    username: String(user.username ?? ''),
    email: String(user.email ?? ''),
    role: user.role === 'admin' ? 'admin' : 'user',
    createdAt: String(user.createdAt ?? ''),
  };
}

/** Thrown with a message meant for the person signing in (French, shown as is). */
export class AuthError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function login(store: CollectionStore, email: unknown, password: unknown): Promise<PublicUser> {
  const address = normalize(email);
  const users = await store.list('users');
  const user = users.find((candidate) => sameText(candidate.email, address));
  const stored = typeof user?.passwordHash === 'string' ? user.passwordHash : await getDummyHash();
  const valid = await verifyPassword(typeof password === 'string' ? password : '', stored);
  if (!user || !valid) throw new AuthError(401, 'E-mail ou mot de passe incorrect.');
  return toPublicUser(user);
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signup(
  store: CollectionStore,
  fields: { username: unknown; email: unknown; password: unknown },
  newId: (items: Item[]) => string,
): Promise<PublicUser> {
  const username = normalize(fields.username);
  const email = normalize(fields.email).toLowerCase();
  const password = typeof fields.password === 'string' ? fields.password : '';

  if (!username || username.length > MAX_FIELD_LENGTH) throw new AuthError(400, 'Choisissez un nom d’utilisateur.');
  if (!EMAIL_PATTERN.test(email) || email.length > MAX_FIELD_LENGTH)
    throw new AuthError(400, 'Cette adresse e-mail n’est pas valide.');
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_FIELD_LENGTH) {
    throw new AuthError(400, `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH}\u00A0caractères.`);
  }
  if (!store.writable) {
    throw new AuthError(503, 'La création de compte n’est pas disponible sur cette version de démonstration.');
  }

  const passwordHash = await hashPassword(password);
  let created: Item | undefined;
  await store.update('users', (users) => {
    if (users.some((user) => sameText(user.email, email)))
      throw new AuthError(409, 'Un compte existe déjà avec cet e-mail.');
    if (users.some((user) => sameText(user.username, username)))
      throw new AuthError(409, 'Ce nom d’utilisateur est déjà pris.');
    created = { id: newId(users), username, email, role: 'user', createdAt: new Date().toISOString(), passwordHash };
    return [...users, created];
  });
  return toPublicUser(created!);
}

export async function findUser(store: CollectionStore, id: string): Promise<PublicUser | null> {
  const user = (await store.list('users')).find((candidate) => String(candidate.id) === id);
  return user ? toPublicUser(user) : null;
}
