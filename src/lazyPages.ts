import { lazy } from 'react';

// Each page is its own chunk, loaded when it is first needed. The loaders are
// kept here so that preloadPage.ts can start the first page's download early.

/** Runs the import once and shares its result, so lazy() reuses an early download. */
function once<T>(load: () => Promise<T>): () => Promise<T> {
  let started: Promise<T> | undefined;
  return () => (started ??= load());
}

const loaders = {
  landing: once(() => import('./pages/Landing')),
  login: once(() => import('./pages/Login')),
  signup: once(() => import('./pages/Signup')),
  // The signed-in shell brings the data store and notifications with it.
  appShell: once(() => import('./AppShell')),
  dashboard: once(() => import('./pages/Dashboard')),
  products: once(() => import('./pages/Products')),
  suppliers: once(() => import('./pages/Suppliers')),
  orders: once(() => import('./pages/Orders')),
  movements: once(() => import('./pages/InventoryMovements')),
  statistics: once(() => import('./pages/Statistics')),
  notFound: once(() => import('./pages/NotFound')),
};

export const Landing = lazy(loaders.landing);
export const Login = lazy(loaders.login);
export const Signup = lazy(loaders.signup);
export const AppShell = lazy(loaders.appShell);
export const Dashboard = lazy(loaders.dashboard);
export const Products = lazy(loaders.products);
export const Suppliers = lazy(loaders.suppliers);
export const Orders = lazy(loaders.orders);
export const InventoryMovements = lazy(loaders.movements);
export const Statistics = lazy(loaders.statistics);
export const NotFound = lazy(loaders.notFound);

/** The chunks the page at this address needs first. */
function chunksFor(pathname: string): Array<() => Promise<unknown>> {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return [loaders.landing];
  if (path === '/login') return [loaders.login];
  if (path === '/signup') return [loaders.signup];
  if (path === '/app') return [loaders.appShell, loaders.dashboard];
  return [];
}

/**
 * Starts downloading the first page while React starts up, instead of after
 * its first render. lazy() then receives this same download, so a failure
 * still reaches the error boundary.
 */
export function preloadPage(pathname: string): void {
  for (const load of chunksFor(pathname)) void load();
}
