import { useId, useState } from 'react';
import { Alert, Box, Button, Drawer, InputAdornment, MenuItem, Paper, TextField, Typography } from '@mui/material';
import Add from '@mui/icons-material/Add';
import Download from '@mui/icons-material/Download';
import Search from '@mui/icons-material/Search';
import { useAuth } from '../contexts/useAuth';
import {
  useCreateOrderMutation,
  useGetOrdersQuery,
  useGetProductsQuery,
  useGetSuppliersQuery,
  useUpdateOrderMutation,
} from '../store/api';
import { writeErrorMessage } from '../utils/apiError';
import { calculateOrderTotal, sameId, transformOrderData } from '../utils/api';
import type { OrderData } from '../utils/api';
import { downloadCsv, ordersToCsv } from '../utils/csv';
import { formatCount, formatNumber, toIsoDate } from '../utils/format';
import { matchesQuery } from '../utils/search';
import { visibleOrders } from '../utils/stats';
import { useClearSearchParams, useSearchParam } from '../utils/useSearchParam';
import { EmptyState, LoadingState, ORDER_STATUSES, PageHeader, statusLabel, useNotify } from '../components/ui';
import type { OrderStatus } from '../components/ui';
import OrderFormDialog from '../components/OrderFormDialog';
import type { OrderDraft } from '../components/OrderFormDialog';
import OrderSheet from '../components/OrderSheet';
import OrdersTable from '../components/OrdersTable';

const ALL_STATUSES = 'tous';

export default function Orders() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const notify = useNotify();
  const sheetTitleId = useId();

  // Orders change as users place them: refresh when the page opens if the copy is over 30 s old.
  const orders = useGetOrdersQuery(undefined, { refetchOnMountOrArgChange: 30 });
  const products = useGetProductsQuery();
  const suppliers = useGetSuppliersQuery();
  const [createOrder] = useCreateOrderMutation();
  const [updateOrder, { isLoading: isUpdating }] = useUpdateOrderMutation();

  const [query, setQuery] = useSearchParam('q');
  const [statusParam, setStatus] = useSearchParam('statut', ALL_STATUSES);
  const clearFilters = useClearSearchParams(['q', 'statut']);
  const [selectedId, setSelectedId] = useSearchParam('commande');
  const [form, setForm] = useState({ open: false, key: 0 });
  // Keeps the sheet's content on screen while it slides out.
  const [shown, setShown] = useState<OrderData | null>(null);

  const productList = products.data ?? [];
  const supplierList = suppliers.data ?? [];
  const supplierName = (order: OrderData) => supplierList.find((s) => sameId(s.id, order.supplierId))?.name ?? '—';

  // Non-admins only ever see their own orders: the list, the counts, the export and the sheet.
  const myOrders = visibleOrders(orders.data ?? [], user)
    .map((order) => transformOrderData(order, productList))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const selected = selectedId ? myOrders.find((o) => sameId(o.id, selectedId)) : undefined;
  if (selected && JSON.stringify(selected) !== JSON.stringify(shown)) {
    setShown(selected);
  }

  if (orders.isLoading || products.isLoading || suppliers.isLoading) {
    return <LoadingState label="Chargement des commandes…" />;
  }

  const status = (ORDER_STATUSES as string[]).includes(statusParam) ? statusParam : ALL_STATUSES;
  const filtersActive = query.trim() !== '' || status !== ALL_STATUSES;
  const listed = myOrders.filter(
    (o) =>
      (status === ALL_STATUSES || o.status === status) &&
      matchesQuery(query, o.orderNumber, o.customerName, supplierName(o), ...o.items.map((i) => i.name)),
  );

  const openForm = () => setForm((prev) => ({ open: true, key: prev.key + 1 }));

  const handleExport = () => {
    downloadCsv(`commandes-${toIsoDate(new Date())}.csv`, ordersToCsv(listed, supplierName));
    notify(`${formatCount(listed.length, 'commande exportée', 'commandes exportées')}.`, 'success');
  };

  const handleCreate = async (draft: OrderDraft) => {
    if (!user) return;
    const created = await createOrder({
      ...draft,
      orderNumber: `ORD-${Date.now()}`,
      status: 'En attente',
      createdBy: user.id,
      createdAt: new Date().toISOString(),
    }).unwrap();
    setForm((prev) => ({ ...prev, open: false }));
    notify(`Commande ${created.orderNumber} envoyée.`, 'success');
  };

  const handleStatusChange = async (order: OrderData, next: OrderStatus) => {
    try {
      // Same as before the redesign: store the total recomputed from the lines when there is one.
      const recalculated = calculateOrderTotal(order.items);
      await updateOrder({
        id: order.id,
        order: { status: next, totalAmount: recalculated > 0 ? recalculated : order.totalAmount },
      }).unwrap();
      notify(`${order.orderNumber}\u00A0: ${statusLabel(next).toLowerCase()}.`, 'success');
    } catch (error) {
      notify(writeErrorMessage(error, 'Le statut n’a pas pu être modifié. Réessayez.'), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Commandes"
        description={
          isAdmin ? 'Toutes les commandes, leur montant et leur avancement.' : 'Vos commandes et leur avancement.'
        }
        actions={
          <>
            <Button variant="outlined" startIcon={<Download />} onClick={handleExport} disabled={listed.length === 0}>
              Exporter en CSV
            </Button>
            {!isAdmin && (
              <Button variant="contained" startIcon={<Add />} onClick={openForm}>
                Passer une commande
              </Button>
            )}
          </>
        }
      />

      {(orders.isError || products.isError || suppliers.isError) && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => [orders, products, suppliers].forEach((q) => q.isError && q.refetch())}
            >
              Réessayer
            </Button>
          }
        >
          Une partie des données n’a pas pu être chargée.
        </Alert>
      )}

      <Box
        role="search"
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) 14rem' }, gap: 2, mb: 2 }}
      >
        <TextField
          type="search"
          label="Rechercher"
          placeholder={
            isAdmin ? 'N° de commande, client, fournisseur ou produit…' : 'N° de commande, fournisseur ou produit…'
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{
            htmlInput: { spellCheck: false, autoComplete: 'off' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        <TextField select label="Statut" value={status} onChange={(e) => setStatus(e.target.value)}>
          <MenuItem value={ALL_STATUSES}>Tous les statuts</MenuItem>
          {ORDER_STATUSES.map((s) => (
            <MenuItem key={s} value={s}>
              {statusLabel(s)}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      <Box
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, minHeight: 36, mb: 1 }}
      >
        <Typography role="status" variant="body2" color="text.secondary">
          {filtersActive
            ? `${formatNumber(listed.length)} sur ${formatCount(myOrders.length, 'commande', 'commandes')}`
            : formatCount(myOrders.length, 'commande', 'commandes')}
        </Typography>
        {filtersActive && (
          <Button size="small" onClick={clearFilters}>
            Effacer les filtres
          </Button>
        )}
      </Box>

      <Paper sx={{ overflow: 'hidden' }}>
        {listed.length === 0 ? (
          myOrders.length === 0 ? (
            <EmptyState
              title={isAdmin ? 'Aucune commande' : 'Vous n’avez pas encore passé de commande'}
              description={
                isAdmin
                  ? 'Les commandes passées par les utilisateurs apparaîtront ici.'
                  : 'Choisissez un fournisseur et des produits\u00A0: la commande apparaîtra ici avec son statut.'
              }
              action={
                !isAdmin && (
                  <Button variant="outlined" startIcon={<Add />} onClick={openForm}>
                    Passer une commande
                  </Button>
                )
              }
            />
          ) : (
            <EmptyState
              title="Aucune commande ne correspond"
              description="Essayez un autre mot, ou un autre statut."
              action={
                <Button variant="outlined" onClick={clearFilters}>
                  Effacer les filtres
                </Button>
              }
            />
          )
        ) : (
          <OrdersTable
            orders={listed}
            isAdmin={isAdmin}
            selectedId={selectedId}
            supplierName={supplierName}
            onOpen={(order) => setSelectedId(String(order.id))}
          />
        )}
      </Paper>

      <Drawer
        anchor="right"
        open={Boolean(selected)}
        onClose={() => setSelectedId('')}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': sheetTitleId,
            sx: { width: { xs: '100%', sm: 480 }, overscrollBehavior: 'contain' },
          },
        }}
      >
        {shown && (
          <OrderSheet
            order={shown}
            supplierName={supplierName(shown)}
            titleId={sheetTitleId}
            canEditStatus={isAdmin}
            statusSaving={isUpdating}
            onStatusChange={(next) => handleStatusChange(shown, next)}
            onClose={() => setSelectedId('')}
          />
        )}
      </Drawer>

      {!isAdmin && (
        <OrderFormDialog
          key={form.key}
          open={form.open}
          suppliers={supplierList}
          products={productList}
          onSave={handleCreate}
          onClose={() => setForm((prev) => ({ ...prev, open: false }))}
        />
      )}
    </>
  );
}
