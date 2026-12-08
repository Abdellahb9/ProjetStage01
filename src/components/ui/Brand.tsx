import { Box, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import logo from '../../logo.webp';

interface BrandProps {
  /** Where the logo leads: the landing page, or the dashboard inside the app. */
  to: string;
}

/** Logo and product name, as one link. */
export default function Brand({ to }: BrandProps) {
  return (
    <Box
      component={RouterLink}
      to={to}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.25,
        color: 'text.primary',
        textDecoration: 'none',
        borderRadius: 1,
      }}
    >
      <Box component="img" src={logo} alt="" width={32} height={32} sx={{ borderRadius: 1, objectFit: 'contain' }} />
      <Typography component="span" translate="no" sx={{ fontWeight: 600, fontSize: '1.0625rem' }}>
        HP Solutions
      </Typography>
    </Box>
  );
}
