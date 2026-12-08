import {
  Box,
  Divider,
  IconButton,
  Link,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import Close from '@mui/icons-material/Close';
import type { OrderData } from '../utils/api';
import { formatCurrency, formatDate, formatNumber } from '../utils/format';
import { DetailRow, ORDER_STATUSES, StatusChip, statusLabel } from './ui';
import type { OrderStatus } from './ui';
import { fontMono } from '../theme';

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
export default function OrderSheet({
  order,
  supplierName,
  canEditStatus,
  statusSaving,
  onStatusChange,
  onClose,
  titleId,
}: OrderSheetProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, p: 3, pb: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            id={titleId}
            variant="h5"
            component="h2"
            translate="no"
            sx={{ fontFamily: fontMono, fontWeight: 500, overflowWrap: 'anywhere' }}
          >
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
        <DetailRow label="Passée le">{formatDate(order.createdAt)}</DetailRow>
        <DetailRow label="Livraison prévue">{formatDate(order.expectedDate)}</DetailRow>
        <DetailRow label="Fournisseur">{supplierName}</DetailRow>
        {order.customerName && <DetailRow label="Client">{order.customerName}</DetailRow>}
        {order.customerPhone && (
          <DetailRow label="Téléphone">
            <Link href={`tel:${order.customerPhone.replace(/\s+/g, '')}`}>{order.customerPhone}</Link>
          </DetailRow>
        )}
        {order.customerAddress && <DetailRow label="Adresse">{order.customerAddress}</DetailRow>}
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
              <TableCell
                sx={{ pl: 3, color: 'text.primary', fontWeight: 600, fontSize: '0.9375rem', borderBottom: 0 }}
                colSpan={2}
              >
                Total
              </TableCell>
              <TableCell
                align="right"
                sx={{
                  pr: 3,
                  color: 'text.primary',
                  fontWeight: 600,
                  fontSize: '0.9375rem',
                  whiteSpace: 'nowrap',
                  borderBottom: 0,
                }}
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
