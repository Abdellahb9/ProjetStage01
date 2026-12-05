# Project audit: HP Solutions inventory app

- **Date:** 2026-12-05
- **Branch:** `fix-and-deploy`
- **Scope:** analysis only. No application code was changed in this step.

## 1. What the project is

| Item | Finding |
|---|---|
| App | Inventory management: dashboard, products, suppliers, purchase orders, stock movements, statistics, login and signup. The UI is mixed French and English, branded "HP Solutions". |
| Language | TypeScript 5.8 (strict, `verbatimModuleSyntax`) |
| Framework | React 19.1 + Vite 7.1 (single-page app, client-side routing with React Router 7 `BrowserRouter`) |
| UI | MUI 7 (Emotion) plus a little Tailwind 4, framer-motion, and three.js (starfield background on Landing and Login) |
| State/data | Redux Toolkit + RTK Query (`src/store/api.ts`) **and** a separate `fetch` client (`src/utils/api.ts`). Both are in use. |
| Backend | **No real backend.** `json-server` serves `db.json` on `http://localhost:3001` (`npm run server`). It reads and writes `db.json` on disk. |
| Auth | **Mock, client-side only** (`src/utils/auth.ts`): two hardcoded users, and a fake token kept in `localStorage`. |
| Database | `db.json`, a flat JSON file. No SQLite and no real database. |
| Package manager | npm (lockfile v3) |
| Node | No `engines` field. Vite 7 needs Node ≥ 20.19 or ≥ 22.12. The local machine has Node 24.3 and npm 11.4. |
| Build | `npm run build` = `tsc -b && vite build` → `dist/` |
| Tests | Jest 29 + ts-jest + Testing Library. 1 test file. |
| Lint | ESLint 9 flat config (typescript-eslint, react-hooks, react-refresh) |

## 2. Results of the clean install and checks

| Command | Result |
|---|---|
| `npm ci` (clean) | ❌ **Fails: `ERESOLVE`.** `@testing-library/react@15.0.7` requires React/`@types/react` 18, but the project uses React 19. Vercel's install fails the same way. |
| `npm ci --legacy-peer-deps` | ✅ Installs (used **only** to keep auditing). 725 packages. Deprecation warnings: `inflight`, `glob@7`, `abab`, `domexception` (all from Jest 29). |
| `npm run build` | ❌ **Fails: 90 TypeScript errors** (`tsc -b`). |
| `vite build` alone (bundler step only) | ✅ Builds once the type-check is skipped. Main chunk is 894 kB (250 kB gzipped). Warning: browserslist data is 16 months old. |
| `npm run lint` | ❌ **28 errors**, 0 warnings |
| `npm run type-check` | ⚠️ "Passes", but it checks **nothing**: the root `tsconfig.json` has `"files": []`, so `tsc --noEmit` has no input. This script hid the 90 errors. |
| `npx jest` | ❌ The only test suite fails to compile (`VirtualizedDataGrid.test.tsx`, which tests unused code; see M-4). 0 tests ran. |
| `npm audit` | ❌ **44 vulnerabilities: 3 critical, 15 high, 24 moderate, 2 low.** Only 5 are in production dependencies (2 high, 3 moderate). |
| Case-sensitive imports | ✅ All relative imports match the exact filename case (checked with a script). |

### TypeScript errors by file (90 in total)

| File | Count | Cause |
|---|---|---|
| `src/pages/Statistics.tsx` | 28 | MUI v7 `Grid` no longer has `item`/`xs`/`md` props (24). Unused `useMemo`, `theme`, `movements`, `event` (4). |
| `src/store/api.ts` | 16 | Unused `result`/`error` callback parameters |
| `src/pages/OptimizedProducts.tsx` | 13 | Old `Grid` API, missing `Card`/`CardContent` imports, string/number mismatches *(unused file)* |
| `src/pages/OptimizedDashboard.tsx` | 7 | Old `Grid` API, unused import *(unused file)* |
| `src/pages/Signup.tsx` | 5 | Old `Grid` API |
| `src/pages/Products.tsx` | 5 | `supplierId` handled as a string while typed as a number |
| `src/pages/Orders.tsx` | 3 | String/number ID comparisons, and the order payload has customer fields that are not in `OrderData` |
| `src/components/ErrorBoundary.tsx` | 3 | `ErrorInfo`/`ReactNode` need `import type`; unused `React` |
| `ProtectedRoute.tsx`, `AuthContext.tsx`, `ChartThemeProvider.tsx`, `store/hooks.ts` | 1 each | `ReactNode`/`TypedUseSelectorHook` need `import type` |
| `src/components/StarfieldBackground.tsx` | 1 | `three` has no type definitions (`@types/three` missing) |
| `src/components/VirtualizedDataGrid.tsx` | 1 | `FixedSizeList` was removed in react-window v2 *(unused file)* |
| `src/theme.ts` | 1 | `textTransform: 'none'` is inferred as `string` |
| `src/pages/Suppliers.tsx` | 1 | The status type says `'Inactif'`, but the options and model use `'Suspendu'` |
| `src/hooks/usePerformanceMonitor.ts`, `src/store/selectors.ts` | 1 each | Unused variable or import *(unused files)* |

### Lint errors (28)

| File | Errors |
|---|---|
| `src/pages/Orders.tsx` | 6 (5 × `any`, 1 unused `e`) |
| `src/pages/Products.tsx` | 3 (2 unused `error`, 1 `any`) |
| `src/pages/Statistics.tsx` | 3 unused variables |
| `src/pages/Suppliers.tsx` | 3 unused `e` |
| `src/utils/auth.ts` | 3 unused destructured `password` |
| `src/contexts/AuthContext.tsx` | 3 (2 useless try/catch, 1 react-refresh export) |
| `src/pages/OptimizedProducts.tsx` | 2 *(unused file)* |
| `ChartThemeProvider.tsx`, `usePerformanceMonitor.ts`*, `OptimizedDashboard.tsx`*, `setupTests.ts` (namespace), `store/selectors.ts`* | 1 each (* = unused file) |

---

## 3. Findings

Items marked **🔺 MAJOR** need a major version upgrade, and items marked **🔶 BIG** need a large change or a decision from you.

### 🔴 Critical: install, build or deployment is impossible

**C-1. A clean install fails (`ERESOLVE`).**
- Files: `package.json`, `package-lock.json`
- Problem: `@testing-library/react@15` only supports React 18.
- Fix: upgrade to `@testing-library/react@16` and add the `@testing-library/dom` peer. **🔺 MAJOR**, but dev/test only, with no effect on the app.

**C-2. The build fails with 90 TypeScript errors.**
- Files: see the table above.
- Fix:
  - Use `import type` for type-only imports.
  - Prefix unused callback parameters with `_` or remove them.
  - Migrate `Grid` to the v7 API (`size={{ xs: 12, md: 6 }}`).
  - Add `@types/three` (dev).
  - Type the theme's `textTransform` as a literal.
  - Fix the ID and status types (see H-3 and L-3).
  - Delete the unused files rather than repair them (M-4).
- No `any` or `@ts-ignore` is planned.

**C-3. The backend URL is hardcoded to `http://localhost:3001`.**
- Files: `src/utils/api.ts:1`, `src/store/api.ts:4`. The URL ends up in the production JS bundle.
- Problem: on Vercel, every request would go to the visitor's own computer, so the app would load with no data.
- Fix: read one `VITE_API_BASE_URL` (or a same-origin `/api`) from a single `src/config.ts`, and add `.env.example`.

**C-4. json-server cannot run on Vercel.** **🔶 BIG / decision needed**
- Files: `package.json` (`server` script), `db.json`
- Problem: Vercel hosts static files and short-lived serverless functions. There is no long-running process and no writable persistent disk, so `db.json` writes would be lost. You need to choose a backend option (see section 4).

### 🟠 High

**H-1. Every page refresh logs you out.**
- File: `src/utils/auth.ts:113`
- Problem: the token `mock-jwt-token-<id>-<time>` is parsed with `split('-')[2]`, which gives `"token"`, not the id. So `getCurrentUser()` always returns `null`, and reloading any `/app/...` page sends you back to `/login`.
- Fix: read index `[3]` (one-line change).

**H-2. Page layout is broken by the MUI v7 `Grid` API change.**
- Files: `src/pages/Statistics.tsx`, `src/pages/Signup.tsx`
- Problem: MUI 7 silently ignores `item`/`xs`/`md`, so these grids lose their column widths.
- Fix: same as C-2 (`size` prop). The other pages already use `size`.

**H-3. IDs are strings in the data but numbers in the code.**
- Files: `db.json`, `src/utils/api.ts` (types, `calculateSupplierProductsCount`, `transformOrderData`), `src/pages/Products.tsx`, `src/pages/Orders.tsx`, `src/pages/Suppliers.tsx`
- Problem: json-server v1 creates string ids (`"1"`, `"33c1"`), but the types say `number` and the code compares with `===`. Effects:
  - Supplier product counts are always 0, so the code falls back to a value that is also wrong.
  - Order lines that need repair are dropped because their product is "not found".
  - Supplier names show "Unknown" or "—".
- Fix: add an `Id = string | number` type and one `sameId(a, b)` helper (compares with `String(a) === String(b)`), and use it at the roughly 8 comparison points. Behavior otherwise stays the same.

**H-4. The data API has no authentication.** **🔶 BIG if fully fixed**
- File: the backend (json-server)
- Problem: once the API is public, anyone can read, edit or delete all data by calling it directly. The admin/user roles exist only in the browser.
- Fix: for a demo, accept the risk and restrict who can open the site, for example with Vercel Deployment Protection. A real fix means server-side authentication, which is a big change (see section 4).

**H-5. Demo passwords are bundled in the client JS.**
- File: `src/utils/auth.ts:27-44`
- Problem: `admin@inventory.com` / `admin123` and `user@inventory.com` / `user123` are readable by anyone in the shipped bundle. Anyone can also become admin by editing `localStorage`. These are demo credentials, **not** real secrets.
- Fix: keep them as an openly documented demo login (recommended), or replace the mock auth with real auth (**🔶 BIG**).

**H-6. Vulnerable runtime dependencies.**
- Files: `package.json`, `package-lock.json`
- Problem:
  - `react-router`/`react-router-dom` 7.8.2 has high-severity advisories, fixed in 7.18.5 and later, within the current `^7` range.
  - `vite` 7.1.3 has high-severity dev-server advisories, fixed in 7.3.7 and later, within range.
- Fix: `npm audit fix` (no major upgrades needed).

**H-7. Vulnerable dev and build tooling: 3 critical and about 13 high.**
- Packages: `tar` (via `@tailwindcss/oxide`), `handlebars` (via `ts-jest`), `cross-spawn`, `rollup`, `minimatch`, `picomatch`, `postcss`, `nanoid`, `ws`, `form-data`, `js-yaml`, `flatted`, `brace-expansion`, `browserslist`, `source-map-js`
- Fix: `npm audit fix` resolves all of these within the current majors. The remaining moderate advisories come from the Jest 29 tool chain (`glob`, `babel-plugin-istanbul`, and others) and need **🔺 MAJOR** Jest 30 (dev only, optional).

**H-8. No SPA rewrite.**
- Problem: refreshing or opening `/login` or `/app/products` directly on Vercel returns a 404, because only `/` maps to `index.html`.
- Fix: add a minimal `vercel.json` with one rewrite to `/index.html`. If a backend lives under `/api`, the rewrite excludes it.

**H-9. The git remote `origin` points to an unrelated repo.**
- Problem: `origin` is `github.com/Abdellahb9/PR01-PostureCoach`, a different project with no shared history.
- Fix: don't push or pull there. Vercel CLI deploys don't need git. Point `origin` at the right repo, or remove it, when convenient. Up to you.

### 🟡 Medium

**M-1. Save and delete failures are reported as success.**
- Files: `src/utils/api.ts:138-201`, `src/pages/Products.tsx:122-181`, `src/pages/Dashboard.tsx`
- Problem: the `fetch` helpers catch every error and return `null`, `[]` or `false`. So `Products` shows "Product created/updated/deleted successfully!" even when the server is down, and the Dashboard silently shows zeros.
- Fix: have the write helpers throw on failure so the existing `catch` blocks show the error snackbar. Keep the read fallbacks, but log them.

**M-2. The `type-check` script checks nothing.**
- File: `package.json`
- Fix: change it to `tsc -b` (the same check the build runs).

**M-3. The test suite is broken.**
- Files: `src/components/__tests__/VirtualizedDataGrid.test.tsx`, `jest.config.js`
- Problem: the only test covers an unused component written for react-window v1. The coverage threshold (70%) can never be met.
- Fix: delete it together with the unused component (M-4). Add a small test for the real pure helpers (`calculateOrderTotal`, `transformOrderData`, `sameId`) so the suite means something, and lower or remove the global coverage threshold.

**M-4. Unused, broken "optimized" code (23 of the 90 build errors).**
- Files (nothing in the app imports them):
  - `src/pages/OptimizedDashboard.tsx`
  - `src/pages/OptimizedProducts.tsx`
  - `src/components/VirtualizedDataGrid.tsx` and its test
  - `src/hooks/usePerformanceMonitor.ts`
  - `src/store/selectors.ts`
  - `src/store/inventorySlice.ts` (registered in the store but only read by the files above)
  - `src/components/BarcodeScanner.tsx`
  - `src/utils/typeGuards.ts`
  - Unused helpers `normalizeId` and `categoryAPI`
- Fix: **delete them (recommended)**. Git history keeps them. The alternative is to repair code that never runs.

**M-5. Inconsistent seed data.**
- File: `db.json`
- Problem: products and orders point to supplier ids `1` and `33`, but the only supplier has id `"33c1"`. Most rows show an unknown supplier.
- Fix: needs your input, either restore a matching supplier or re-link to `"33c1"`. Not changed without your OK.

**M-6. No `engines` field.**
- File: `package.json`
- Fix: add `"engines": { "node": "24.x" }` (current LTS, supported by Vercel and by Vite 7).

**M-7. `json-server` is in `dependencies`.**
- File: `package.json`
- Problem: it is a dev and mock tool.
- Fix: move it to `devDependencies`, depending on the backend option.

**M-8. Unused dependencies.**
- File: `package.json`
- Packages: `@mui/x-data-grid`, `html5-qrcode`, `workbox-window`, `react-window`, `react-window-infinite-loader`, `immer`, `reselect`, `@tailwindcss/typography` (also flagged by audit), and the deprecated `@types/testing-library__jest-dom` stub.
- Fix: remove them. `vite.config.ts` → `manualChunks.charts` must be removed at the same time, because it lists react-window and the build would fail once those packages are gone.

### 🟢 Low

**L-1. Mismatched Tailwind setup.**
- Files: `src/index.css`, `tailwind.config.js`, `src/Layout.tsx:213`
- Problem:
  - `@tailwind base/components` is v3 syntax and produces nothing in v4. Only utilities are emitted and there is no preflight, which is fine with MUI's `CssBaseline`.
  - `tailwind.config.js` is never loaded, and it uses `require` inside an ES module.
  - `sm:block` is never generated, so the username in the top bar is always hidden.
- Fix: keep the current behavior (no preflight). Remove the dead config, and swap that one class for MUI `sx` display breakpoints.

**L-2. Deprecated MUI props** (still work in v7, removed in v9).
- Files: `Layout.tsx`, `Dashboard.tsx`, `Login.tsx`, `Signup.tsx`, `Products.tsx`, `Orders.tsx`, `Suppliers.tsx`
- Props: `InputProps`, `inputProps`, `InputLabelProps`, `PaperProps`, `primaryTypographyProps`
- Fix: optional. Move to `slotProps` only if MUI is upgraded.

**L-3. Type-only mismatches.**
- Files: `Suppliers.tsx:237`, `Orders.tsx:316-328`
- Problem: the status union is wrong, and the order customer fields are read through `as any`.
- Fix: correct the union and add optional `customerName`, `customerPhone` and `customerAddress` to `OrderData`.

**L-4. Lint-only issues.**
- Files: `AuthContext.tsx`, `ChartThemeProvider.tsx`, `setupTests.ts`, pages
- Problem: useless try/catch, a hook and a component exported from the same file (react-refresh), a namespace declaration, unused variables.
- Fix: fix each one. The hook export (`useAuth`) can move to its own file, or keep a one-line documented rule exception. You'll be told which.

**L-5. `process.env.NODE_ENV` in browser code.**
- Files: `ErrorBoundary.tsx`, `store/index.ts`
- Problem: it works because Vite replaces it, but the Vite way is `import.meta.env.DEV`/`PROD`.
- Fix: optional swap.

**L-6. Large bundle.**
- Problem: three.js is in the main 894 kB chunk.
- Fix: optional `React.lazy` for the starfield. Out of scope unless you want it.

**L-7. Small leftovers.**
- Default page title "Vite + React + TS" and the Vite favicon (`index.html`)
- The README says Node 18+ (wrong for Vite 7)
- `.vscode/launch.json` points to port 8080
- Stale planning docs: `IMPLEMENTATION_GUIDE.md`, `PERFORMANCE_ANALYSIS_AND_ROADMAP.md`, `.kiro/`
- An untracked and stale `dist/` (an older Bootstrap-era build)
- Old browserslist data

**L-8. Mock-auth limits.**
- Files: `src/utils/auth.ts`, `App.tsx`
- Problem:
  - Signed-up users live only in memory and are lost on reload.
  - `/app/suppliers` is hidden in the menu for the "user" role but is still reachable by URL (`ProtectedRoute requireAdmin` is never used).
- Fix: keep as is (demo), or protect the route. Behavior change, so your call.

---

## 4. Deploying to Vercel

| Check | Status |
|---|---|
| Clean install + build with 0 errors | ❌ → fixed by C-1, C-2 |
| Node version pinned | ❌ → M-6 |
| Case-sensitive import paths | ✅ |
| Secrets in code | ✅ none (only demo passwords, H-5). No `.env` files existed. `.gitignore` now covers `.env*` and `.vercel`. |
| Hardcoded `localhost` | ❌ → C-3 |
| SPA rewrite | ❌ → H-8 |
| Long-running server | ❌ json-server → C-4 |
| Files written to disk / SQLite | ⚠️ json-server writes to `db.json`, which **won't persist on Vercel** |

### Backend options (C-4): **your decision**

**A. Host json-server somewhere else** (Render, Railway, Fly.io) and deploy only the frontend on Vercel.
- Frontend: set `VITE_API_BASE_URL` to that URL.
- Code change: minimal.
- Catch: free tiers sleep (a slow first request) and usually have no persistent disk, so edits reset on restart unless you add a volume (Railway or Fly, roughly a few $/month).

**B. Vercel Function + hosted database** (recommended if the data should persist).
- How it works: one catch-all function `api/[...path].ts` implements the same small REST API json-server provided: list, get, create, `PUT`, `PATCH`, delete for `products`, `suppliers`, `orders`, `inventoryMovements` and `categories`. It stores data in a hosted database, for example Upstash Redis or MongoDB Atlas (both have free tiers via the Vercel Marketplace), seeded from `db.json`.
- Frontend: calls same-origin `/api`. No CORS and only one deployment.
- Code change: about 200 lines of new server code plus one database env var. Existing frontend code stays the same apart from the base URL.

**C. Browser-only demo.**
- How it works: the app ships `db.json` as starting data and keeps changes in `localStorage`.
- Code change: no server needed.
- Catch: each visitor has their own data, so nothing is shared.

Whatever you choose, H-4 still applies: the data API has no real authentication.

### Environment variables (final list depends on the option)

| Name | Where | Options |
|---|---|---|
| `VITE_API_BASE_URL` | Vercel project + `.env.example` | A (URL of the json-server host); optional for B (default `/api`) |
| Database connection, e.g. `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`, or `MONGODB_URI` | Vercel project only (server-side) | B |

## 5. Fix plan (after your OK)

1. **Install/build:** C-1, C-2 (with the M-4 deletions if approved), M-2. Commit, rebuild.
2. **Security:** `npm audit fix` (H-6, H-7), M-7, and document the demo login (H-5). Commit, rebuild.
3. **Dependencies:** in-range updates, removal of unused packages (M-8). Optional majors one at a time, only if you ask: Jest 30, MUI 9, Vite 8, ESLint 10, TypeScript 7, framer-motion 15. Commit, rebuild.
4. **Runtime bugs:** H-1, H-2, H-3, M-1, L-1 (username visibility). Commit, rebuild.
5. **Types/lint:** L-3, L-4, and the remaining lint errors. No `any`, `@ts-ignore` or turned-off rules without telling you. Commit, rebuild.
6. **Cleanup:** stale docs, Tailwind config, `index.html` title, README Node version (L-7). Commit, rebuild.
7. **Vercel:** C-3, M-6, H-8, the chosen backend option, `.env.example`, then a preview deploy.
