import { Box, Tooltip, Typography } from '@mui/material';
import type { Datum } from '../../utils/stats';
import { niceTicks } from '../../utils/stats';

interface ColumnChartProps {
  data: Datum[];
  /** Accessible name, e.g. "Montant des commandes par mois". */
  label: string;
  formatValue: (value: number) => string;
  /** Short y-axis labels, e.g. "1,5 k€". */
  formatTick: (value: number) => string;
  /** Short x-axis label for a column (the full label is in the tooltip). */
  formatAxisLabel?: (datum: Datum) => string;
  height?: number;
}

const MAX_AXIS_LABELS = 5;

/** Band above the plot for the value printed on a column's cap. */
const CAP_BAND = 24;

/**
 * Vertical columns, one series, on clean y-axis ticks. Only the largest and the
 * latest column print their value; every column shows its value on hover and
 * keyboard focus, and the panel's table view lists them all.
 */
export default function ColumnChart({
  data,
  label,
  formatValue,
  formatTick,
  formatAxisLabel = (d) => d.label,
  height = 220,
}: ColumnChartProps) {
  const ticks = niceTicks(Math.max(0, ...data.map((d) => d.value)));
  const top = ticks[ticks.length - 1];
  const maxIndex = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
  const labeled = new Set([maxIndex, data.length - 1]);
  // Label at most MAX_AXIS_LABELS columns, evenly spaced, so labels never overlap.
  const labelStep = Math.ceil(data.length / MAX_AXIS_LABELS);

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', columnGap: 1 }}>
      {/* Y-axis tick labels */}
      <Box aria-hidden sx={{ position: 'relative', height, minWidth: '3.5rem' }}>
        <Box sx={{ position: 'absolute', inset: `${CAP_BAND}px 0 0 0` }}>
          {ticks.map((tick) => (
            <Typography
              key={tick}
              variant="caption"
              color="text.secondary"
              sx={{
                position: 'absolute',
                right: 0,
                bottom: `${(tick / top) * 100}%`,
                transform: 'translateY(50%)',
                fontVariantNumeric: 'tabular-nums',
                lineHeight: 1,
                whiteSpace: 'nowrap',
              }}
            >
              {formatTick(tick)}
            </Typography>
          ))}
        </Box>
      </Box>

      {/* Plot */}
      <Box sx={{ position: 'relative', height }}>
        <Box aria-hidden sx={{ position: 'absolute', inset: `${CAP_BAND}px 0 0 0` }}>
          {ticks.map((tick) => (
            <Box
              key={tick}
              sx={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: `${(tick / top) * 100}%`,
                borderTop: 1,
                borderColor: tick === 0 ? 'chart.axis' : 'chart.grid',
              }}
            />
          ))}
        </Box>
        <Box
          component="ul"
          aria-label={label}
          sx={{ position: 'relative', listStyle: 'none', m: 0, p: 0, height: '100%', display: 'flex' }}
        >
          {data.map((d, i) => (
            <Tooltip key={d.key} title={`${d.label}\u00A0: ${formatValue(d.value)}`} placement="top" describeChild>
              <Box
                component="li"
                tabIndex={0}
                aria-label={`${d.label}\u00A0: ${formatValue(d.value)}`}
                sx={{
                  flex: 1,
                  minWidth: 0,
                  height: '100%',
                  pt: `${CAP_BAND}px`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  borderRadius: 1,
                  '&:hover > .column, &:focus-visible > .column': { opacity: 0.8 },
                }}
              >
                {labeled.has(i) && d.value > 0 && (
                  <Typography
                    aria-hidden
                    variant="caption"
                    sx={{
                      mb: 0.5,
                      whiteSpace: 'nowrap',
                      fontWeight: 500,
                      fontVariantNumeric: 'tabular-nums',
                      // Narrow columns: keep the first and last labels inside the plot.
                      alignSelf: i === 0 ? 'flex-start' : i === data.length - 1 ? 'flex-end' : 'center',
                    }}
                  >
                    {formatValue(d.value)}
                  </Typography>
                )}
                <Box
                  className="column"
                  sx={{
                    width: 'min(24px, 60%)',
                    height: `${(Math.max(0, d.value) / top) * 100}%`,
                    minHeight: d.value > 0 ? 2 : 0,
                    bgcolor: 'chart.series',
                    borderRadius: '4px 4px 0 0',
                    transition: 'opacity 120ms',
                  }}
                />
              </Box>
            </Tooltip>
          ))}
        </Box>
      </Box>

      {/* X-axis labels, under the plot column */}
      <Box />
      <Box aria-hidden sx={{ display: 'flex', mt: 0.75 }}>
        {data.map((d, i) => (
          <Typography
            key={d.key}
            variant="caption"
            color="text.secondary"
            sx={{
              flex: 1,
              minWidth: 0,
              textAlign: 'center',
              whiteSpace: 'nowrap',
              visibility: i % labelStep === 0 ? 'visible' : 'hidden',
            }}
          >
            {formatAxisLabel(d)}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}
