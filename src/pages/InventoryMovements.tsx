import {
  Alert,
  Box,
  Button,
  InputAdornment,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import NorthEast from '@mui/icons-material/NorthEast';
import Search from '@mui/icons-material/Search';
import SouthWest from '@mui/icons-material/SouthWest';
import { useGetMovementsQuery, useGetProductsQuery } from '../store/api';
import type { InventoryMovement } from '../utils/api';
import { formatCount, formatDate, formatNumber } from '../utils/format';
import { matchesQuery } from '../utils/search';
import { useClearSearchParams, useSearchParam } from '../utils/useSearchParam';
import { EmptyState, LoadingState, PageHeader, StatCard } from '../components/ui';
import { fontMono } from '../theme';

const TYPE_FILTERS = [
  { value: 'tous', label: 'Entrées et sorties' },
  { value: 'entrees', label: 'Entrées' },
  { value: 'sorties', label: 'Sorties' },
] as const;

const unitsOf = (movements: InventoryMovement[]) => movements.reduce((sum, m) => sum + (Number(m.quantity) || 0), 0);

/** "Entrée" or "Sortie", with an arrow; the word is always written out, never color alone. */
function MovementType({ type }: { type: InventoryMovement['type'] }) {
  const isIn = type === 'IN';
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, whiteSpace: 'nowrap' }}>
      <Box aria-hidden sx={{ display: 'flex', color: isIn ? 'success.main' : 'text.secondary' }}>
        {isIn ? <SouthWest fontSize="small" /> : <NorthEast fontSize="small" />}
      </Box>
      {isIn ? 'Entrée' : 'Sortie'}
    </Box>
  );
}

export default function InventoryMovements() {
  const movements = useGetMovementsQuery();
  const products = useGetProductsQuery();
  const [query, setQuery] = useSearchParam('q');
  const [typeParam, setType] = useSearchParam('type', 'tous');
  const clearFilters = useClearSearchParams(['q', 'type']);

  if (movements.isLoading || products.isLoading) {
    return <LoadingState label="Chargement des mouvements…" />;
  }

  const productName = new Map((products.data ?? []).map((p) => [String(p.id), p.name]));
  const nameOf = (m: InventoryMovement) => productName.get(String(m.productId)) ?? 'Produit supprimé';
  const all = [...(movements.data ?? [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const type = TYPE_FILTERS.some((f) => f.value === typeParam) ? typeParam : 'tous';
  const filtersActive = query.trim() !== '' || type !== 'tous';
  const listed = all.filter(
    (m) =>
      (type === 'tous' || (type === 'entrees' ? m.type === 'IN' : m.type === 'OUT')) &&
      matchesQuery(query, nameOf(m), m.reference, m.notes),
  );
  const unitsIn = unitsOf(listed.filter((m) => m.type === 'IN'));
  const unitsOut = unitsOf(listed.filter((m) => m.type === 'OUT'));

  return (
    <>
      <PageHeader
        title="Mouvements de stock"
        description="Chaque entrée et sortie de stock, la plus récente en premier."
      />

      {(movements.isError || products.isError) && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                if (movements.isError) movements.refetch();
                if (products.isError) products.refetch();
              }}
            >
              Réessayer
            </Button>
          }
        >
          {movements.isError
            ? 'Les mouvements n’ont pas pu être chargés.'
            : 'Les noms des produits n’ont pas pu être chargés.'}
        </Alert>
      )}

      <Box
        role="search"
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) 14rem' }, gap: 2, mb: 3 }}
      >
        <TextField
          type="search"
          label="Rechercher"
          placeholder="Produit, référence ou note…"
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
        <TextField select label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          {TYPE_FILTERS.map((f) => (
            <MenuItem key={f.value} value={f.value}>
              {f.label}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      <Box
        component="section"
        aria-label="Totaux des mouvements listés"
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mb: 3 }}
      >
        <StatCard label="Unités entrées" value={formatNumber(unitsIn)} />
        <StatCard label="Unités sorties" value={formatNumber(unitsOut)} />
        <StatCard
          label="Solde"
          value={`${unitsIn - unitsOut > 0 ? '+' : unitsIn - unitsOut < 0 ? '−' : ''}${formatNumber(Math.abs(unitsIn - unitsOut))}`}
          hint="Entrées moins sorties"
        />
      </Box>

      <Box
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, minHeight: 36, mb: 1 }}
      >
        <Typography role="status" variant="body2" color="text.secondary">
          {filtersActive
            ? `${formatNumber(listed.length)} sur ${formatCount(all.length, 'mouvement', 'mouvements')}`
            : formatCount(all.length, 'mouvement', 'mouvements')}
        </Typography>
        {filtersActive && (
          <Button size="small" onClick={clearFilters}>
            Effacer les filtres
          </Button>
        )}
      </Box>

      <Paper sx={{ overflow: 'hidden' }}>
        {listed.length === 0 ? (
          all.length === 0 ? (
            <EmptyState
              title="Aucun mouvement"
              description="Les entrées et sorties de stock apparaîtront ici, par exemple à la livraison d’une commande."
            />
          ) : (
            <EmptyState
              title="Aucun mouvement ne correspond"
              description="Essayez un autre mot, ou un autre type."
              action={
                <Button variant="outlined" onClick={clearFilters}>
                  Effacer les filtres
                </Button>
              }
            />
          )
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 760 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Produit</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell align="right">Quantité</TableCell>
                  <TableCell>Référence</TableCell>
                  <TableCell>Note</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {listed.map((movement) => (
                  <TableRow key={movement.id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(movement.date)}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{nameOf(movement)}</TableCell>
                    <TableCell>
                      <MovementType type={movement.type} />
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {/* U+2212 minus: same width as the plus sign, so the column stays aligned. */}
                      {movement.type === 'IN' ? '+' : '−'}
                      {formatNumber(movement.quantity)}
                    </TableCell>
                    <TableCell
                      translate="no"
                      sx={{ fontFamily: fontMono, fontSize: '0.8125rem', whiteSpace: 'nowrap' }}
                    >
                      {movement.reference || '—'}
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary', maxWidth: 280 }}>{movement.notes || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </>
  );
}
