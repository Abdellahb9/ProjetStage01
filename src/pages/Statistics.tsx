import { useId } from 'react';
import { Alert, Box, Button, Tab, Tabs, Typography } from '@mui/material';
import { useAuth } from '../contexts/useAuth';
import { useGetOrdersQuery, useGetProductsQuery, useGetSuppliersQuery } from '../store/api';
import { transformOrderData } from '../utils/api';
import { visibleOrders } from '../utils/stats';
import { useSearchParam } from '../utils/useSearchParam';
import { ALL_CATEGORIES, HISTORY, OrdersTab, PERIODS, StockTab, SuppliersTab } from '../components/statistics';
import { LoadingState, PageHeader, visuallyHidden } from '../components/ui';

const TABS = [
  { value: 'stock', label: 'Stock' },
  { value: 'commandes', label: 'Commandes' },
  { value: 'fournisseurs', label: 'Fournisseurs', adminOnly: true },
] as const;
type TabValue = (typeof TABS)[number]['value'];

export default function Statistics() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const idPrefix = useId();
  const [requested, setTab] = useSearchParam('onglet', 'stock');
  const [periodParam, setPeriod] = useSearchParam('periode', '6');
  const [category, setCategory] = useSearchParam('categorie', ALL_CATEGORIES);

  const tabs = TABS.filter((t) => !('adminOnly' in t) || isAdmin);
  const tab: TabValue = tabs.some((t) => t.value === requested) ? (requested as TabValue) : 'stock';
  const period = periodParam === HISTORY ? 0 : (PERIODS.find((p) => p > 0 && String(p) === periodParam) ?? 6);

  const products = useGetProductsQuery();
  const orders = useGetOrdersQuery();
  const suppliers = useGetSuppliersQuery(undefined, { skip: !isAdmin });
  const queries = [products, orders, suppliers];

  if (queries.some((q) => q.isLoading)) {
    return <LoadingState label="Chargement des statistiques…" />;
  }

  const productList = products.data ?? [];
  const orderList = visibleOrders(orders.data ?? [], user).map((o) => transformOrderData(o, productList));

  return (
    <>
      <PageHeader
        title="Statistiques"
        description={
          isAdmin
            ? 'Le stock, les commandes et les fournisseurs en chiffres.'
            : 'Le stock et vos commandes en chiffres.'
        }
      />

      {queries.some((q) => q.isError) && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" onClick={() => queries.forEach((q) => q.isError && q.refetch())}>
              Réessayer
            </Button>
          }
        >
          Une partie des données n’a pas pu être chargée.
        </Alert>
      )}

      <Tabs
        value={tab}
        onChange={(_, value: TabValue) => setTab(value)}
        aria-label="Sections des statistiques"
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        {tabs.map((t) => (
          <Tab
            key={t.value}
            value={t.value}
            label={t.label}
            id={`${idPrefix}-tab-${t.value}`}
            aria-controls={`${idPrefix}-panel`}
          />
        ))}
      </Tabs>

      <Box role="tabpanel" id={`${idPrefix}-panel`} aria-labelledby={`${idPrefix}-tab-${tab}`}>
        <Typography component="h2" sx={visuallyHidden}>
          {tabs.find((t) => t.value === tab)?.label}
        </Typography>
        {tab === 'stock' && <StockTab products={productList} category={category} onCategory={setCategory} />}
        {tab === 'commandes' && (
          <OrdersTab
            orders={orderList}
            period={period}
            onPeriod={(v) => setPeriod(v === 0 ? HISTORY : String(v))}
            isAdmin={isAdmin}
          />
        )}
        {tab === 'fournisseurs' && isAdmin && (
          <SuppliersTab suppliers={suppliers.data ?? []} products={products.data ?? []} />
        )}
      </Box>
    </>
  );
}
