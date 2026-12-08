import { useId, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Drawer,
  IconButton,
  Link,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import Add from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import {
  useCreateSupplierMutation,
  useDeleteSupplierMutation,
  useGetProductsQuery,
  useGetSuppliersQuery,
  useUpdateSupplierMutation,
} from '../store/api';
import { writeErrorMessage } from '../utils/apiError';
import { calculateSupplierProductsCount, sameId } from '../utils/api';
import type { SupplierData } from '../utils/api';
import { formatCount, formatNumber, formatRating } from '../utils/format';
import { useSearchParam } from '../utils/useSearchParam';
import {
  ConfirmDialog,
  EmptyState,
  LoadingState,
  PageHeader,
  StatCard,
  StatusChip,
  statusLabel,
  useNotify,
  visuallyHidden,
} from '../components/ui';
import type { SupplierStatus } from '../components/ui';
import SupplierFormDialog from '../components/SupplierFormDialog';
import type { SupplierInput } from '../components/SupplierFormDialog';
import SupplierSheet from '../components/SupplierSheet';

type Supplier = SupplierData & { productsCount: number };

const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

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
    notify(`«\u00A0${input.name}\u00A0» ajouté aux fournisseurs.`, 'success');
  };

  const handleStatusChange = async (supplier: Supplier, status: SupplierStatus) => {
    try {
      await updateSupplier({ id: supplier.id, supplier: { status } }).unwrap();
      notify(`${supplier.name}\u00A0: ${statusLabel(status).toLowerCase()}.`, 'success');
    } catch (error) {
      notify(writeErrorMessage(error, 'Le statut n’a pas pu être modifié. Réessayez.'), 'error');
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    const supplier = toDelete;
    try {
      await deleteSupplier(supplier.id).unwrap();
      setToDelete(null);
      if (sameId(supplier.id, selectedId)) setSelectedId('');
      notify(`«\u00A0${supplier.name}\u00A0» supprimé.`, 'success');
    } catch (error) {
      notify(writeErrorMessage(error, 'Le fournisseur n’a pas pu être supprimé. Réessayez.'), 'error');
    }
  };

  const sheetProducts = shown ? productList.filter((p) => sameId(p.supplierId, shown.id)) : [];

  return (
    <>
      <PageHeader
        title="Fournisseurs"
        description={'Les partenaires qui livrent le stock\u00A0: leurs coordonnées, leurs délais et leur statut.'}
        actions={
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setForm((prev) => ({ open: true, key: prev.key + 1 }))}
          >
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
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 2,
          mb: 3,
        }}
      >
        <StatCard
          label="Fournisseurs"
          value={formatNumber(supplierList.length)}
          hint={formatCount(active, 'actif', 'actifs')}
        />
        <StatCard
          label="À surveiller"
          value={formatNumber(toWatch)}
          tone={toWatch > 0 ? 'warning' : 'default'}
          hint="Sous surveillance ou suspendus"
        />
        <StatCard label="Note moyenne" value={supplierList.length ? formatRating(averageRating) : '—'} />
        <StatCard
          label="Délai moyen"
          value={supplierList.length ? formatCount(averageLeadTime, 'jour', 'jours') : '—'}
          hint="De la commande à la livraison"
        />
      </Box>

      <Paper sx={{ overflow: 'hidden' }}>
        {supplierList.length === 0 ? (
          <EmptyState
            title="Aucun fournisseur"
            description="Ajoutez un fournisseur pour pouvoir lui rattacher des produits."
            action={
              <Button
                variant="outlined"
                startIcon={<Add />}
                onClick={() => setForm((prev) => ({ open: true, key: prev.key + 1 }))}
              >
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
                      {formatCount(Number(supplier.leadTime) || 0, 'jour', 'jours')}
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
        title={`Supprimer «\u00A0${toDelete?.name ?? ''}\u00A0»\u00A0?`}
        description={
          toDelete && toDelete.productsCount > 0
            ? `${formatCount(toDelete.productsCount, 'produit n’aura', 'produits n’auront')} plus de fournisseur. Cette action est définitive.`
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
