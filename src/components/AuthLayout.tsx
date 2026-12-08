import type { ReactNode } from 'react';
import { Box, Card, Typography } from '@mui/material';
import { Brand, ColorModeToggle, useDocumentTitle } from './ui';

interface AuthLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  /** Shown under the card: the link to the other form, demo accounts… */
  footer?: ReactNode;
}

/** Frame for the login and signup pages: brand bar, then one centered card. */
export default function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  useDocumentTitle(title, description);

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <Box
        component="header"
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: { xs: 2, sm: 3 }, py: 1.5 }}
      >
        <Brand to="/" />
        <ColorModeToggle />
      </Box>

      <Box
        component="main"
        id="contenu"
        sx={{ flex: 1, display: 'flex', justifyContent: 'center', px: 2, pt: { xs: 3, sm: 6 }, pb: 6 }}
      >
        <Box sx={{ width: '100%', maxWidth: 420 }}>
          <Card sx={{ p: { xs: 3, sm: 4 } }}>
            <Typography variant="h1" sx={{ mb: 0.5 }}>
              {title}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 3 }}>
              {description}
            </Typography>
            {children}
          </Card>
          {footer && <Box sx={{ mt: 3 }}>{footer}</Box>}
        </Box>
      </Box>
    </Box>
  );
}
