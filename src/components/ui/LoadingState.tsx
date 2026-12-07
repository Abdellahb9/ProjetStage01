import { Box, CircularProgress, Typography } from '@mui/material';

interface LoadingStateProps {
  label?: string;
  /** Fill the viewport (route-level loading). */
  fullPage?: boolean;
}

export default function LoadingState({ label = 'Chargement…', fullPage = false }: LoadingStateProps) {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.5,
        py: 6,
        minHeight: fullPage ? '100dvh' : undefined,
        color: 'text.secondary',
      }}
    >
      <CircularProgress size={20} color="inherit" aria-hidden />
      <Typography variant="body2">{label}</Typography>
    </Box>
  );
}
