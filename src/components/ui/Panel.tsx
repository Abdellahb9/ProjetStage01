import { useId } from 'react';
import type { ReactNode } from 'react';
import { Box, Card, Typography } from '@mui/material';
import type { SxProps, Theme } from '@mui/material';

interface PanelProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  /** Heading level for the title; pages use h2 for their sections. */
  headingLevel?: 'h2' | 'h3';
  /** Remove the content padding (for tables and lists that bring their own). */
  flush?: boolean;
  sx?: SxProps<Theme>;
}

/** A titled section of a page: a bordered card with a heading row. */
export default function Panel({
  title,
  description,
  action,
  children,
  headingLevel = 'h2',
  flush = false,
  sx,
}: PanelProps) {
  const titleId = useId();
  return (
    <Card component="section" aria-labelledby={titleId} sx={sx}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          px: 2.5,
          py: 2,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography id={titleId} component={headingLevel} variant="h3">
            {title}
          </Typography>
          {description && (
            <Typography variant="body2" color="text.secondary">
              {description}
            </Typography>
          )}
        </Box>
        {action && <Box sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}>{action}</Box>}
      </Box>
      <Box sx={flush ? undefined : { p: 2.5 }}>{children}</Box>
    </Card>
  );
}
