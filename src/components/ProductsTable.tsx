import {
  Box,
  IconButton,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import type { ProductData } from '../utils/api';
import { formatCurrency } from '../utils/format';
import { StockGauge, visuallyHidden } from './ui';
import { fontMono } from '../theme';

interface ProductsTableProps {
  products: ProductData[];
  /** Supplier names by id. */
  supplierName: Map<string, string>;
  /** Admins see links to suppliers and the edit and delete buttons. */
  isAdmin: boolean;
  onEdit: (product: ProductData) => void;
  onDelete: (product: ProductData) => void;
}

/** The product list: SKU, name, category, stock level, price and supplier. */
export default function ProductsTable({ products, supplierName, isAdmin, onEdit, onDelete }: ProductsTableProps) {
  return (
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
          {products.map((product) => {
            const supplier = product.supplierId != null ? supplierName.get(String(product.supplierId)) : undefined;
            return (
              <TableRow key={product.id} hover>
                <TableCell translate="no" sx={{ fontFamily: fontMono, fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>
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
                      <IconButton aria-label={`Modifier ${product.name}`} onClick={() => onEdit(product)}>
                        <EditOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Supprimer">
                      <IconButton aria-label={`Supprimer ${product.name}`} onClick={() => onDelete(product)}>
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
  );
}
