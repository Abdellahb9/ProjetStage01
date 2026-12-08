// Local API for development (`npm run server`, port 3001): the same handler as the
// Vercel Functions in api/, so sign-in and permissions behave exactly as deployed.
// Data starts from db.json and lives in memory: restarting the server resets it,
// and db.json (the production seed) is never changed by local testing.
import { createServer } from 'node:http';
import { getAuthSecret } from './auth.js';
import { getRateLimits } from './rateLimit.js';
import { handleApiRequest } from './rest.js';
import { KeyValueStore, MemoryClient, getStore, loadSeed, redisCredentials } from './store.js';

const PORT = Number(process.env.API_PORT ?? 3001);
const hasRedis = redisCredentials() !== null;
const store = hasRedis ? getStore() : new KeyValueStore(new MemoryClient(), loadSeed);
const secret = getAuthSecret();
const limits = getRateLimits();

const server = createServer(async (req, res) => {
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
    }
    // Like Vercel: the address is the one the connection comes from, never what the client claims.
    headers.set('x-forwarded-for', req.socket.remoteAddress ?? 'unknown');
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && chunks.length > 0;
    const request = new Request(`http://localhost:${PORT}${req.url ?? '/'}`, {
      method: req.method,
      headers,
      body: hasBody ? Buffer.concat(chunks) : undefined,
    });
    const response = await handleApiRequest(request, store, { secret, limits });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (caught) {
    console.error('[api] local server error:', caught);
    res.writeHead(500, { 'Content-Type': 'application/json' }).end('{"error":"Internal server error"}');
  }
});

server.listen(PORT, () => {
  console.log(`API on http://localhost:${PORT}/api (${hasRedis ? 'Upstash Redis' : 'in memory, from db.json'})`);
  if (!process.env.AUTH_SECRET) console.log('Tokens are signed with the development key (AUTH_SECRET is not set).');
});
