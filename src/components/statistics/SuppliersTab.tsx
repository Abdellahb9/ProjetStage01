import { Box, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { calculateSupplierProductsCount } from '../../utils/api';
import type { ProductData, SupplierData } from '../../utils/api';
import { formatCount, formatNumber, formatRating } from '../../utils/format';
import { EmptyState, Panel, StatusChip } from '../ui';

export default function SuppliersTab({ suppliers, products }: { suppliers: SupplierData[]; products: ProductData[] }) {
  const ranked = [...suppliers].sort((a, b) => Number(b.rating) - Number(a.rating));
  return (
    <Panel title="Notes des fournisseurs" description="Note sur 5, du mieux noté au moins bien noté." flush>
      {ranked.length === 0 ? (
        <EmptyState title="Aucun fournisseur" />
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Fournisseur</TableCell>
                <TableCell>Note</TableCell>
                <TableCell align="right">Produits</TableCell>
                <TableCell align="right">Délai de livraison</TableCell>
                <TableCell>Statut</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {ranked.map((s) => {
                const rating = Math.min(5, Math.max(0, Number(s.rating) || 0));
                return (
                  <TableRow key={s.id}>
                    <TableCell component="th" scope="row" sx={{ fontWeight: 500 }}>
                      {s.name}
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, whiteSpace: 'nowrap' }}>
                        <Box
                          role="meter"
                          aria-label={`Note de ${s.name}`}
                          aria-valuemin={0}
                          aria-valuemax={5}
                          aria-valuenow={rating}
                          aria-valuetext={`${formatNumber(rating)} sur 5`}
                          sx={{ width: 80, height: 8, borderRadius: 999, bgcolor: 'chart.grid', overflow: 'hidden' }}
                        >
                          <Box sx={{ width: `${(rating / 5) * 100}%`, height: '100%', bgcolor: 'chart.series' }} />
                        </Box>
                        <span aria-hidden>{formatRating(rating)}</span>
                      </Box>
                    </TableCell>
                    <TableCell align="right">{formatNumber(calculateSupplierProductsCount(s.id, products))}</TableCell>
                    <TableCell align="right">{formatCount(Number(s.leadTime) || 0, 'jour', 'jours')}</TableCell>
                    <TableCell>
                      <StatusChip status={s.status} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      )}
    </Panel>
  );
}
