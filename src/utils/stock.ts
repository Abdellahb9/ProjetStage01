/** Reorder point used when a product has none set (the product form's default). */
export const DEFAULT_REORDER_POINT = 20;

export type StockLevel = 'out' | 'low' | 'ok';

const toCount = (value: unknown, fallback: number) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, number) : fallback;
};

/** "out" at 0, "low" at or below the reorder point, otherwise "ok". */
export function getStockLevel(quantity: unknown, reorderPoint: unknown = DEFAULT_REORDER_POINT): StockLevel {
  const stock = toCount(quantity, 0);
  if (stock <= 0) return 'out';
  return stock <= toCount(reorderPoint, DEFAULT_REORDER_POINT) ? 'low' : 'ok';
}

export const STOCK_LEVEL_LABEL: Record<StockLevel, string> = {
  out: 'Rupture',
  low: 'Stock bas',
  ok: 'En stock',
};
