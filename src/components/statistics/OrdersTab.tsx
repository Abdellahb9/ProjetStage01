import { MenuItem, TextField } from '@mui/material';
import type { OrderData } from '../../utils/api';
import {
  formatCompactCurrency,
  formatCount,
  formatCurrency,
  formatMonth,
  formatNumber,
  formatSignedPercent,
} from '../../utils/format';
import { monthlyOrderTotals, relativeChange } from '../../utils/stats';
import type { Datum } from '../../utils/stats';
import { BarList, ChartPanel, ColumnChart } from '../charts';
import { EmptyState, ORDER_STATUSES, StatCard, statusLabel } from '../ui';
import { ChartGrid, FilterRow, KpiRow } from './layout';
import { PERIODS, tableOf } from './options';

const MAX_HISTORY_MONTHS = 36;

/** Months from the oldest order's month to the current month, inclusive. */
function historyMonths(orders: OrderData[], now = new Date()): number {
  const times = orders.map((o) => new Date(o.createdAt).getTime()).filter(Number.isFinite);
  if (times.length === 0) return 1;
  const first = new Date(Math.min(...times));
  const span = (now.getFullYear() - first.getFullYear()) * 12 + now.getMonth() - first.getMonth() + 1;
  return Math.min(MAX_HISTORY_MONTHS, Math.max(1, span));
}

const shortMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' });

export default function OrdersTab({
  orders,
  period,
  onPeriod,
  isAdmin,
}: {
  orders: OrderData[];
  period: number;
  onPeriod: (value: number) => void;
  isAdmin: boolean;
}) {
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
        <StatCard
          label="Commandes passées"
          value={formatNumber(inPeriod.length)}
          hint={`Sur ${formatCount(months, 'mois', 'mois')}`}
        />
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
          <BarList
            data={byStatus}
            label="Nombre de commandes par statut"
            formatValue={(v) => formatCount(v, 'commande', 'commandes')}
          />
        </ChartPanel>
      </ChartGrid>
    </>
  );
}
