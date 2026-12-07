import type { ReactNode } from 'react';
import { Card, CardContent, Typography } from '@mui/material';

type Tone = 'default' | 'warning' | 'success' | 'error';

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
}

const TONE_COLOR: Record<Tone, string> = {
  default: 'text.primary',
  warning: 'warning.main',
  success: 'success.main',
  error: 'error.main',
};

/** A key figure. The value is a paragraph, not a heading, so the outline stays meaningful. */
export default function StatCard({ label, value, hint, tone = 'default' }: StatCardProps) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ '&:last-child': { pb: 2 } }}>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Typography
          component="p"
          variant="h2"
          sx={{ mt: 0.5, color: TONE_COLOR[tone], fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
        >
          {value}
        </Typography>
        {hint && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {hint}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
