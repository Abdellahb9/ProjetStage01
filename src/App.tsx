import { Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { theme } from './theme';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import { LoadingState, ThemeColorMeta } from './components/ui';
import {
  AppShell,
  Dashboard,
  InventoryMovements,
  Landing,
  Login,
  NotFound,
  Orders,
  Products,
  Signup,
  Statistics,
  Suppliers,
} from './lazyPages';

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <ThemeColorMeta />
      <ErrorBoundary>
        <AuthProvider>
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
                      <AppShell />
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
        </AuthProvider>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
