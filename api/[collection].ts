// Vercel Function for /api/:collection (list, create). See server/rest.ts.
import { getRateLimits } from '../server/rateLimit.js';
import { handleApiRequest } from '../server/rest.js';
import { getStore } from '../server/store.js';

// Created once per instance, so in-memory limits (no Redis) carry across requests.
const limits = getRateLimits();

const handler = (request: Request) => handleApiRequest(request, getStore(), { limits });

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
