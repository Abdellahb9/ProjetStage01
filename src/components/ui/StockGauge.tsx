import { Box, Typography } from '@mui/material';
import { DEFAULT_REORDER_POINT, getStockLevel, STOCK_LEVEL_LABEL } from '../../utils/stock';
import { formatNumber } from '../../utils/format';

interface StockGaugeProps {
  quantity: number;
  reorderPoint?: number;
  /** Width of the bar in px. */
  width?: number;
}

const LEVEL_COLOR = { ok: 'primary.main', low: 'warning.main', out: 'error.main' } as const;

/**
 * Quantity on hand against the reorder point. The bar's scale is twice the
 * reorder point, so the marker sits in the middle and a full bar means
 * "comfortably stocked". Low and out-of-stock levels are also written out,
 * never shown by color alone.
 */
export default function StockGauge({ quantity, reorderPoint = DEFAULT_REORDER_POINT, width = 96 }: StockGaugeProps) {
  const stock = Math.max(0, Number(quantity) || 0);
  const threshold = Math.max(0, Number(reorderPoint) || 0);
  const level = getStockLevel(stock, threshold);
  const scale = Math.max(threshold * 2, stock, 1);
  const color = LEVEL_COLOR[level];
  const warning = level === 'ok' ? null : STOCK_LEVEL_LABEL[level];

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, whiteSpace: 'nowrap' }}>
      <Box
        component="span"
        sx={{ minWidth: '4ch', textAlign: 'right', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}
      >
        {formatNumber(stock)}
      </Box>
      <Box
        role="meter"
        aria-label="Niveau de stock"
        aria-valuemin={0}
        aria-valuemax={scale}
        aria-valuenow={stock}
        aria-valuetext={`${formatNumber(stock)} en stock, seuil de réapprovisionnement ${formatNumber(threshold)}${warning ? ` : ${warning.toLowerCase()}` : ''}`}
        sx={{ position: 'relative', width, height: 8, borderRadius: 999, bgcolor: 'action.selected', flexShrink: 0 }}
      >
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            width: `${(stock / scale) * 100}%`,
            borderRadius: 'inherit',
            bgcolor: color,
          }}
        />
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            top: -3,
            bottom: -3,
            left: `calc(${(threshold / scale) * 100}% - 1px)`,
            width: 2,
            borderRadius: 1,
            bgcolor: 'text.primary',
          }}
        />
      </Box>
      {warning && (
        <Typography component="span" variant="caption" sx={{ color, fontWeight: 600 }}>
          {warning}
        </Typography>
      )}
    </Box>
  );
}
