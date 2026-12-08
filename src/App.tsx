import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { theme } from './theme';
import { store } from './store';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import { LoadingState, NotificationProvider, ThemeColorMeta } from './components/ui';

// Each page is its own chunk, loaded when its route is first visited.
const Landing = lazy(() => import('./pages/Landing'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const Layout = lazy(() => import('./Layout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Products = lazy(() => import('./pages/Products'));
const Suppliers = lazy(() => import('./pages/Suppliers'));
const Orders = lazy(() => import('./pages/Orders'));
const InventoryMovements = lazy(() => import('./pages/InventoryMovements'));
const Statistics = lazy(() => import('./pages/Statistics'));
const NotFound = lazy(() => import('./pages/NotFound'));

export default function App() {
  return (
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <CssBaseline enableColorScheme />
        <ThemeColorMeta />
        <ErrorBoundary>
          <AuthProvider>
            <NotificationProvider>
              <BrowserRouter>
                <Suspense fallback={<LoadingState fullPage />}>
                  <Routes>
                    <Route path="/" element={<Landing />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/signup" element={<Signup />} />
                    <Route
                      path="/app"
                      element={
                        <ProtectedRoute>
                          <Layout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<Dashboard />} />
                      <Route path="products" element={<Products />} />
                      <Route
                        path="suppliers"
                        element={
                          <ProtectedRoute requireAdmin>
                            <Suppliers />
                          </ProtectedRoute>
                        }
                      />
                      <Route path="orders" element={<Orders />} />
                      <Route path="movements" element={<InventoryMovements />} />
                      <Route path="statistics" element={<Statistics />} />
                      <Route path="*" element={<NotFound inApp />} />
                    </Route>
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </NotificationProvider>
          </AuthProvider>
        </ErrorBoundary>
      </ThemeProvider>
    </Provider>
  );
}
