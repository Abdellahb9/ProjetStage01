import { Box, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { PageHeader } from '../components/ui';
import { useAuth } from '../contexts/useAuth';
import { fontMono } from '../theme';

const TITLE = 'Page introuvable';
const DESCRIPTION = 'Cette adresse ne correspond à aucune page. Le lien est peut-être ancien ou mal recopié.';

interface NotFoundProps {
  /** Shown inside the app frame (sidebar and top bar) instead of on its own. */
  inApp?: boolean;
}

/** Shown for an address that matches no page, with a way back. */
export default function NotFound({ inApp = false }: NotFoundProps) {
  const { pathname } = useLocation();
  const { isAuthenticated } = useAuth();

  const address = (
    <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
      Adresse demandée&nbsp;:{' '}
      <Box component="code" translate="no" sx={{ fontFamily: fontMono, color: 'text.primary' }}>
        {pathname}
      </Box>
    </Typography>
  );

  const action = isAuthenticated ? (
    <Button component={RouterLink} to="/app" variant="contained">
      Aller au tableau de bord
    </Button>
  ) : (
    <Button component={RouterLink} to="/" variant="contained">
      Retour à l’accueil
    </Button>
  );

  if (inApp) {
    return (
      <>
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          {address}
          {action}
        </Stack>
      </>
    );
  }

  return (
    <AuthLayout title={TITLE} description={DESCRIPTION}>
      <Stack spacing={3} sx={{ alignItems: 'flex-start' }}>
        {address}
        {action}
      </Stack>
    </AuthLayout>
  );
}
