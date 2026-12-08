import { MenuItem, TextField } from '@mui/material';
import type { ProductData } from '../../utils/api';
import { formatCount, formatCurrency, formatNumber } from '../../utils/format';
import { categoryKey, countByCategory, countByPriceRange, stockSummary, topProductsByValue } from '../../utils/stats';
import { BarList, ChartPanel } from '../charts';
import { EmptyState, Panel, StatCard } from '../ui';
import { ChartGrid, FilterRow, KpiRow } from './layout';
import { ALL_CATEGORIES, tableOf } from './options';

export default function StockTab({
  products,
  category,
  onCategory,
}: {
  products: ProductData[];
  category: string;
  onCategory: (value: string) => void;
}) {
  const categories = countByCategory(products);
  const filtered =
    category === ALL_CATEGORIES ? products : products.filter((p) => categoryKey(p.category) === category);
  const summary = stockSummary(filtered);
  const byPrice = countByPriceRange(filtered);
  const topValue = topProductsByValue(filtered, 5);
  const countLabel = (v: number) => formatCount(v, 'produit', 'produits');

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
        <StatCard
          label="Valeur du stock"
          value={formatCurrency(summary.value, { whole: true })}
          hint="Prix × quantité en stock"
        />
        <StatCard
          label="Stock bas"
          value={formatNumber(summary.low)}
          tone={summary.low > 0 ? 'warning' : 'default'}
          hint="Au seuil ou en dessous, hors rupture"
        />
        <StatCard
          label="En rupture"
          value={formatNumber(summary.out)}
          tone={summary.out > 0 ? 'error' : 'default'}
          hint="Quantité à zéro"
        />
      </KpiRow>

      {filtered.length === 0 ? (
        <Panel title="Aucun produit">
          <EmptyState title="Aucun produit dans cette catégorie" />
        </Panel>
      ) : (
        <ChartGrid>
          {category === ALL_CATEGORIES && (
            <ChartPanel
              title="Produits par catégorie"
              table={tableOf(categories, 'Catégorie', 'Produits', formatNumber)}
            >
              <BarList data={categories} label="Nombre de produits par catégorie" formatValue={countLabel} />
            </ChartPanel>
          )}
          <ChartPanel
            title="Produits par tranche de prix"
            table={tableOf(byPrice, 'Prix unitaire', 'Produits', formatNumber)}
          >
            <BarList data={byPrice} label="Nombre de produits par tranche de prix" formatValue={countLabel} />
          </ChartPanel>
          <ChartPanel
            title="Produits les plus valorisés"
            description={'Valeur en stock\u00A0: prix unitaire × quantité.'}
            table={tableOf(topValue, 'Produit', 'Valeur en stock', (v) => formatCurrency(v))}
          >
            <BarList
              data={topValue}
              label="Valeur en stock des cinq premiers produits"
              formatValue={(v) => formatCurrency(v, { whole: true })}
            />
          </ChartPanel>
        </ChartGrid>
      )}
    </>
  );
}
