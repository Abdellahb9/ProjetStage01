import { useId } from 'react';
import type { ReactNode } from 'react';
import {
  Alert,
  Box,
  Button,
  MenuItem,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { useGetOrdersQuery, useGetProductsQuery, useGetSuppliersQuery } from '../store/api';
import type { OrderData, ProductData, SupplierData } from '../utils/api';
import { transformOrderData } from '../utils/api';
import {
  formatCompactCurrency,
  formatCurrency,
  formatMonth,
  formatNumber,
  formatSignedPercent,
} from '../utils/format';
import {
  categoryKey,
  countByCategory,
  countByPriceRange,
  monthlyOrderTotals,
  relativeChange,
  stockSummary,
  topProductsByValue,
  visibleOrders,
} from '../utils/stats';
import type { Datum } from '../utils/stats';
import { BarList, ChartPanel, ColumnChart } from '../components/charts';
import type { ChartTable } from '../components/charts';
import { EmptyState, LoadingState, ORDER_STATUSES, PageHeader, Panel, StatCard, StatusChip, statusLabel } from '../components/ui';

const TABS = [
  { value: 'stock', label: 'Stock' },
  { value: 'commandes', label: 'Commandes' },
  { value: 'fournisseurs', label: 'Fournisseurs', adminOnly: true },
] as const;
type TabValue = (typeof TABS)[number]['value'];

/** Period choices in months; 0 = the whole history, from the first order's month. */
const PERIODS = [3, 6, 12, 0] as const;
const HISTORY = 'tout';
const MAX_HISTORY_MONTHS = 36;

/** Months from the oldest order's month to the current month, inclusive. */
function historyMonths(orders: OrderData[], now = new Date()): number {
  const times = orders.map((o) => new Date(o.createdAt).getTime()).filter(Number.isFinite);
  if (times.length === 0) return 1;
  const first = new Date(Math.min(...times));
  const span = (now.getFullYear() - first.getFullYear()) * 12 + now.getMonth() - first.getMonth() + 1;
  return Math.min(MAX_HISTORY_MONTHS, Math.max(1, span));
}
const ALL_CATEGORIES = 'toutes';

const shortMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' });
const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n > 1 ? many : one}`;

const tableOf = (data: Datum[], labelHeader: string, valueHeader: string, format: (v: number) => string): ChartTable => ({
  labelHeader,
  valueHeader,
  rows: data.map((d) => ({ key: d.key, label: d.label, value: format(d.value) })),
});

const KpiRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <Box
    component="section"
    aria-label={label}
    sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, gap: 2, mb: 3 }}
  >
    {children}
  </Box>
);

const ChartGrid = ({ children }: { children: ReactNode }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }, gap: 2, alignItems: 'start' }}>
    {children}
  </Box>
);

/** Filters sit in one row above everything they scope. */
const FilterRow = ({ children }: { children: ReactNode }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 3 }}>{children}</Box>
);

function StockTab({ products, category, onCategory }: { products: ProductData[]; category: string; onCategory: (value: string) => void }) {
  const categories = countByCategory(products);
  const filtered = category === ALL_CATEGORIES ? products : products.filter((p) => categoryKey(p.category) === category);
  const summary = stockSummary(filtered);
  const byPrice = countByPriceRange(filtered);
  const topValue = topProductsByValue(filtered, 5);
  const countLabel = (v: number) => plural(v, 'produit', 'produits');

  return (
    <>
      <FilterRow>
        <TextField
          select
          size="small"
          label="Catégorie"
          value={category}
          onChange={(e) => onCategory(e.target.value)}
          sx={{ minWidth: 220 }}
        >
          <MenuItem value={ALL_CATEGORIES}>Toutes les catégories</MenuItem>
          {categories.map((c) => (
            <MenuItem key={c.key} value={c.key}>
              {c.label}
            </MenuItem>
          ))}
        </TextField>
      </FilterRow>

      <KpiRow label="Chiffres du stock">
        <StatCard label="Produits" value={formatNumber(summary.total)} />
        <StatCard label="Valeur du stock" value={formatCurrency(summary.value, { whole: true })} hint="Prix × quantité en stock" />
        <StatCard label="Stock bas" value={formatNumber(summary.low)} tone={summary.low > 0 ? 'warning' : 'default'} hint="Au niveau du seuil ou en dessous" />
        <StatCard label="En rupture" value={formatNumber(summary.out)} tone={summary.out > 0 ? 'error' : 'default'} hint="Quantité à zéro" />
      </KpiRow>

      {filtered.length === 0 ? (
        <Panel title="Aucun produit">
          <EmptyState title="Aucun produit dans cette catégorie" />
        </Panel>
      ) : (
        <ChartGrid>
          {category === ALL_CATEGORIES && (
            <ChartPanel title="Produits par catégorie" table={tableOf(categories, 'Catégorie', 'Produits', formatNumber)}>
              <BarList data={categories} label="Nombre de produits par catégorie" formatValue={countLabel} />
            </ChartPanel>
          )}
          <ChartPanel title="Produits par tranche de prix" table={tableOf(byPrice, 'Prix unitaire', 'Produits', formatNumber)}>
            <BarList data={byPrice} label="Nombre de produits par tranche de prix" formatValue={countLabel} />
          </ChartPanel>
          <ChartPanel
            title="Produits les plus valorisés"
            description="Valeur en stock : prix unitaire × quantité."
            table={tableOf(topValue, 'Produit', 'Valeur en stock', (v) => formatCurrency(v))}
          >
            <BarList data={topValue} label="Valeur en stock des cinq premiers produits" formatValue={(v) => formatCurrency(v, { whole: true })} />
          </ChartPanel>
        </ChartGrid>
      )}
    </>
  );
}

function OrdersTab({ orders, period, onPeriod, isAdmin }: { orders: OrderData[]; period: number; onPeriod: (value: number) => void; isAdmin: boolean }) {
  const months = period === 0 ? historyMonths(orders) : period;
  const monthly = monthlyOrderTotals(orders, months);
  const firstKey = monthly[0]?.key ?? '';
  const inPeriod = orders.filter((o) => {
    const created = new Date(o.createdAt);
    if (Number.isNaN(created.getTime())) return false;
    const key = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
    return key >= firstKey;
  });
  const total = monthly.reduce((sum, d) => sum + d.value, 0);
  const last = monthly[monthly.length - 1];
  const previous = monthly[monthly.length - 2];
  const change = last && previous ? relativeChange(last.value, previous.value) : null;
  const byStatus: Datum[] = ORDER_STATUSES.map((status) => ({
    key: status,
    label: statusLabel(status),
    value: inPeriod.filter((o) => o.status === status).length,
  }));
  const scope = isAdmin ? 'Toutes les commandes' : 'Vos commandes uniquement';

  return (
    <>
      <FilterRow>
        <TextField
          select
          size="small"
          label="Période"
          value={period}
          onChange={(e) => onPeriod(Number(e.target.value))}
          sx={{ minWidth: 220 }}
        >
          {PERIODS.map((p) => (
            <MenuItem key={p} value={p}>
              {p === 0 ? 'Tout l’historique' : `${p} derniers mois`}
            </MenuItem>
          ))}
        </TextField>
      </FilterRow>

      <KpiRow label="Chiffres des commandes">
        <StatCard label="Commandes passées" value={formatNumber(inPeriod.length)} hint={`Sur ${plural(months, 'mois', 'mois')}`} />
        <StatCard label="Montant total" value={formatCurrency(total, { whole: true })} hint="Hors commandes annulées" />
        <StatCard label="Moyenne mensuelle" value={formatCurrency(total / months, { whole: true })} />
        <StatCard
          label="Évolution sur un mois"
          value={formatSignedPercent(change)}
          hint={
            change === null
              ? 'Pas de montant le mois précédent pour comparer'
              : `${formatMonth(`${last.key}-01T00:00:00`)} par rapport à ${formatMonth(`${previous.key}-01T00:00:00`)}`
          }
        />
      </KpiRow>

      <ChartGrid>
        <ChartPanel
          title="Montant des commandes par mois"
          description={`Par mois de création, hors commandes annulées. ${scope}.`}
          table={tableOf(monthly, 'Mois', 'Montant', (v) => formatCurrency(v))}
        >
          {total === 0 ? (
            <EmptyState title="Aucun montant sur la période" description="Choisissez une période plus longue." />
          ) : (
            <ColumnChart
              data={monthly}
              label="Montant des commandes par mois"
              formatValue={(v) => formatCurrency(v, { whole: true })}
              formatTick={formatCompactCurrency}
              formatAxisLabel={(d) => shortMonth.format(new Date(`${d.key}-01T00:00:00`))}
            />
          )}
        </ChartPanel>
        <ChartPanel
          title="Commandes par statut"
          description={`Commandes créées sur la période. ${scope}.`}
          table={tableOf(byStatus, 'Statut', 'Commandes', formatNumber)}
        >
          <BarList data={byStatus} label="Nombre de commandes par statut" formatValue={(v) => plural(v, 'commande', 'commandes')} />
        </ChartPanel>
      </ChartGrid>
    </>
  );
}

function SuppliersTab({ suppliers }: { suppliers: SupplierData[] }) {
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
                          aria-valuetext={`${rating.toLocaleString('fr-FR')} sur 5`}
                          sx={{ width: 80, height: 8, borderRadius: 999, bgcolor: 'chart.grid', overflow: 'hidden' }}
                        >
                          <Box sx={{ width: `${(rating / 5) * 100}%`, height: '100%', bgcolor: 'chart.series' }} />
                        </Box>
                        <span aria-hidden>{rating.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} / 5</span>
                      </Box>
                    </TableCell>
                    <TableCell align="right">{formatNumber(Number(s.productsCount) || 0)}</TableCell>
                    <TableCell align="right">{plural(Number(s.leadTime) || 0, 'jour', 'jours')}</TableCell>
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

export default function Statistics() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [params, setParams] = useSearchParams();
  const idPrefix = useId();

  const tabs = TABS.filter((t) => !('adminOnly' in t) || isAdmin);
  const requested = params.get('onglet');
  const tab: TabValue = tabs.some((t) => t.value === requested) ? (requested as TabValue) : 'stock';
  const periodParam = params.get('periode');
  const period = periodParam === HISTORY ? 0 : (PERIODS.find((p) => p > 0 && String(p) === periodParam) ?? 6);
  const category = params.get('categorie') ?? ALL_CATEGORIES;

  const products = useGetProductsQuery();
  const orders = useGetOrdersQuery();
  const suppliers = useGetSuppliersQuery(undefined, { skip: !isAdmin });
  const queries = [products, orders, suppliers];

  // Change one URL parameter, dropping it when it is back to its default.
  const setParam = (name: string, value: string, fallback: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === fallback) next.delete(name);
        else next.set(name, value);
        return next;
      },
      { replace: true },
    );

  if (queries.some((q) => q.isLoading)) {
    return <LoadingState label="Chargement des statistiques…" />;
  }

  const productList = products.data ?? [];
  const orderList = visibleOrders(orders.data ?? [], user).map((o) => transformOrderData(o, productList));

  return (
    <>
      <PageHeader title="Statistiques" description="Le stock, les commandes et les fournisseurs en chiffres." />

      {queries.some((q) => q.isError) && (
        <Alert
          severity="error"
          sx={{ mb: 3 }}
          action={
            <Button color="inherit" size="small" onClick={() => queries.forEach((q) => q.isError && q.refetch())}>
              Réessayer
            </Button>
          }
        >
          Une partie des données n’a pas pu être chargée.
        </Alert>
      )}

      <Tabs
        value={tab}
        onChange={(_, value: TabValue) => setParam('onglet', value, 'stock')}
        aria-label="Sections des statistiques"
        sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
      >
        {tabs.map((t) => (
          <Tab key={t.value} value={t.value} label={t.label} id={`${idPrefix}-tab-${t.value}`} aria-controls={`${idPrefix}-panel`} />
        ))}
      </Tabs>

      <Box role="tabpanel" id={`${idPrefix}-panel`} aria-labelledby={`${idPrefix}-tab-${tab}`}>
        <Typography component="h2" sx={visuallyHidden}>
          {tabs.find((t) => t.value === tab)?.label}
        </Typography>
        {tab === 'stock' && (
          <StockTab products={productList} category={category} onCategory={(v) => setParam('categorie', v, ALL_CATEGORIES)} />
        )}
        {tab === 'commandes' && (
          <OrdersTab
            orders={orderList}
            period={period}
            onPeriod={(v) => setParam('periode', v === 0 ? HISTORY : String(v), '6')}
            isAdmin={isAdmin}
          />
        )}
        {tab === 'fournisseurs' && isAdmin && <SuppliersTab suppliers={suppliers.data ?? []} />}
      </Box>
    </>
  );
}

const visuallyHidden = {
  position: 'absolute',
  // Explicit px: in sx, width/height 1 would mean 100%.
  width: '1px',
  height: '1px',
  p: 0,
  m: '-1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;
