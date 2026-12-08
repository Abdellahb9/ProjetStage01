/**
 * Base URL of the REST API, without a trailing slash.
 *
 * Defaults to the same-origin `/api`: Vercel Functions in production, and the
 * Vite dev/preview proxy to the local API (npm run server, port 3001). Set
 * VITE_API_BASE_URL at build time to use an API hosted elsewhere.
 */
export const API_BASE_URL: string = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
