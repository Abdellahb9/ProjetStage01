// Vercel Function for /api/:collection/:id (read, replace, merge, delete). See server/rest.ts.
import { handleApiRequest } from '../../server/rest.js';
import { getStore } from '../../server/store.js';

const handler = (request: Request) => handleApiRequest(request, getStore());

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
