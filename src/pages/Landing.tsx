import type { ReactElement } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { Link as RouterLink, Navigate } from 'react-router-dom';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import { useAuth } from '../contexts/useAuth';
import { Brand, ColorModeToggle, Panel, StockGauge, useDocumentTitle } from '../components/ui';
import { fontMono } from '../theme';

// Example rows for the preview only: the real data is behind the login.
const PREVIEW = [
  { name: 'Toner HP 106A noir', sku: 'TON-106A', quantity: 4, reorderPoint: 10 },
  { name: 'SSD NVMe 512 Go', sku: 'SSD-512-NV', quantity: 0, reorderPoint: 5 },
  { name: 'Écran 24 pouces Full HD', sku: 'ECR-24-FHD', quantity: 18, reorderPoint: 8 },
  { name: 'Câble RJ45 Cat6, 3 m', sku: 'CAB-RJ45-3', quantity: 140, reorderPoint: 50 },
];

const JOBS: { icon: ReactElement; title: string; text: string }[] = [
  {
    icon: <ReportProblemOutlined />,
    title: 'Repérer le stock bas',
    text: 'Chaque produit sous son seuil de réapprovisionnement est signalé, sur le tableau de bord comme dans le catalogue.',
  },
  {
    icon: <Inventory2Outlined />,
    title: 'Tenir le catalogue à jour',
    text: 'Produits, références, prix et fournisseurs au même endroit, modifiables par les administrateurs.',
  },
  {
    icon: <LocalShippingOutlined />,
    title: 'Passer et suivre les commandes',
    text: 'Les utilisateurs passent leurs commandes\u00A0; les administrateurs suivent leur état jusqu’à la livraison.',
  },
];

export default function Landing() {
  const { isAuthenticated } = useAuth();
  useDocumentTitle();

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default' }}>
      <Box
        component="header"
        sx={{
          maxWidth: 1200,
          mx: 'auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: { xs: 2, sm: 3 },
          py: 1.5,
        }}
      >
        <Brand to="/" />
        <ColorModeToggle />
      </Box>

      <Box component="main" id="contenu" sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, sm: 3 }, pb: 8 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.1fr) minmax(0, 1fr)' },
            gap: { xs: 5, md: 8 },
            alignItems: 'center',
            pt: { xs: 4, md: 10 },
            pb: { xs: 6, md: 10 },
          }}
        >
          <Box>
            <Typography
              variant="h1"
              sx={{ fontSize: { xs: '2rem', md: '2.5rem' }, lineHeight: 1.2, textWrap: 'balance', maxWidth: '18ch' }}
            >
              Le stock, les fournisseurs et les commandes au même endroit
            </Typography>
            <Typography
              sx={{ mt: 2, color: 'text.secondary', fontSize: '1.125rem', maxWidth: '46ch', textWrap: 'pretty' }}
            >
              Suivez les quantités de chaque produit, voyez ce qu’il faut recommander et passez les commandes sans
              tableur.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 4 }}>
              <Button component={RouterLink} to="/login" variant="contained" size="large">
                Se connecter
              </Button>
              <Button component={RouterLink} to="/signup" variant="outlined" size="large">
                Créer un compte
              </Button>
            </Stack>
          </Box>

          <Panel
            title="Aperçu du stock"
            description={
              'Exemple\u00A0: la barre compare la quantité au seuil de réapprovisionnement, marqué par le repère.'
            }
            flush
          >
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {PREVIEW.map((item) => (
                <Box
                  component="li"
                  key={item.sku}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) auto' },
                    alignItems: 'center',
                    gap: { xs: 1, sm: 2 },
                    px: 2.5,
                    py: 1.75,
                    '& + &': { borderTop: 1, borderColor: 'divider' },
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 500 }}>{item.name}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontFamily: fontMono }}>
                      {item.sku}
                    </Typography>
                  </Box>
                  {/* Fixed width so the bars line up whether or not a warning follows them. */}
                  <Box sx={{ width: { sm: 216 }, flexShrink: 0 }}>
                    <StockGauge quantity={item.quantity} reorderPoint={item.reorderPoint} />
                  </Box>
                </Box>
              ))}
            </Box>
          </Panel>
        </Box>

        <Box
          component="section"
          aria-labelledby="ce-que-fait-l-outil"
          sx={{ borderTop: 1, borderColor: 'divider', pt: { xs: 4, md: 6 } }}
        >
          <Typography id="ce-que-fait-l-outil" variant="h2" sx={{ mb: 3 }}>
            Ce que fait l’outil
          </Typography>
          <Box
            component="ul"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
              gap: { xs: 3, md: 5 },
            }}
          >
            {JOBS.map((job) => (
              <Box component="li" key={job.title}>
                <Box sx={{ color: 'primary.main', display: 'flex', mb: 1 }} aria-hidden>
                  {job.icon}
                </Box>
                <Typography variant="h3" component="h3" sx={{ fontSize: '1.0625rem', mb: 0.75 }}>
                  {job.title}
                </Typography>
                <Typography color="text.secondary" sx={{ maxWidth: '40ch' }}>
                  {job.text}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
