import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';

/** One label/value line of a detail sheet; place it inside a `<dl>`. */
export default function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '9rem minmax(0, 1fr)', gap: 2, py: 0.75 }}>
      <Typography component="dt" variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
        {children}
      </Typography>
    </Box>
  );
}
