import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  Link,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableFooter,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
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
import { formatCount, formatCurrency, formatDate, formatNumber, toIsoDate } from '../utils/format';
import { matchesQuery } from '../utils/search';
import { visibleOrders } from '../utils/stats';
import { useClearSearchParams, useSearchParam } from '../utils/useSearchParam';
import {
  EmptyState,
  LoadingState,
  ORDER_STATUSES,
  PageHeader,
  StatusChip,
  statusLabel,
  useNotify,
} from '../components/ui';
import type { OrderStatus } from '../components/ui';
import OrderFormDialog from '../components/OrderFormDialog';
import type { OrderDraft } from '../components/OrderFormDialog';
import { fontMono } from '../theme';

const ALL_STATUSES = 'tous';
const itemCount = (order: OrderData) => order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

/** One label/value line of the order sheet. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '9rem minmax(0, 1fr)', gap: 2, py: 0.75 }}>
      <Typography component="dt" variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}

interface OrderSheetProps {
  order: OrderData;
  supplierName: string;
  canEditStatus: boolean;
  statusSaving: boolean;
  onStatusChange: (status: OrderStatus) => void;
  onClose: () => void;
  titleId: string;
}

/** An order's details and lines in a side panel; admins change its status here. */
function OrderSheet({ order, supplierName, canEditStatus, statusSaving, onStatusChange, onClose, titleId }: OrderSheetProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 3, pb: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id={titleId} variant="h5" component="h2" translate="no" sx={{ fontFamily: fontMono, fontWeight: 500, overflowWrap: 'anywhere' }}>
            {order.orderNumber}
          </Typography>
          <StatusChip status={order.status} sx={{ mt: 1 }} />
        </Box>
        <IconButton aria-label="Fermer le détail" onClick={onClose} edge="end">
          <Close />
        </IconButton>
      </Box>

      <Divider />

      <Box component="dl" sx={{ m: 0, px: 3, py: 2 }}>
        <Detail label="Passée le">{formatDate(order.createdAt)}</Detail>
        <Detail label="Livraison prévue">{formatDate(order.expectedDate)}</Detail>
        <Detail label="Fournisseur">{supplierName}</Detail>
        {order.customerName && <Detail label="Client">{order.customerName}</Detail>}
        {order.customerPhone && (
          <Detail label="Téléphone">
            <Link href={`tel:${order.customerPhone.replace(/\s+/g, '')}`}>{order.customerPhone}</Link>
          </Detail>
        )}
        {order.customerAddress && <Detail label="Adresse">{order.customerAddress}</Detail>}
      </Box>

      <Divider />

      <Box sx={{ pt: 2 }}>
        <Typography variant="subtitle1" component="h3" sx={{ px: 3, mb: 1 }}>
          Articles
        </Typography>
        <Table size="small" aria-label={`Articles de la commande ${order.orderNumber}`}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ pl: 3 }}>Produit</TableCell>
              <TableCell align="right">Qté</TableCell>
              <TableCell align="right" sx={{ pr: 3 }}>
                Sous-total
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {order.items.map((item, index) => (
              <TableRow key={`${item.productId}-${index}`}>
                <TableCell sx={{ pl: 3 }}>
                  {item.name}
                  <Typography variant="body2" color="text.secondary">
                    {formatCurrency(item.unitPrice)} l’unité
                  </Typography>
                </TableCell>
                <TableCell align="right">{formatNumber(item.quantity)}</TableCell>
                <TableCell align="right" sx={{ pr: 3, whiteSpace: 'nowrap' }}>
                  {formatCurrency((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell sx={{ pl: 3, color: 'text.primary', fontWeight: 600, fontSize: '0.9375rem', borderBottom: 0 }} colSpan={2}>
                Total
              </TableCell>
              <TableCell
                align="right"
                sx={{ pr: 3, color: 'text.primary', fontWeight: 600, fontSize: '0.9375rem', whiteSpace: 'nowrap', borderBottom: 0 }}
              >
                {formatCurrency(order.totalAmount)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Box>

      {canEditStatus && (
        <Box sx={{ mt: 'auto', p: 3, borderTop: 1, borderColor: 'divider' }}>
          <TextField
            select
            fullWidth
            label="Statut"
            value={order.status}
            disabled={statusSaving}
            onChange={(e) => onStatusChange(e.target.value as OrderStatus)}
          >
            {ORDER_STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {statusLabel(status)}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      )}
    </Box>
  );
}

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
        description={isAdmin ? 'Toutes les commandes, leur montant et leur avancement.' : 'Vos commandes et leur avancement.'}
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
          placeholder={isAdmin ? 'N° de commande, client, fournisseur ou produit…' : 'N° de commande, fournisseur ou produit…'}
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

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, minHeight: 36, mb: 1 }}>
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
          <TableContainer>
            <Table sx={{ minWidth: isAdmin ? 860 : 720 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Commande</TableCell>
                  {isAdmin && <TableCell>Client</TableCell>}
                  <TableCell>Fournisseur</TableCell>
                  <TableCell align="right">Articles</TableCell>
                  <TableCell align="right">Montant</TableCell>
                  <TableCell>Livraison prévue</TableCell>
                  <TableCell>Statut</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {listed.map((order) => (
                  <TableRow key={order.id} hover selected={sameId(order.id, selectedId)}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Link
                        component="button"
                        type="button"
                        onClick={() => setSelectedId(String(order.id))}
                        aria-haspopup="dialog"
                        translate="no"
                        sx={{ fontFamily: fontMono, fontSize: '0.875rem', textAlign: 'left' }}
                      >
                        {order.orderNumber}
                      </Link>
                      <Typography variant="body2" color="text.secondary">
                        Passée le {formatDate(order.createdAt)}
                      </Typography>
                    </TableCell>
                    {isAdmin && <TableCell>{order.customerName || '—'}</TableCell>}
                    <TableCell>{supplierName(order)}</TableCell>
                    <TableCell align="right">{formatNumber(itemCount(order))}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {formatCurrency(order.totalAmount)}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(order.expectedDate)}</TableCell>
                    <TableCell>
                      <StatusChip status={order.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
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
