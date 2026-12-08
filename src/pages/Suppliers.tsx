import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemButton,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import Add from '@mui/icons-material/Add';
import Close from '@mui/icons-material/Close';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import {
  useCreateSupplierMutation,
  useDeleteSupplierMutation,
  useGetProductsQuery,
  useGetSuppliersQuery,
  useUpdateSupplierMutation,
} from '../store/api';
import { calculateSupplierProductsCount, sameId } from '../utils/api';
import type { ProductData, SupplierData } from '../utils/api';
import { formatNumber } from '../utils/format';
import { useSearchParam } from '../utils/useSearchParam';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  StatCard,
  StatusChip,
  StockGauge,
  SUPPLIER_STATUSES,
  statusLabel,
  useNotify,
  visuallyHidden,
} from '../components/ui';
import type { SupplierStatus } from '../components/ui';
import SupplierFormDialog from '../components/SupplierFormDialog';
import type { SupplierInput } from '../components/SupplierFormDialog';

type Supplier = SupplierData & { productsCount: number };

const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n > 1 ? many : one}`;
const formatRating = (rating: unknown) =>
  `${(Number(rating) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} / 5`;
const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

/** One label/value line of the supplier sheet. */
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

interface SupplierSheetProps {
  supplier: Supplier;
  products: ProductData[];
  statusSaving: boolean;
  onStatusChange: (status: SupplierStatus) => void;
  onDelete: () => void;
  onClose: () => void;
  titleId: string;
}

/** The supplier's details, its products and its admin actions, in a side panel. */
function SupplierSheet({ supplier, products, statusSaving, onStatusChange, onDelete, onClose, titleId }: SupplierSheetProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 3, pb: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id={titleId} variant="h5" component="h2" sx={{ overflowWrap: 'anywhere' }}>
            {supplier.name}
          </Typography>
          <StatusChip status={supplier.status} sx={{ mt: 1 }} />
        </Box>
        <IconButton aria-label="Fermer la fiche" onClick={onClose} edge="end">
          <Close />
        </IconButton>
      </Box>

      <Divider />

      <Box sx={{ px: 3, py: 2 }}>
        <Box component="dl" sx={{ m: 0 }}>
          <Detail label="E-mail">
            {supplier.email ? <Link href={`mailto:${supplier.email}`}>{supplier.email}</Link> : '—'}
          </Detail>
          <Detail label="Téléphone">
            {supplier.phone ? <Link href={`tel:${supplier.phone.replace(/\s+/g, '')}`}>{supplier.phone}</Link> : '—'}
          </Detail>
          <Detail label="Adresse">{supplier.address || '—'}</Detail>
          <Detail label="Note">{formatRating(supplier.rating)}</Detail>
          <Detail label="Délai de livraison">{plural(Number(supplier.leadTime) || 0, 'jour', 'jours')}</Detail>
        </Box>
      </Box>

      <Divider />

      <Box sx={{ pt: 2 }}>
        <Typography variant="subtitle1" component="h3" sx={{ px: 3, mb: 1 }}>
          Produits fournis ({formatNumber(products.length)})
        </Typography>
        {products.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ px: 3, pb: 2 }}>
            Aucun produit n’est rattaché à ce fournisseur.
          </Typography>
        ) : (
          <List disablePadding>
            {products.map((product) => (
              <ListItem key={product.id} disablePadding>
                <ListItemButton
                  component={RouterLink}
                  to={`/app/products?q=${encodeURIComponent(product.name)}`}
                  sx={{ px: 3, py: 1, gap: 2, flexWrap: 'wrap', borderRadius: 0 }}
                >
                  <Typography variant="body2" sx={{ flex: '1 1 8rem', fontWeight: 500, overflowWrap: 'anywhere' }}>
                    {product.name}
                  </Typography>
                  <StockGauge quantity={product.quantity} reorderPoint={product.reorderPoint} width={64} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}
      </Box>

      <Box sx={{ mt: 'auto', p: 3, display: 'grid', gap: 2, borderTop: 1, borderColor: 'divider' }}>
        <TextField
          select
          label="Statut"
          value={supplier.status}
          disabled={statusSaving}
          onChange={(e) => onStatusChange(e.target.value as SupplierStatus)}
          helperText="Un fournisseur suspendu reste visible, mais signale qu’il ne faut plus commander chez lui."
        >
          {SUPPLIER_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>
              {statusLabel(status)}
            </MenuItem>
          ))}
        </TextField>
        <Button color="error" variant="outlined" startIcon={<DeleteOutline />} onClick={onDelete} sx={{ justifySelf: 'start' }}>
          Supprimer le fournisseur
        </Button>
      </Box>
    </Box>
  );
}

export default function Suppliers() {
  const notify = useNotify();
  const sheetTitleId = useId();
  const suppliers = useGetSuppliersQuery();
  const products = useGetProductsQuery();
  const [createSupplier] = useCreateSupplierMutation();
  const [updateSupplier, { isLoading: isUpdating }] = useUpdateSupplierMutation();
  const [deleteSupplier, { isLoading: isDeleting }] = useDeleteSupplierMutation();

  const [selectedId, setSelectedId] = useSearchParam('fournisseur');
  const [form, setForm] = useState({ open: false, key: 0 });
  const [toDelete, setToDelete] = useState<Supplier | null>(null);
  // Keeps the sheet's content on screen while it slides out.
  const [shown, setShown] = useState<Supplier | null>(null);

  const productList = products.data ?? [];
  // Count from the products themselves, so the figure is right even if a stored count is stale.
  const supplierList: Supplier[] = (suppliers.data ?? []).map((s) => ({
    ...s,
    productsCount: calculateSupplierProductsCount(s.id, productList),
  }));
  const selected = selectedId ? supplierList.find((s) => sameId(s.id, selectedId)) : undefined;
  if (selected && JSON.stringify(selected) !== JSON.stringify(shown)) {
    setShown(selected);
  }

  if (suppliers.isLoading || products.isLoading) {
    return <LoadingState label="Chargement des fournisseurs…" />;
  }

  const active = supplierList.filter((s) => s.status === 'Actif').length;
  const toWatch = supplierList.length - active;
  const averageRating = average(supplierList.map((s) => Number(s.rating) || 0));
  const averageLeadTime = Math.round(average(supplierList.map((s) => Number(s.leadTime) || 0)));

  const handleCreate = async (input: SupplierInput) => {
    await createSupplier({ ...input, productsCount: 0 }).unwrap();
    setForm((prev) => ({ ...prev, open: false }));
    notify(`« ${input.name} » ajouté aux fournisseurs.`, 'success');
  };

  const handleStatusChange = async (supplier: Supplier, status: SupplierStatus) => {
    try {
      await updateSupplier({ id: supplier.id, supplier: { status } }).unwrap();
      notify(`${supplier.name} : ${statusLabel(status).toLowerCase()}.`, 'success');
    } catch {
      notify('Le statut n’a pas pu être modifié. Réessayez.', 'error');
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    const supplier = toDelete;
    try {
      await deleteSupplier(supplier.id).unwrap();
      setToDelete(null);
      if (sameId(supplier.id, selectedId)) setSelectedId('');
      notify(`« ${supplier.name} » supprimé.`, 'success');
    } catch {
      notify('Le fournisseur n’a pas pu être supprimé. Réessayez.', 'error');
    }
  };

  const sheetProducts = shown ? productList.filter((p) => sameId(p.supplierId, shown.id)) : [];

  return (
    <>
      <PageHeader
        title="Fournisseurs"
        description="Les partenaires qui livrent le stock : leurs coordonnées, leurs délais et leur statut."
        actions={
          <Button variant="contained" startIcon={<Add />} onClick={() => setForm((prev) => ({ open: true, key: prev.key + 1 }))}>
            Ajouter un fournisseur
          </Button>
        }
      />

      {(suppliers.isError || products.isError) && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                if (suppliers.isError) suppliers.refetch();
                if (products.isError) products.refetch();
              }}
            >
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
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2, mb: 3 }}
      >
        <StatCard label="Fournisseurs" value={formatNumber(supplierList.length)} hint={plural(active, 'actif', 'actifs')} />
        <StatCard
          label="À surveiller"
          value={formatNumber(toWatch)}
          tone={toWatch > 0 ? 'warning' : 'default'}
          hint="Sous surveillance ou suspendus"
        />
        <StatCard label="Note moyenne" value={supplierList.length ? formatRating(averageRating) : '—'} />
        <StatCard
          label="Délai moyen"
          value={supplierList.length ? plural(averageLeadTime, 'jour', 'jours') : '—'}
          hint="De la commande à la livraison"
        />
      </Box>

      <Paper sx={{ overflow: 'hidden' }}>
        {supplierList.length === 0 ? (
          <EmptyState
            title="Aucun fournisseur"
            description="Ajoutez un fournisseur pour pouvoir lui rattacher des produits."
            action={
              <Button variant="outlined" startIcon={<Add />} onClick={() => setForm((prev) => ({ open: true, key: prev.key + 1 }))}>
                Ajouter un fournisseur
              </Button>
            }
          />
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 720 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Fournisseur</TableCell>
                  <TableCell>Téléphone</TableCell>
                  <TableCell align="right">Note</TableCell>
                  <TableCell align="right">Produits</TableCell>
                  <TableCell align="right">Délai</TableCell>
                  <TableCell>Statut</TableCell>
                  {/* Positioned, so the hidden label stays inside the scrolling table. */}
                  <TableCell align="right" sx={{ position: 'relative' }}>
                    <Box component="span" sx={visuallyHidden}>
                      Actions
                    </Box>
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {supplierList.map((supplier) => (
                  <TableRow key={supplier.id} hover selected={sameId(supplier.id, selectedId)}>
                    <TableCell>
                      <Link
                        component="button"
                        type="button"
                        onClick={() => setSelectedId(String(supplier.id))}
                        aria-haspopup="dialog"
                        sx={{ fontWeight: 500, textAlign: 'left', overflowWrap: 'anywhere' }}
                      >
                        {supplier.name}
                      </Link>
                      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                        {supplier.email}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{supplier.phone || '—'}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {formatRating(supplier.rating)}
                    </TableCell>
                    <TableCell align="right">{formatNumber(supplier.productsCount)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {plural(Number(supplier.leadTime) || 0, 'jour', 'jours')}
                    </TableCell>
                    <TableCell>
                      <StatusChip status={supplier.status} />
                    </TableCell>
                    <TableCell align="right" sx={{ py: 0.5 }}>
                      <Tooltip title="Supprimer">
                        <IconButton aria-label={`Supprimer ${supplier.name}`} onClick={() => setToDelete(supplier)}>
                          <DeleteOutline fontSize="small" />
                        </IconButton>
                      </Tooltip>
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
            sx: { width: { xs: '100%', sm: 440 }, overscrollBehavior: 'contain' },
          },
        }}
      >
        {shown && (
          <SupplierSheet
            supplier={shown}
            products={sheetProducts}
            titleId={sheetTitleId}
            statusSaving={isUpdating}
            onStatusChange={(status) => handleStatusChange(shown, status)}
            onDelete={() => setToDelete(shown)}
            onClose={() => setSelectedId('')}
          />
        )}
      </Drawer>

      <SupplierFormDialog
        key={form.key}
        open={form.open}
        onSave={handleCreate}
        onClose={() => setForm((prev) => ({ ...prev, open: false }))}
      />

      <ConfirmDialog
        open={toDelete !== null}
        title={`Supprimer « ${toDelete?.name ?? ''} » ?`}
        description={
          toDelete && toDelete.productsCount > 0
            ? `${plural(toDelete.productsCount, 'produit n’aura', 'produits n’auront')} plus de fournisseur. Cette action est définitive.`
            : 'Cette action est définitive.'
        }
        confirmLabel="Supprimer le fournisseur"
        destructive
        loading={isDeleting}
        onConfirm={handleDelete}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
