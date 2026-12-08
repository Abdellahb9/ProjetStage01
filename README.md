# HP Solutions – Inventory Management

Stock, supplier and order management for HP TECHNOLOGY, an IT integrator in Laâyoune.
Built with React 19, TypeScript and MUI. The interface is in French.

## Features

### Dashboard (Tableau de bord)

- Key figures: share of products above their reorder point, products to reorder, stock value, open orders
- Products to reorder, each with a stock gauge (quantity against its reorder point)
- Latest stock movements and recent orders; for admins, the best-rated suppliers
- Every row links to the matching page

### Products (Produits)

- Search by name, description or SKU; filter by category and by stock level (to reorder, out of stock)
- A stock gauge per product, with a reorder point per product (20 by default)
- Admins create, edit and delete products; deleting asks for confirmation

### Suppliers (Fournisseurs, admins only)

- Key figures, a table, and a side panel with each supplier's details and products
- Status (Actif, Surveillance, Suspendu), rating out of 5 and lead time
- Deleting a supplier asks for confirmation and says how many products lose their supplier

### Orders (Commandes)

- Users place orders (customer, supplier, delivery date, items with live totals) and see only their own
- Admins see every order and change its status in the order's side panel
- Search and status filter; the listed orders export to CSV (for Excel set to French)

### Stock movements (Mouvements) and Statistics (Statistiques)

- Every stock entry and exit, with search, a type filter and totals
- Charts for stock, orders and suppliers, each with a text summary and a table view

### Interface

- Light and dark themes; the system setting applies until you pick one
- Works from 375 px wide: the menu becomes a drawer and wide tables scroll inside their own box
- Keyboard and screen reader support: skip link, visible focus, labeled controls, errors next to their fields
- Filters, tabs and open panels are kept in the URL, so they survive a reload and can be shared

## Technology Stack

- **Frontend**: React 19 + TypeScript, built with Vite 7
- **UI**: MUI v7 (Emotion), IBM Plex Sans and IBM Plex Mono (`@fontsource`)
- **Data**: Redux Toolkit Query
- **Routing**: React Router v7, with one code chunk per page
- **Backend**: one REST handler (`server/`), run by Vercel Functions (`api/`) with Upstash Redis in production and by a small Node server locally; sign-in with scrypt password hashes and signed tokens
- **Tests**: Jest and Testing Library

## Getting Started

### Prerequisites

- Node.js 24 (any version Vite 7 supports works locally: 20.19+ or 22.12+)
- npm

### Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd pro01
   ```

2. **Install dependencies**

   ```bash
   npm ci
   ```

3. **Start the API server**

   ```bash
   npm run server
   ```

   It runs the same code as the Vercel Functions, on port 3001. Data starts from
   `db.json` and stays in memory: restarting the server resets it, and `db.json`
   (also the initial data on Vercel) never changes while you test.

4. **Start the development server** (in a separate terminal)

   ```bash
   npm run dev
   ```

5. **Open your browser**
   - Frontend: http://localhost:5173
   - API: http://localhost:5173/api/products (Vite forwards `/api` to the API server on port 3001; sign in first, every route needs a token)

### Demo accounts

| Role  | Email               | Password |
| ----- | ------------------- | -------- |
| Admin | admin@inventory.com | admin123 |
| User  | user@inventory.com  | user123  |

The passwords are public on purpose (the login page shows them), but the server
checks them: `db.json` stores only scrypt hashes, and the API gives a signed token
valid for 7 days. Accounts made with "Créer un compte" are stored by the API
(in Redis on Vercel) and always get the user role.

What each role can do, enforced by the API:

|                                                     | Admin | User                                    |
| --------------------------------------------------- | ----- | --------------------------------------- |
| Read products, suppliers, categories, movements     | yes   | yes                                     |
| Read orders                                         | all   | their own                               |
| Place an order                                      | yes   | yes, as themselves, status "En attente" |
| Change products, suppliers, movements, order status | yes   | no (403)                                |

## Available Scripts

- `npm run dev` - Start development server
- `npm run server` - Start the local API (port 3001, data in memory)
- `npm run build` - Build for production
- `npm run preview` (or `npm start`) - Serve the production build from `dist/`
- `npm run lint` - Run ESLint
- `npm run format` - Format every file with Prettier; `npm run format:check` only reports the files that need it
- `npm test` - Run the Jest tests (frontend helpers and the API)
- `npm run type-check` - Type-check the app, the API and the config files

On every push and pull request, GitHub Actions (`.github/workflows/ci.yml`) runs the lint, the format check, the type check, the tests and the build.

## Environment Variables

See `.env.example`. None are needed for local development.

| Variable                               | Where            | Purpose                                                                                                                                                                       |
| -------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_SECRET`                          | Vercel Functions | **Required on Vercel.** Random string of at least 32 characters that signs the sign-in tokens. Without it the API answers `503`. Locally, a development key is used.          |
| `SITE_URL`                             | Build            | Optional. Address used in the link-preview tags, `robots.txt` and `sitemap.xml`. On Vercel the production address is used by default.                                         |
| `VITE_API_BASE_URL`                    | Build (frontend) | Optional. API base URL; defaults to `/api` (same origin).                                                                                                                     |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Vercel Functions | Upstash Redis REST credentials. Set automatically when Upstash for Redis is connected to the Vercel project. `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work. |

## Deploying to Vercel

The frontend is a static Vite build. The API is the two functions in `api/`
(`server/rest.ts` copies json-server's REST behavior), so the app calls `/api/...`
on its own domain. `vercel.json` sends every other path to `index.html` so that
deep links such as `/app/products` work on refresh.

Vercel has no persistent disk, so the data lives in **Upstash Redis**:

1. `npx vercel login`, then `npx vercel` in the project folder to link it and make a preview deployment.
2. Add the token key for Production and Preview: `npx vercel env add AUTH_SECRET`, with a value from
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
3. In the Vercel dashboard, open the project → **Storage** → **Upstash for Redis** (Marketplace),
   create a database and connect it to the project (Production and Preview).
   This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
4. Redeploy (`npx vercel`, then `npx vercel --prod` when it looks right).

On first use, each collection is copied from `db.json` into Redis (keys `inv:products`,
`inv:suppliers`, `inv:users`, ...). After that, Redis is the source of truth; to start over, delete
those keys in the Upstash console. Without Redis, the API still serves `db.json`
but answers changes with `503`.

**Security note:** every API route needs a signed token, and changes other than
placing an order need the admin role. Anyone can still create a user account and
the demo passwords are public, so treat a public deployment as a demo: don't
store real customer data in it. Sign-in attempts and changes are rate-limited
(see [API Endpoints](#api-endpoints)).

## Project Structure

```
src/
├── components/
│   ├── ui/               # Shared pieces: page header, stat card, stock gauge, status chip, dialogs…
│   ├── charts/           # Column and bar charts, with their table view
│   ├── statistics/       # The three tabs of the statistics page
│   ├── *FormDialog.tsx   # Product, supplier and order forms
│   ├── *Sheet.tsx        # Order and supplier detail panels
│   └── *Table.tsx        # Product and order lists
├── pages/                # One file per route (Landing, Login, Dashboard, Products, Orders…)
├── store/api.ts          # RTK Query endpoints
├── contexts/             # Authentication
├── utils/                # API types, fr-FR formatting, validation, CSV, statistics
├── AppShell.tsx          # Signed-in part: data store and notifications around Layout
├── Layout.tsx            # App shell: menu, top bar, skip link
├── App.tsx               # Providers and routes
├── lazyPages.ts          # One chunk per page, loaded on first visit
├── preloadPage.ts        # Starts the first page's download early
├── main.tsx              # Entry point and fonts
└── theme.ts              # Colors, type and component defaults (light and dark)

api/                      # Vercel Functions; both call server/rest.ts
server/
├── rest.ts               # REST handler: routes, roles, rate limits
├── auth.ts               # Password hashes (scrypt), signed tokens, sign-in and sign-up
├── rateLimit.ts          # Sign-in and change limits (Upstash Redis, or in memory)
├── store.ts              # Data in Upstash Redis, first copied from db.json
└── dev.ts                # Local API server (npm run server)
```

## API Endpoints

The app calls these under `/api` (the local API server through the Vite proxy,
Vercel Functions in production). Every route except sign-in needs
`Authorization: Bearer <token>`.

- `POST /auth/login` - Sign in with `{ email, password }`; returns `{ user, token }`
- `POST /auth/signup` - Create a user account with `{ username, email, password }`
- `GET /auth/me` - The signed-in user

- `GET /products` - Get all products
- `POST /products` - Create a new product
- `PUT /products/:id` - Update a product
- `DELETE /products/:id` - Delete a product

- `GET /suppliers` - Get all suppliers
- `POST /suppliers` - Create a new supplier
- `PUT /suppliers/:id` - Update a supplier
- `PATCH /suppliers/:id` - Update some fields
- `DELETE /suppliers/:id` - Delete a supplier

- `GET /categories` - Get all categories
- `GET/POST /orders`, `PATCH/PUT/DELETE /orders/:id` - Orders
- `GET/POST /inventoryMovements` - Stock movements

Deleting a record sets the matching `<name>Id` field (for example `supplierId`)
to `null` in the other collections, as json-server does.

Rate limits answer `429 Too Many Requests` with a `Retry-After` header:

| What                         | Limit             | Counted per       |
| ---------------------------- | ----------------- | ----------------- |
| Sign-in and sign-up attempts | 20 per 10 minutes | client address    |
| Creates, changes and deletes | 60 per minute     | signed-in account |

With Upstash Redis connected the counts are shared by every function instance.
Without it (local server, or a deployment before Redis is added) each instance
counts on its own.

## Data Models

### Product

```typescript
interface Product {
  id: string;
  name: string;
  quantity: number;
  price: number;
  category: string;
  supplierId: string | null;
  description: string;
  reorderPoint: number; // "to reorder" at or below this quantity
}
```

### Supplier

```typescript
interface Supplier {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  rating: number; // out of 5
  productsCount: number;
  leadTime: number; // days
  status: 'Actif' | 'Surveillance' | 'Suspendu';
}
```

The full types, including orders and stock movements, are in `src/utils/api.ts`.

## Customization

### Theme

Colors, type and component defaults for both themes are in `src/theme.ts`.
Text colors keep at least 4.5:1 contrast: check any new color against both backgrounds.

### Adding a page

1. Create the page in `src/pages/`, starting with a `PageHeader`
2. Add its route in `src/App.tsx`
3. Add it to the menu in `src/Layout.tsx`
4. Add its endpoints in `src/store/api.ts`

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support or questions, please open an issue in the repository.
