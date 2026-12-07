import { Box, Typography } from '@mui/material';
import type { Datum } from '../../utils/stats';

interface BarListProps {
  data: Datum[];
  formatValue: (value: number) => string;
  /** Accessible name of the list, e.g. "Produits par catégorie". */
  label: string;
  /** End of the scale; defaults to the largest value. */
  max?: number;
}

/** Room kept after the longest bar for its value label. */
const VALUE_ROOM = '7rem';

/**
 * Horizontal bars, one series: each row is a name, then a bar starting from the
 * same left edge with its value at the tip. The name sits above the bar so the
 * bars keep the panel's full width, even in a narrow column. It is a plain list,
 * so every value is also readable as text.
 */
export default function BarList({ data, formatValue, label, max }: BarListProps) {
  const scaleMax = max ?? Math.max(0, ...data.map((d) => d.value));

  return (
    <Box component="ul" aria-label={label} sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
      {data.map((d) => {
        const ratio = scaleMax > 0 ? Math.min(1, Math.max(0, d.value) / scaleMax) : 0;
        return (
          <Box component="li" key={d.key}>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {d.label}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', mt: 0.5 }}>
              <Box
                aria-hidden
                sx={{
                  height: 16,
                  width: `calc((100% - ${VALUE_ROOM}) * ${ratio})`,
                  minWidth: d.value > 0 ? 2 : 0,
                  mr: d.value > 0 ? 1 : 0,
                  flexShrink: 0,
                  bgcolor: 'chart.series',
                  borderRadius: '0 4px 4px 0',
                }}
              />
              <Typography
                variant="body2"
                sx={{ whiteSpace: 'nowrap', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}
              >
                {formatValue(d.value)}
              </Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
