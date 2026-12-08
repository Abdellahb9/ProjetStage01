# Project audit: HP Solutions inventory app

- **Date:** 2026-12-08
- **Commit audited:** `679266c` on `main`
- **Replaces:** the audit of 2026-12-05 (still in git history at `0c0a565`). Everything it listed was fixed in the earlier rounds.

Each item has an ID. Problems are `P-…`, improvements are `I-…`. Tell me which improvements you want by ID.

## The project in short

|               |                                                                                                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App           | Single-page app: React 19, TypeScript 5.8, Vite 7, MUI 7, Redux Toolkit Query, React Router 7                                                                                          |
| API           | Vercel Functions in `api/` that call `server/rest.ts`. Data is in Upstash Redis, seeded from `db.json`. Without Redis the API serves `db.json` read-only and refuses writes with a 503 |
| Local API     | json-server on port 3001, behind the Vite proxy                                                                                                                                        |
| Tests         | Jest 29: browser tests (jsdom) and API tests (node)                                                                                                                                    |
| Node          | `engines` is `24.x`; checked with Node 24.3 and npm 11.4                                                                                                                               |
| Vercel config | `vercel.json`: the functions include `db.json`, and every path except `/api/…` serves `index.html`                                                                                     |

## Results of the checks

All commands ran after deleting `node_modules`.

| Check                          | Result                                                                                                                                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                       | OK: 677 packages in 116 s. Warnings: 5 deprecated packages from the Jest 29 chain (`inflight`, `glob@7`, `abab`, `domexception`, `whatwg-encoding`) and `eslint@9.39.5`, which npm says is no longer supported |
| `npm run build`                | OK, no warnings                                                                                                                                                                                                |
| `npm run lint`                 | OK: 0 errors, 0 warnings                                                                                                                                                                                       |
| `npm run type-check`           | OK: 0 errors                                                                                                                                                                                                   |
| `npm test`                     | OK: 11 suites, 70 tests passed                                                                                                                                                                                 |
| `npm audit`                    | 19 moderate, 0 high, 0 critical. All are in development tools (the Jest 29 chain), none in the shipped app                                                                                                     |
| `npm audit --omit=dev`         | 0 vulnerabilities                                                                                                                                                                                              |
| Secrets search                 | No keys, tokens or private keys in the files or the git history. The only env file ever committed is `.env.example`, which holds names only. The demo passwords are in the code on purpose (see P-02)          |
| Import case check              | 195 relative imports in 75 files, all match the file names exactly (Vercel builds on Linux, where case matters)                                                                                                |
| Layout at 375, 768 and 1280 px | No horizontal page scroll. Wide tables scroll inside their own box                                                                                                                                             |

### Bundle size (production build)

| Chunk                 | Size     | Gzip     |
| --------------------- | -------- | -------- |
| mui                   | 358.8 kB | 110.4 kB |
| vendor                | 209.0 kB | 65.2 kB  |
| index (app shell)     | 74.3 kB  | 25.7 kB  |
| router                | 52.0 kB  | 18.4 kB  |
| redux                 | 35.1 kB  | 13.2 kB  |
| Largest page (Orders) | 15.3 kB  | 5.8 kB   |
| CSS                   | 8.9 kB   | 1.2 kB   |

About 272 kB of gzipped JavaScript in all. The home page loads about 233 kB of it. There are 48 font files (IBM Plex subsets); the browser downloads only the ones a page uses.

### Lighthouse "before"

Lighthouse 13.7 with the local Chrome, run against `vite preview` (port 4173) and json-server. The signed-in pages were measured with the demo admin account. "Mobile" is Lighthouse's default throttled phone.

| Page            | Device  | Performance | Accessibility | Best practices | SEO | LCP   | TBT    | CLS |
| --------------- | ------- | ----------- | ------------- | -------------- | --- | ----- | ------ | --- |
| `/`             | mobile  | **70**      | 100           | 100            | 92  | 3.8 s | 770 ms | 0   |
| `/`             | desktop | 100         | 100           | 100            | 92  | 0.8 s | 10 ms  | 0   |
| `/login`        | mobile  | **70**      | 100           | 100            | 92  | 3.6 s | 880 ms | 0   |
| `/login`        | desktop | 100         | 100           | 100            | 92  | 0.8 s | 10 ms  | 0   |
| `/app`          | mobile  | 84          | 100           | 100            | 92  | 1.7 s | 610 ms | 0   |
| `/app`          | desktop | 100         | **96**        | 100            | 92  | 0.5 s | 10 ms  | 0   |
| `/app/products` | mobile  | 81          | 100           | 100            | 92  | 1.9 s | 780 ms | 0   |
| `/app/products` | desktop | 100         | **97**        | 100            | 92  | 0.5 s | 40 ms  | 0   |

Notes:

- SEO is 92 everywhere for one reason: there is no `robots.txt` (P-11).
- The desktop accessibility points are lost on one color pair in dark mode (P-08).
- `vite preview` sends files uncompressed, while Vercel compresses them. Real mobile scores on Vercel should be a little higher. The "after" run will use the same setup so the two can be compared.
- Lighthouse 13 also shows a new "agentic browsing" score (50: no `llms.txt`). It is not part of the brief, so it is not counted here.

---

## Part 1: Problems

### Critical

#### P-01. Anyone can change or delete all the data through the API

- **Where:** `server/rest.ts`, `api/[collection].ts`, `api/[collection]/[id].ts`
- **What:** The API checks no login. Once Upstash is connected, anyone who knows the URL can send `POST`, `PUT`, `PATCH` or `DELETE` to `/api/products`, `/api/orders` and the others, without using the app. The sign-in in the app only hides screens (P-02); it does not protect the data.
- **Fix plan:**
  1. Before going public, at least: turn on Vercel Deployment Protection so only people you invite can open the deployment, or keep production read-only (no Upstash) and show it as a demo.
  2. The real fix is I-01: the server checks a signed login token on every write, and admin-only data needs the admin role.
- **Needs your OK:** yes, I-01 is a large change. Step 1 needs nothing from me except your choice.

### High

#### P-02. Sign-in happens only in the browser

- **Where:** `src/utils/auth.ts`, `src/contexts/AuthContext.tsx`, `src/components/ProtectedRoute.tsx`
- **What:**
  - The demo accounts and their passwords are inside the JavaScript sent to every visitor. They are also printed on the Login page, on purpose, for the demo.
  - The "token" is the text `mock-jwt-token-<user id>-<time>` in `localStorage`. Anyone can type one by hand and be admin.
  - Admin-only pages (Fournisseurs) are hidden in the browser only.
- **Fix plan:** fine for a demo if it is labeled as one. A real fix comes with I-01 (accounts on the server, hashed passwords, signed tokens).
- **Needs your OK:** yes, for I-01.

#### P-03. Accounts made with "Créer un compte" disappear on reload

- **Where:** `src/utils/auth.ts:76-105` (sign-up) and `:113-124` (current user)
- **What:** A new account is kept only in memory. After a page reload the user is signed out, and they cannot sign in again because the account is gone.
- **Fix plan:** small fix now: keep demo sign-ups in `localStorage` so they survive a reload on that browser. A full fix stores accounts on the server (I-01).
- **Needs your OK:** no, for the small fix.

### Medium

#### P-04. No security headers

- **Where:** `vercel.json`
- **What:** None of these are sent: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `frame-ancestors` / `X-Frame-Options`. Without them, another site can, for example, show the app inside a frame.
- **Fix plan:** add a `headers` block to `vercel.json` (I-02). The content security policy has to allow the small inline theme script in `index.html` (by its hash) and the inline styles that MUI writes.
- **Needs your OK:** no.

#### P-05. Unknown addresses go to the home page without a word

- **Where:** `src/App.tsx:62` (`<Route path="*" element={<Navigate to="/" replace />} />`)
- **What:** A wrong or old link such as `/app/produits` lands on the home page with no message, so the user cannot tell the link was wrong.
- **Fix plan:** a "Page introuvable" page with links back to the dashboard and the home page (I-03).
- **Needs your OK:** no.

#### P-06. Slow first load on phones (Performance 70)

- **Where:** `/` and `/login`, mobile
- **What:** LCP is 3.6–3.8 s and Total Blocking Time is 770–880 ms. The causes Lighthouse names:
  - about 85 KiB of JavaScript that the page loads but does not use: the store, the data layer and the router load before the first screen
  - the logo is an 83 kB PNG shown at 32 px, and the favicon is the same file (P-07)
- **Fix plan:** I-05 (images) and I-06 (lighter public pages). Target 90+.
- **Needs your OK:** no.

#### P-07. Heavy logo and favicon, no icons for phones

- **Where:** `src/logo.png`, `public/favicon.png` (83,497 bytes each), `index.html`
- **What:** A 32 px logo should weigh a few kB. There is no `apple-touch-icon` for the iPhone home screen and no SVG favicon.
- **Fix plan:** I-05.
- **Needs your OK:** no.

#### P-08. One text color fails contrast in dark mode

- **Where:** `src/Layout.tsx:91-95` (selected item in the sidebar)
- **What:** In dark mode the selected menu item is `#9AA8FF` on its highlighted background: 4.36:1, below the required 4.5:1. This is the only accessibility point Lighthouse found.
- **Fix plan:** use a lighter text color or a weaker highlight in dark mode, then check the ratio again.
- **Needs your OK:** no.

#### P-09. Fake waits in the sign-in code

- **Where:** `src/utils/auth.ts:60, 77, 109, 114`
- **What:** The mock code waits on purpose: 1 s to sign in, 1 s to create an account, 0.5 s to sign out, and 0.5 s on every visit to `/app` before the app knows who you are. The last one adds half a second of spinner to every visit.
- **Fix plan:** remove the waits. The buttons already show their own loading state.
- **Needs your OK:** no.

#### P-10. The demo data has test records and broken links

- **Where:** `db.json`. This is also the data that fills Upstash on the first deploy.
- **What:**
  - The only supplier is a test record: name "achraf", e-mail "ach@gg.cc", address "fkhbkbf c76".
  - One order has the customer "hgvbh bhjbj".
  - Three orders `ORD-PLACEHOLDER-1/2/3` have no items and a total of 0, and point to supplier `1`, which does not exist, so the app shows "—".
- **Fix plan:** replace them with believable demo data for HP TECHNOLOGY (I-12). You said not to remove content without asking, so this waits for you.
- **Needs your OK:** yes.

### Low

#### P-11. No `robots.txt`

- **Where:** `public/`
- **What:** `/robots.txt` returns the app's HTML page, so search engines get no instructions. This is the only SEO point Lighthouse found.
- **Fix plan:** add `public/robots.txt`, part of I-04.
- **Needs your OK:** no.

#### P-12. Old code that nothing uses, and errors it hides

- **Where:** `src/utils/api.ts:135-234`
- **What:**
  - `productAPI`, `supplierAPI`, `categoryAPI`, `orderAPI`, `movementAPI` and their `fetch` helpers (about 100 lines) are not used anywhere. The app loads data through Redux Toolkit Query in `src/store/api.ts`.
  - The unused read helpers also hide errors: they log to the console and return an empty list.
- **Fix plan:** delete the unused code (I-10). The features themselves do not change.
- **Needs your OK:** yes, it is code removal (no feature is removed).

#### P-13. A failed update of a supplier's product count is silent

- **Where:** `src/utils/api.ts:125-133`, `src/pages/Products.tsx:116`
- **What:** After a product is saved, the app updates the supplier's `productsCount`. If that request fails, the error goes only to the console. The product is saved, but the count can stay wrong with no message.
- **Fix plan:** show a warning if it fails, or count the products when the page loads instead of storing the number (I-10).
- **Needs your OK:** no.

#### P-14. A label that reads as a contradiction

- **Where:** `src/pages/Statistics.tsx:129`, `src/utils/stats.ts:39`
- **What:** "Stock bas" says "Au niveau du seuil ou en dessous", but it does not count products at zero, which are in "En rupture". The page can show "Stock bas 0" next to "En rupture 1".
- **Fix plan:** change the hint to "Au seuil ou en dessous, hors rupture".
- **Needs your OK:** no.

#### P-15. Out-of-date documents in the repo

- **Where:** `.kiro/specs/project-fixes/` (3 files), `PERFORMANCE_ANALYSIS_AND_ROADMAP.md`
- **What:** They describe the app before the fixes and the redesign, and contradict the README.
- **Fix plan:** delete them or move them to `docs/archive/` (I-11).
- **Needs your OK:** yes.

#### P-16. Development tools with known advisories

- **Where:** `package.json` (devDependencies)
- **What:**
  - Jest 29 brings in old packages with 19 moderate advisories and the deprecation warnings during install. The fix is Jest 30, a major version.
  - ESLint 9.39.5 is no longer supported; ESLint 10 is a major version.
  - None of this is in the app that visitors download.
- **Fix plan:** I-13 (Jest 30) and I-14 (ESLint 10).
- **Needs your OK:** yes, both are major upgrades.

### Checked and fine

- `localhost` appears only in the Vite dev proxy, the README and an API test. No hard-coded local address is in the app.
- No deprecated MUI props: `ModalProps` on the Drawer is still current in MUI 7.
- `console.error` is used only where it belongs: the server log in `server/rest.ts`, and the error screen in development. The other calls are part of P-12 and P-13.
- Every page has its own title. The language is set to French, and the theme color follows light and dark mode.
- Vercel: Node 24 is supported, the SPA rewrite is in place, and the API functions include `db.json`. No `vercel.json` change is needed to deploy, other than the headers (I-02).

---

## Part 2: Improvements

Effort: **S** = under an hour, **M** = a few hours, **L** = a day or more.

| ID   | What                                                                                                                                                                                                             | Why                                                                                        | Effort | Ask first?                              |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------ | --------------------------------------- |
| I-01 | Real sign-in on the server: accounts stored in Redis with hashed passwords, a signed token, and the API checks it on every write; admin-only data needs the admin role                                           | Fixes P-01, P-02 and P-03 for real. Without it, a public deployment can be wiped by anyone | L      | **Yes:** big change, new secret env var |
| I-02 | Security headers in `vercel.json` (CSP, nosniff, Referrer-Policy, Permissions-Policy, frame-ancestors)                                                                                                           | Fixes P-04. Expected on any professional site                                              | S      | No                                      |
| I-03 | "Page introuvable" page                                                                                                                                                                                          | Fixes P-05                                                                                 | S      | No                                      |
| I-04 | Sharing and search: Open Graph and Twitter tags, a 1200×630 preview image, `robots.txt` (fixes P-11), `sitemap.xml` with the public pages only (`/`, `/login`, `/signup`), and `/app` kept out of search results | A good preview card when the link is shared; SEO 100                                       | S–M    | No                                      |
| I-05 | Logo and favicon as SVG or a small WebP (a few kB), plus a 180 px `apple-touch-icon`                                                                                                                             | Fixes P-07; about 160 kB less to download                                                  | S      | No                                      |
| I-06 | Faster public pages: remove the fake waits (P-09), and load the store and data layer only inside `/app`                                                                                                          | Fixes P-06; aim for mobile Performance 90+                                                 | M      | No                                      |
| I-07 | Prettier with `format` and `format:check` scripts, then one formatting commit                                                                                                                                    | One consistent code style. The formatting commit will touch most files                     | M      | No, but it is a large diff              |
| I-08 | A `start` script (`vite preview`)                                                                                                                                                                                | Common convention; Vercel does not need it                                                 | S      | No                                      |
| I-09 | Split the largest pages into smaller parts (table, filters, dialogs): Orders 463 lines, Suppliers 411, Statistics 378, Products 377                                                                              | Easier to read and change                                                                  | M      | No, but it touches the main pages       |
| I-10 | Remove the unused API code and handle the supplier product count (P-12, P-13)                                                                                                                                    | Less code, no silent errors                                                                | S      | Yes, it removes code                    |
| I-11 | Delete or archive the old documents (P-15)                                                                                                                                                                       | The repo says one consistent thing                                                         | S      | Yes                                     |
| I-12 | Believable demo data in `db.json` (P-10)                                                                                                                                                                         | The demo looks professional from the first screen                                          | S      | **Yes:** replaces content               |
| I-13 | Jest 30 and the matching `ts-jest` and `jest-environment-jsdom` (P-16)                                                                                                                                           | Clears the 19 advisories and the install warnings                                          | M      | **Yes:** major upgrade                  |
| I-14 | ESLint 10 and its plugins (P-16)                                                                                                                                                                                 | ESLint 9 is no longer supported                                                            | S–M    | **Yes:** major upgrade                  |
| I-15 | Limit how many writes one visitor can make per minute (Upstash rate limit)                                                                                                                                       | Stops scripted abuse of the API, even before I-01                                          | S–M    | **Yes:** new dependency                 |
| I-16 | GitHub Actions that run lint, type-check, tests and build on every push                                                                                                                                          | Catches problems before a deploy                                                           | S      | No                                      |

Not suggested now: MUI 9, Vite 8 and TypeScript 7 exist, but MUI 7, Vite 7 and TypeScript 5.8 are supported and work. Moving to them is a large, risky change with no gain for users, so I would wait.

## What happens after your choice

1. **Step 2:** fix the problems that need no approval (P-03 small fix, P-04, P-05, P-06, P-07, P-08, P-09, P-11, P-13, P-14), and the ones you approve.
2. **Step 3:** the improvements you pick.
3. **Step 4:** clean install, build, lint, type-check, tests, and Lighthouse "after" with the same setup.
4. **Steps 5–6:** check Vercel readiness, deploy a preview, and ask you before production.
