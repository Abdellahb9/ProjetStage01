import { Link, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { sameId } from '../utils/api';
import type { OrderData } from '../utils/api';
import { formatCurrency, formatDate, formatNumber } from '../utils/format';
import { StatusChip } from './ui';
import { fontMono } from '../theme';

const itemCount = (order: OrderData) => order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);

interface OrdersTableProps {
  orders: OrderData[];
  /** Admins also see the customer. */
  isAdmin: boolean;
  /** The order open in the side panel, highlighted in the list. */
  selectedId: string;
  supplierName: (order: OrderData) => string;
  onOpen: (order: OrderData) => void;
}

/** The order list: number and date, customer, supplier, items, amount, delivery and status. */
export default function OrdersTable({ orders, isAdmin, selectedId, supplierName, onOpen }: OrdersTableProps) {
  return (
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
          {orders.map((order) => (
            <TableRow key={order.id} hover selected={sameId(order.id, selectedId)}>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                <Link
                  component="button"
                  type="button"
                  onClick={() => onOpen(order)}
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
  );
}
