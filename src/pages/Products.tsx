import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  IconButton,
  InputAdornment,
  Link,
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
import { useDispatch } from 'react-redux';
import Add from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import Search from '@mui/icons-material/Search';
import { useAuth } from '../contexts/useAuth';
import {
  api,
  useCreateProductMutation,
  useDeleteProductMutation,
  useGetProductsQuery,
  useGetSuppliersQuery,
  useUpdateProductMutation,
} from '../store/api';
import { sameId, updateSupplierProductsCount } from '../utils/api';
import type { Id, ProductData } from '../utils/api';
import { formatCurrency, formatNumber } from '../utils/format';
import { matchesQuery } from '../utils/search';
import { categoryKey, countByCategory } from '../utils/stats';
import { getStockLevel } from '../utils/stock';
import { useSearchParam } from '../utils/useSearchParam';
import { ConfirmDialog, EmptyState, LoadingState, PageHeader, StockGauge, useNotify, visuallyHidden } from '../components/ui';
import ProductFormDialog from '../components/ProductFormDialog';
import type { ProductInput } from '../components/ProductFormDialog';
import { fontMono } from '../theme';

const ALL_CATEGORIES = 'toutes';
const STOCK_FILTERS = [
  { value: 'tous', label: 'Tous les niveaux' },
  { value: 'a-recommander', label: 'À recommander' },
  { value: 'rupture', label: 'En rupture' },
] as const;

function matchesStockFilter(product: ProductData, filter: string): boolean {
  const level = getStockLevel(product.quantity, product.reorderPoint);
  if (filter === 'a-recommander') return level !== 'ok';
  if (filter === 'rupture') return level === 'out';
  return true;
}

const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n > 1 ? many : one}`;

export default function Products() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const notify = useNotify();
  const dispatch = useDispatch();

  const products = useGetProductsQuery();
  const suppliers = useGetSuppliersQuery();
  const [createProduct] = useCreateProductMutation();
  const [updateProduct] = useUpdateProductMutation();
  const [deleteProduct, { isLoading: isDeleting }] = useDeleteProductMutation();

  const [query, setQuery] = useSearchParam('q');
  const [categoryParam, setCategory] = useSearchParam('categorie', ALL_CATEGORIES);
  const [stockParam, setStock] = useSearchParam('stock', 'tous');

  // The form remounts with a new key on each opening, so it starts from the right product.
  const [form, setForm] = useState<{ open: boolean; key: number; product: ProductData | null }>({
    open: false,
    key: 0,
    product: null,
  });
  const [toDelete, setToDelete] = useState<ProductData | null>(null);

  if (products.isLoading || suppliers.isLoading) {
    return <LoadingState label="Chargement des produits…" />;
  }

  const productList = products.data ?? [];
  const supplierList = suppliers.data ?? [];
  const supplierName = new Map(supplierList.map((s) => [String(s.id), s.name]));
  const categories = countByCategory(productList);

  // Ignore values from an old link that no longer match an option.
  const category = categories.some((c) => c.key === categoryParam) ? categoryParam : ALL_CATEGORIES;
  const stock = STOCK_FILTERS.some((f) => f.value === stockParam) ? stockParam : 'tous';
  const filtersActive = query.trim() !== '' || category !== ALL_CATEGORIES || stock !== 'tous';

  const visible = productList.filter(
    (p) =>
      matchesQuery(query, p.name, p.description, `SKU-${p.id}`) &&
      (category === ALL_CATEGORIES || categoryKey(p.category) === category) &&
      matchesStockFilter(p, stock),
  );

  const clearFilters = () => {
    setQuery('');
    setCategory(ALL_CATEGORIES);
    setStock('tous');
  };

  const openForm = (product: ProductData | null) => setForm((prev) => ({ open: true, key: prev.key + 1, product }));
  const closeForm = () => setForm((prev) => ({ ...prev, open: false }));

  // Each supplier stores how many products it supplies; recount the ones a change touched.
  const syncSupplierCounts = async (supplierIds: (Id | null | undefined)[], nextProducts: ProductData[]) => {
    // Skip ids of suppliers that were deleted since: there is no count left to update.
    const ids = [...new Set(supplierIds.filter((id) => supplierName.has(String(id))).map(String))];
    await Promise.all(ids.map((id) => updateSupplierProductsCount(id, nextProducts)));
    dispatch(api.util.invalidateTags(['Supplier']));
  };

  const handleSave = async (input: ProductInput) => {
    const editing = form.product;
    if (editing) {
      await updateProduct({ id: editing.id, product: input }).unwrap();
      closeForm();
      notify(`« ${input.name} » enregistré.`, 'success');
      const next = productList.map((p) => (sameId(p.id, editing.id) ? { ...p, ...input } : p));
      await syncSupplierCounts([editing.supplierId, input.supplierId], next);
    } else {
      const created = await createProduct(input).unwrap();
      closeForm();
      notify(`« ${input.name} » ajouté au catalogue.`, 'success');
      await syncSupplierCounts([input.supplierId], [...productList, created]);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    const product = toDelete;
    try {
      await deleteProduct(product.id).unwrap();
      setToDelete(null);
      notify(`« ${product.name} » supprimé.`, 'success');
      await syncSupplierCounts(
        [product.supplierId],
        productList.filter((p) => !sameId(p.id, product.id)),
      );
    } catch {
      notify('Le produit n’a pas pu être supprimé. Réessayez.', 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Produits"
        description="Le catalogue, le stock de chaque produit et son fournisseur."
        actions={
          isAdmin && (
            <Button variant="contained" startIcon={<Add />} onClick={() => openForm(null)}>
              Ajouter un produit
            </Button>
          )
        }
      />

      {(products.isError || suppliers.isError) && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                if (products.isError) products.refetch();
                if (suppliers.isError) suppliers.refetch();
              }}
            >
              Réessayer
            </Button>
          }
        >
          {products.isError ? 'Les produits n’ont pas pu être chargés.' : 'Les noms des fournisseurs n’ont pas pu être chargés.'}
        </Alert>
      )}

      <Box
        role="search"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'minmax(0, 1fr) 15rem 13rem' },
          gap: 2,
          mb: 2,
        }}
      >
        <TextField
          type="search"
          label="Rechercher"
          placeholder="Nom, description ou SKU…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          sx={{ gridColumn: { sm: '1 / -1', md: 'auto' } }}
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
        <TextField select label="Catégorie" value={category} onChange={(e) => setCategory(e.target.value)}>
          <MenuItem value={ALL_CATEGORIES}>Toutes les catégories</MenuItem>
          {categories.map((c) => (
            <MenuItem key={c.key} value={c.key}>
              {c.label} ({formatNumber(c.value)})
            </MenuItem>
          ))}
        </TextField>
        <TextField select label="Niveau de stock" value={stock} onChange={(e) => setStock(e.target.value)}>
          {STOCK_FILTERS.map((f) => (
            <MenuItem key={f.value} value={f.value}>
              {f.label}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, minHeight: 36, mb: 1 }}>
        <Typography role="status" variant="body2" color="text.secondary">
          {filtersActive
            ? `${formatNumber(visible.length)} sur ${plural(productList.length, 'produit', 'produits')}`
            : plural(productList.length, 'produit', 'produits')}
        </Typography>
        {filtersActive && (
          <Button size="small" onClick={clearFilters}>
            Effacer les filtres
          </Button>
        )}
      </Box>

      <Paper sx={{ overflow: 'hidden' }}>
        {visible.length === 0 ? (
          productList.length === 0 ? (
            <EmptyState
              title="Aucun produit"
              description={isAdmin ? 'Ajoutez un premier produit pour suivre son stock.' : 'Le catalogue est vide pour le moment.'}
              action={
                isAdmin && (
                  <Button variant="outlined" startIcon={<Add />} onClick={() => openForm(null)}>
                    Ajouter un produit
                  </Button>
                )
              }
            />
          ) : (
            <EmptyState
              title="Aucun produit ne correspond"
              description="Essayez un autre mot, ou une autre catégorie."
              action={
                <Button variant="outlined" onClick={clearFilters}>
                  Effacer les filtres
                </Button>
              }
            />
          )
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: isAdmin ? 900 : 820 }}>
              <TableHead>
                <TableRow>
                  <TableCell>SKU</TableCell>
                  <TableCell>Produit</TableCell>
                  <TableCell>Catégorie</TableCell>
                  <TableCell>Stock</TableCell>
                  <TableCell align="right">Prix unitaire</TableCell>
                  <TableCell>Fournisseur</TableCell>
                  {/* Positioned, so the hidden label stays inside the scrolling table. */}
                  {isAdmin && (
                    <TableCell align="right" sx={{ position: 'relative' }}>
                      <Box component="span" sx={visuallyHidden}>
                        Actions
                      </Box>
                    </TableCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((product) => {
                  const supplier = product.supplierId != null ? supplierName.get(String(product.supplierId)) : undefined;
                  return (
                    <TableRow key={product.id} hover>
                      <TableCell sx={{ fontFamily: fontMono, fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>
                        SKU-{product.id}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 280 }}>
                        <Typography sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{product.name}</Typography>
                        {product.description && (
                          <Typography variant="body2" color="text.secondary" noWrap title={product.description}>
                            {product.description}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{product.category}</TableCell>
                      <TableCell>
                        <StockGauge quantity={product.quantity} reorderPoint={product.reorderPoint} width={72} />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {formatCurrency(product.price)}
                      </TableCell>
                      <TableCell>
                        {supplier === undefined ? (
                          <Typography variant="body2" color="text.secondary">
                            Aucun
                          </Typography>
                        ) : isAdmin ? (
                          <Link
                            component={RouterLink}
                            to={`/app/suppliers?fournisseur=${encodeURIComponent(String(product.supplierId))}`}
                          >
                            {supplier}
                          </Link>
                        ) : (
                          supplier
                        )}
                      </TableCell>
                      {isAdmin && (
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap', py: 0.5 }}>
                          <Tooltip title="Modifier">
                            <IconButton aria-label={`Modifier ${product.name}`} onClick={() => openForm(product)}>
                              <EditOutlined fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Supprimer">
                            <IconButton aria-label={`Supprimer ${product.name}`} onClick={() => setToDelete(product)}>
                              <DeleteOutline fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {isAdmin && (
        <>
          <ProductFormDialog
            key={form.key}
            open={form.open}
            product={form.product}
            suppliers={supplierList}
            categories={categories.map((c) => c.label)}
            onSave={handleSave}
            onClose={closeForm}
          />
          <ConfirmDialog
            open={toDelete !== null}
            title={`Supprimer « ${toDelete?.name ?? ''} » ?`}
            description="Le produit sera retiré du catalogue. Cette action est définitive."
            confirmLabel="Supprimer le produit"
            destructive
            loading={isDeleting}
            onConfirm={handleDelete}
            onClose={() => setToDelete(null)}
          />
        </>
      )}
    </>
  );
}
