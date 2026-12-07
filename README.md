# Inventory Management System

A modern, responsive inventory management application built with React, TypeScript, and Material-UI.

## Features

### 🎯 Dashboard
- **Statistics Overview**: Total products, suppliers, inventory value, and low stock alerts
- **Recent Products**: Latest added products with quick access
- **Top Suppliers**: Highest-rated suppiliers based on ratings
- **Real-time Data**: Live updates from the backend

### 📦 Products Management
- **CRUD Operations**: Create, read, update, and delete products
- **Advanced Search**: Search by name or description
- **Category Filtering**: Filter products by category
- **Data Grid**: Sortable and paginated data table
- **Form Validation**: Input validation and error handling

### 👥 Suppliers Management
- **Supplier Profiles**: Complete supplier information management
- **Rating System**: 5-star rating system for suppliers
- **Product Association**: Track products per supplier
- **Smart Deletion**: Prevents deletion of suppliers with associated products

### 🎨 User Interface
- **Material-UI Design**: Modern, consistent design system
- **Responsive Layout**: Works on desktop, tablet, and mobile
- **Dark/Light Theme**: Customizable theme support
- **Navigation**: Sidebar navigation with active state indicators

## Technology Stack

- **Frontend**: React 19 + TypeScript
- **UI Framework**: Material-UI (MUI) v7
- **Routing**: React Router DOM v7
- **Build Tool**: Vite
- **Backend**: JSON Server locally; on Vercel, Vercel Functions (`api/`) with Upstash Redis
- **Styling**: Emotion (CSS-in-JS)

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

3. **Start the mock API server**
   ```bash
   npm run server
   ```
   json-server writes every change into `db.json`, which is also the initial data
   on Vercel. Revert it with `git checkout db.json` if you don't want to keep test edits.

4. **Start the development server** (in a separate terminal)
   ```bash
   npm run dev
   ```

5. **Open your browser**
   - Frontend: http://localhost:5173
   - API: http://localhost:5173/api/products (Vite forwards `/api` to json-server on port 3001)

### Demo accounts

Sign-in is a client-side demo, not real authentication:

| Role  | Email               | Password |
|-------|---------------------|----------|
| Admin | admin@inventory.com | admin123 |
| User  | user@inventory.com  | user123  |

These accounts are part of the JavaScript bundle and the session lives in
`localStorage`, so anyone can read them or make themselves admin. Accounts made
with "Sign up" are kept in memory only: they are gone after a page reload.

## Available Scripts

- `npm run dev` - Start development server
- `npm run server` - Start JSON Server (mock API)
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm test` - Run the Jest tests (frontend helpers and the API)
- `npm run type-check` - Type-check the app, the API and the config files

## Environment Variables

See `.env.example`. None are needed for local development.

| Variable | Where | Purpose |
|----------|-------|---------|
| `VITE_API_BASE_URL` | Build (frontend) | Optional. API base URL; defaults to `/api` (same origin). |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Vercel Functions | Upstash Redis REST credentials. Set automatically when Upstash for Redis is connected to the Vercel project. `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work. |

## Deploying to Vercel

The frontend is a static Vite build. The API is the two functions in `api/`
(`server/rest.ts` copies json-server's REST behavior), so the app calls `/api/...`
on its own domain. `vercel.json` sends every other path to `index.html` so that
deep links such as `/app/products` work on refresh.

Vercel has no persistent disk, so the data lives in **Upstash Redis**:

1. `npx vercel login`, then `npx vercel` in the project folder to link it and make a preview deployment.
2. In the Vercel dashboard, open the project → **Storage** → **Upstash for Redis** (Marketplace),
   create a database and connect it to the project (Production and Preview).
   This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. Redeploy (`npx vercel`, then `npx vercel --prod` when it looks right).

On first use, each collection is copied from `db.json` into Redis (keys `inv:products`,
`inv:suppliers`, ...). After that, Redis is the source of truth; to start over, delete
those keys in the Upstash console. Without Redis, the API still serves `db.json`
but answers changes with `503`.

**Security note:** the API has no authentication. Anyone who knows the URL can read
and change the data. Don't store real or personal data in this deployment without
adding server-side authentication first.

## Project Structure

```
src/
├── components/          # Reusable UI components
├── pages/              # Page components
│   ├── Dashboard.tsx   # Dashboard with statistics
│   ├── Products.tsx    # Products management
│   └── Suppliers.tsx   # Suppliers management
├── utils/              # Utility functions
│   └── api.ts         # API client and interfaces
├── Layout.tsx          # Main layout with navigation
├── App.tsx            # App routing
├── main.tsx           # App entry point
├── theme.ts           # Material-UI theme configuration
└── index.css          # Global styles
```

## API Endpoints

The app calls these under `/api` (json-server locally through the Vite proxy,
Vercel Functions in production):

- `GET /products` - Get all products
- `POST /products` - Create a new product
- `PUT /products/:id` - Update a product
- `DELETE /products/:id` - Delete a product

- `GET /suppliers` - Get all suppliers
- `POST /suppliers` - Create a new supplier
- `PUT /suppliers/:id` - Update a supplier
- `PATCH /suppliers/:id` - Update some fields (used for `productsCount`)
- `DELETE /suppliers/:id` - Delete a supplier

- `GET /categories` - Get all categories
- `GET/POST /orders`, `PUT/DELETE /orders/:id` - Orders
- `GET/POST /inventoryMovements` - Stock movements

Deleting a record sets the matching `<name>Id` field (for example `supplierId`)
to `null` in the other collections, as json-server does.

## Data Models

### Product
```typescript
interface Product {
  id: string;
  name: string;
  quantity: number;
  price: number;
  category: string;
  supplierId: string;
  description: string;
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
  rating: number;
  productsCount: number;
}
```

## Features in Detail

### Dashboard Analytics
- **Inventory Overview**: Real-time statistics about your inventory
- **Low Stock Alerts**: Products with quantity below 20
- **Value Calculation**: Total inventory value in euros
- **Performance Metrics**: Supplier ratings and product counts

### Advanced Search & Filtering
- **Text Search**: Search across product names and descriptions
- **Category Filtering**: Filter products by category
- **Real-time Results**: Instant search results as you type

### Data Management
- **Bulk Operations**: Efficient handling of large datasets
- **Pagination**: Navigate through large product/supplier lists
- **Sorting**: Sort by any column for better data analysis
- **Export Ready**: Data grid ready for export functionality

### Responsive Design
- **Mobile First**: Optimized for mobile devices
- **Adaptive Layout**: Automatically adjusts to screen size
- **Touch Friendly**: Optimized for touch interactions
- **Progressive Web App**: Can be installed on mobile devices

## Customization

### Theme Configuration
The application uses a custom Material-UI theme defined in `src/theme.ts`. You can customize:

- Color palette (primary, secondary, background)
- Typography (fonts, sizes, weights)
- Component styles (buttons, cards, inputs)

### Adding New Features
1. Create new page components in `src/pages/`
2. Add routing in `src/App.tsx`
3. Update navigation in `src/Layout.tsx`
4. Add API endpoints in `src/utils/api.ts`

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
