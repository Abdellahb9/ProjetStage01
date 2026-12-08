import type { Datum } from '../../utils/stats';
import type { ChartTable } from '../charts';

/** Period choices in months; 0 = the whole history, from the first order's month. */
export const PERIODS = [3, 6, 12, 0] as const;
export const HISTORY = 'tout';
export const ALL_CATEGORIES = 'toutes';

/** The table view of a chart: one row per datum, the value formatted. */
export const tableOf = (
  data: Datum[],
  labelHeader: string,
  valueHeader: string,
  format: (v: number) => string,
): ChartTable => ({
  labelHeader,
  valueHeader,
  rows: data.map((d) => ({ key: d.key, label: d.label, value: format(d.value) })),
});
