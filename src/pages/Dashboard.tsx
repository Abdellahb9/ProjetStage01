import type { ReactNode } from 'react';
import { Alert, Box, Button, List, ListItem, ListItemButton, ListItemText, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import SouthWest from '@mui/icons-material/SouthWest';
import NorthEast from '@mui/icons-material/NorthEast';
import { useAuth } from '../contexts/useAuth';
import { useGetMovementsQuery, useGetOrdersQuery, useGetProductsQuery, useGetSuppliersQuery } from '../store/api';
import { calculateSupplierProductsCount, transformOrderData } from '../utils/api';
import { formatCount, formatCurrency, formatDate, formatNumber, formatPercent, formatRating } from '../utils/format';
import { isOpenOrder, productsToReorder, stockSummary, unitsOnOpenOrders, visibleOrders } from '../utils/stats';
import { EmptyState, LoadingState, PageHeader, Panel, StatCard, StatusChip, StockGauge } from '../components/ui';
import { fontMono } from '../theme';

const REORDER_LIST_SIZE = 6;

/** One row of a dashboard list that leads to the matching page. */
function LinkRow({ to, children, end }: { to: string; children: ReactNode; end?: ReactNode }) {
  return (
    <ListItem disablePadding divider sx={{ '&:last-child': { borderBottom: 0 } }}>
      <ListItemButton
        component={RouterLink}
        to={to}
        sx={{ px: 2.5, py: 1.25, gap: 2, borderRadius: 0, flexWrap: 'wrap' }}
      >
        <Box sx={{ flex: '1 1 12rem', minWidth: 0 }}>{children}</Box>
        {end}
      </ListItemButton>
    </ListItem>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const products = useGetProductsQuery();
  const orders = useGetOrdersQuery();
  const movements = useGetMovementsQuery();
  // Only admins can open the suppliers page, so only they get the supplier panel.
  const suppliers = useGetSuppliersQuery(undefined, { skip: !isAdmin });
  const queries = [products, orders, movements, suppliers];

  if (queries.some((q) => q.isLoading)) {
    return <LoadingState label="Chargement du tableau de bord…" />;
  }

  const productList = products.data ?? [];
  const summary = stockSummary(productList);
  const toReorder = productsToReorder(productList);
  const myOrders = visibleOrders(orders.data ?? [], user).map((order) => transformOrderData(order, productList));
  const openOrders = myOrders.filter(isOpenOrder);
  const recentOrders = [...myOrders].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 5);
  const productName = new Map(productList.map((p) => [String(p.id), p.name]));
  const recentMovements = [...(movements.data ?? [])]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 5);
  const topSuppliers = [...(suppliers.data ?? [])].sort((a, b) => Number(b.rating) - Number(a.rating)).slice(0, 3);
  const healthyRatio = summary.total > 0 ? summary.healthy / summary.total : null;
  const toReorderCount = summary.low + summary.out;

  return (
    <>
      <PageHeader title="Tableau de bord" description="Ce qu’il faut recommander, et où en sont les commandes." />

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

      <Box
        component="section"
        aria-label="Chiffres clés"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 2,
          mb: 3,
        }}
      >
        <StatCard
          label="Produits au-dessus du seuil"
          value={formatPercent(healthyRatio)}
          hint={`${formatNumber(summary.healthy)} sur ${formatCount(summary.total, 'produit', 'produits')}`}
        />
        <StatCard
          label="À recommander"
          value={formatNumber(toReorderCount)}
          tone={toReorderCount > 0 ? 'warning' : 'success'}
          hint={summary.out > 0 ? `dont ${formatNumber(summary.out)} en rupture` : 'Aucune rupture'}
        />
        <StatCard
          label="Valeur du stock"
          value={formatCurrency(summary.value, { whole: true })}
          hint="Prix × quantité en stock"
        />
        <StatCard
          label={isAdmin ? 'Commandes en cours' : 'Mes commandes en cours'}
          value={formatNumber(openOrders.length)}
          hint={`${formatCount(unitsOnOpenOrders(myOrders), 'unité attendue', 'unités attendues')}`}
        />
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 7fr) minmax(0, 5fr)' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Panel
          title="À recommander"
          description="Produits au niveau de leur seuil de réapprovisionnement ou en dessous, les plus urgents d’abord."
          action={
            <Button component={RouterLink} to="/app/products?stock=a-recommander" size="small">
              Voir la liste
            </Button>
          }
          flush
        >
          {toReorder.length === 0 ? (
            <EmptyState title="Rien à recommander" description="Tous les produits sont au-dessus de leur seuil." />
          ) : (
            <>
              <List disablePadding>
                {toReorder.slice(0, REORDER_LIST_SIZE).map((product) => (
                  <LinkRow
                    key={product.id}
                    to={`/app/products?q=${encodeURIComponent(product.name)}`}
                    end={<StockGauge quantity={product.quantity} reorderPoint={product.reorderPoint} />}
                  >
                    <Typography sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{product.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {product.category}
                    </Typography>
                  </LinkRow>
                ))}
              </List>
              {toReorder.length > REORDER_LIST_SIZE && (
                <Typography variant="body2" color="text.secondary" sx={{ px: 2.5, py: 1.5 }}>
                  Et {formatCount(toReorder.length - REORDER_LIST_SIZE, 'autre produit', 'autres produits')}.
                </Typography>
              )}
            </>
          )}
        </Panel>

        <Panel
          title="Derniers mouvements"
          action={
            <Button component={RouterLink} to="/app/movements" size="small">
              Tout voir
            </Button>
          }
          flush
        >
          {recentMovements.length === 0 ? (
            <EmptyState title="Aucun mouvement" description="Les entrées et sorties de stock apparaîtront ici." />
          ) : (
            <List disablePadding>
              {recentMovements.map((movement) => {
                const isIn = movement.type === 'IN';
                return (
                  <ListItem
                    key={movement.id}
                    divider
                    sx={{ px: 2.5, py: 1.25, gap: 1.5, alignItems: 'flex-start', '&:last-child': { borderBottom: 0 } }}
                  >
                    <Box
                      aria-hidden
                      sx={{ display: 'flex', mt: 0.25, color: isIn ? 'success.main' : 'text.secondary' }}
                    >
                      {isIn ? <SouthWest fontSize="small" /> : <NorthEast fontSize="small" />}
                    </Box>
                    <ListItemText
                      sx={{ my: 0 }}
                      primary={productName.get(String(movement.productId)) ?? `Produit ${movement.productId}`}
                      secondary={`${isIn ? 'Entrée' : 'Sortie'} de ${formatCount(Number(movement.quantity), 'unité', 'unités')}, le ${formatDate(movement.date)}`}
                      slotProps={{ primary: { sx: { fontWeight: 500 } } }}
                    />
                  </ListItem>
                );
              })}
            </List>
          )}
        </Panel>

        <Panel
          title={isAdmin ? 'Commandes récentes' : 'Mes commandes récentes'}
          action={
            <Button component={RouterLink} to="/app/orders" size="small">
              {isAdmin ? 'Toutes les commandes' : 'Mes commandes'}
            </Button>
          }
          flush
          sx={{ gridColumn: isAdmin ? undefined : { md: '1 / -1' } }}
        >
          {recentOrders.length === 0 ? (
            <EmptyState
              title="Aucune commande"
              description={
                isAdmin
                  ? 'Les commandes passées par les utilisateurs apparaîtront ici.'
                  : 'Vos commandes apparaîtront ici.'
              }
              action={
                isAdmin ? undefined : (
                  <Button component={RouterLink} to="/app/orders" variant="outlined">
                    Passer une commande
                  </Button>
                )
              }
            />
          ) : (
            <List disablePadding>
              {recentOrders.map((order) => (
                <LinkRow
                  key={order.id}
                  to={`/app/orders?commande=${encodeURIComponent(String(order.id))}`}
                  end={<StatusChip status={order.status} />}
                >
                  <Typography
                    translate="no"
                    sx={{ fontFamily: fontMono, fontSize: '0.875rem', overflowWrap: 'anywhere' }}
                  >
                    {order.orderNumber}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatCurrency(order.totalAmount)}, le {formatDate(order.createdAt)}
                  </Typography>
                </LinkRow>
              ))}
            </List>
          )}
        </Panel>

        {isAdmin && (
          <Panel
            title="Fournisseurs les mieux notés"
            action={
              <Button component={RouterLink} to="/app/suppliers" size="small">
                Fournisseurs
              </Button>
            }
            flush
          >
            {topSuppliers.length === 0 ? (
              <EmptyState title="Aucun fournisseur" />
            ) : (
              <List disablePadding>
                {topSuppliers.map((supplier) => (
                  <LinkRow
                    key={supplier.id}
                    to={`/app/suppliers?fournisseur=${encodeURIComponent(String(supplier.id))}`}
                    end={
                      <Typography sx={{ fontWeight: 500, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                        {formatRating(supplier.rating)}
                      </Typography>
                    }
                  >
                    <Typography sx={{ fontWeight: 500 }}>{supplier.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {formatCount(calculateSupplierProductsCount(supplier.id, productList), 'produit', 'produits')},
                      livraison en {formatCount(Number(supplier.leadTime) || 0, 'jour', 'jours')}
                    </Typography>
                  </LinkRow>
                ))}
              </List>
            )}
          </Panel>
        )}
      </Box>
    </>
  );
}
