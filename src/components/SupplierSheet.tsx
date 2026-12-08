import {
  Box,
  Button,
  Divider,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemButton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import Close from '@mui/icons-material/Close';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import type { ProductData, SupplierData } from '../utils/api';
import { formatCount, formatNumber, formatRating } from '../utils/format';
import { DetailRow, StatusChip, StockGauge, SUPPLIER_STATUSES, statusLabel } from './ui';
import type { SupplierStatus } from './ui';

interface SupplierSheetProps {
  supplier: SupplierData;
  products: ProductData[];
  statusSaving: boolean;
  onStatusChange: (status: SupplierStatus) => void;
  onDelete: () => void;
  onClose: () => void;
  titleId: string;
}

/** The supplier's details, its products and its admin actions, in a side panel. */
export default function SupplierSheet({
  supplier,
  products,
  statusSaving,
  onStatusChange,
  onDelete,
  onClose,
  titleId,
}: SupplierSheetProps) {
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
          <DetailRow label="E-mail">
            {supplier.email ? <Link href={`mailto:${supplier.email}`}>{supplier.email}</Link> : '—'}
          </DetailRow>
          <DetailRow label="Téléphone">
            {supplier.phone ? <Link href={`tel:${supplier.phone.replace(/\s+/g, '')}`}>{supplier.phone}</Link> : '—'}
          </DetailRow>
          <DetailRow label="Adresse">{supplier.address || '—'}</DetailRow>
          <DetailRow label="Note">{formatRating(supplier.rating)}</DetailRow>
          <DetailRow label="Délai de livraison">
            {formatCount(Number(supplier.leadTime) || 0, 'jour', 'jours')}
          </DetailRow>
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
        <Button
          color="error"
          variant="outlined"
          startIcon={<DeleteOutline />}
          onClick={onDelete}
          sx={{ justifySelf: 'start' }}
        >
          Supprimer le fournisseur
        </Button>
      </Box>
    </Box>
  );
}
