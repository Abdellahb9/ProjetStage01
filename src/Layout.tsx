import { Suspense, useEffect, useId, useState } from 'react';
import type { MouseEvent, ReactElement } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Toolbar,
  Typography,
} from '@mui/material';
import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import Logout from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import PeopleOutline from '@mui/icons-material/PeopleOutline';
import SwapVertOutlined from '@mui/icons-material/SwapVertOutlined';
import { useAuth } from './contexts/useAuth';
import { Brand, ColorModeToggle, LoadingState } from './components/ui';
import { api } from './store/api';

const DRAWER_WIDTH = 248;

interface NavItem {
  label: string;
  path: string;
  icon: ReactElement;
  end?: boolean;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Tableau de bord', path: '/app', icon: <DashboardOutlined />, end: true },
  { label: 'Produits', path: '/app/products', icon: <Inventory2Outlined /> },
  { label: 'Fournisseurs', path: '/app/suppliers', icon: <PeopleOutline />, adminOnly: true },
  { label: 'Commandes', path: '/app/orders', icon: <AssignmentOutlined /> },
  { label: 'Mouvements', path: '/app/movements', icon: <SwapVertOutlined /> },
  { label: 'Statistiques', path: '/app/statistics', icon: <AssessmentOutlined /> },
];

const ROLE_LABEL: Record<string, string> = { admin: 'Administrateur', user: 'Utilisateur' };

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const drawerId = useId();
  const menuId = useId();
  const menuOpen = Boolean(menuAnchor);
  const items = NAV_ITEMS.filter((item) => !item.adminOnly || user?.role === 'admin');
  const dispatch = useDispatch();

  // Leaving the app (sign-out, expired session) forgets the loaded data: a user
  // only gets their own orders, so the next account must not see this one's.
  useEffect(() => () => void dispatch(api.util.resetApiState()), [dispatch]);

  const handleLogout = async () => {
    setMenuAnchor(null);
    await logout();
    navigate('/login');
  };

  const drawer = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar sx={{ px: 2.5 }}>
        <Brand to="/app" />
      </Toolbar>
      <Divider />
      <Box component="nav" aria-label="Navigation principale" sx={{ p: 1.5, flex: 1, overflowY: 'auto' }}>
        <List disablePadding sx={{ display: 'grid', gap: 0.5 }}>
          {items.map((item) => (
            <ListItem key={item.path} disablePadding>
              <ListItemButton
                component={NavLink}
                to={item.path}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                sx={{
                  py: 1,
                  color: 'text.secondary',
                  '& .MuiListItemIcon-root': { color: 'inherit', minWidth: 36 },
                  '&:hover': { color: 'text.primary' },
                  '&.active': {
                    bgcolor: 'action.selected',
                    color: 'primary.main',
                    '& .MuiListItemText-primary': { fontWeight: 600 },
                  },
                  // On the dark highlight, the main indigo reaches only 4.4:1; the light one passes 4.5:1.
                  '[data-mui-color-scheme="dark"] &.active': { color: 'primary.light' },
                }}
              >
                <ListItemIcon>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh', bgcolor: 'background.default' }}>
      <Link
        href="#contenu"
        sx={{
          position: 'fixed',
          left: 16,
          top: -100,
          zIndex: (theme) => theme.zIndex.tooltip + 1,
          px: 2,
          py: 1,
          bgcolor: 'background.paper',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          '&:focus': { top: 12 },
        }}
      >
        Aller au contenu
      </Link>

      <AppBar
        position="fixed"
        sx={{ width: { md: `calc(100% - ${DRAWER_WIDTH}px)` }, ml: { md: `${DRAWER_WIDTH}px` } }}
      >
        <Toolbar sx={{ gap: 1 }}>
          <IconButton
            edge="start"
            onClick={() => setMobileOpen(true)}
            aria-label="Ouvrir le menu"
            aria-controls={drawerId}
            aria-expanded={mobileOpen}
            sx={{ display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Box sx={{ display: { md: 'none' } }}>
            <Brand to="/app" />
          </Box>
          <Box sx={{ flexGrow: 1 }} />
          <ColorModeToggle />
          <Button
            color="inherit"
            onClick={(event: MouseEvent<HTMLElement>) => setMenuAnchor(event.currentTarget)}
            aria-label={`Compte : ${user?.username ?? ''}`}
            aria-haspopup="menu"
            aria-controls={menuOpen ? menuId : undefined}
            aria-expanded={menuOpen ? 'true' : undefined}
            sx={{ gap: 1.25, px: 1, minWidth: 0 }}
          >
            <Avatar
              sx={{
                width: 32,
                height: 32,
                fontSize: '0.875rem',
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
              }}
            >
              {user?.username?.charAt(0).toUpperCase()}
            </Avatar>
            <Box sx={{ display: { xs: 'none', sm: 'block' }, textAlign: 'left', lineHeight: 1.2 }}>
              <Typography component="span" sx={{ display: 'block', fontWeight: 500, fontSize: '0.875rem' }}>
                {user?.username}
              </Typography>
              <Typography component="span" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.8125rem' }}>
                {ROLE_LABEL[user?.role ?? ''] ?? user?.role}
              </Typography>
            </Box>
          </Button>
        </Toolbar>
      </AppBar>

      <Menu
        id={menuId}
        anchorEl={menuAnchor}
        open={menuOpen}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { variant: 'outlined', sx: { mt: 1, minWidth: 220 } } }}
      >
        <Box sx={{ px: 2, py: 1 }}>
          <Typography sx={{ fontWeight: 600 }}>{user?.username}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {user?.email}
          </Typography>
        </Box>
        <Divider />
        <MenuItem onClick={handleLogout}>
          <ListItemIcon>
            <Logout fontSize="small" />
          </ListItemIcon>
          Se déconnecter
        </MenuItem>
      </Menu>

      <Box sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        <Drawer
          id={drawerId}
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          // On small screens the menu opens as a dialog; this is its accessible name.
          slotProps={{ paper: { 'aria-label': 'Menu' } }}
          sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH } }}
        >
          {drawer}
        </Drawer>
        <Drawer
          variant="permanent"
          open
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' },
          }}
        >
          {drawer}
        </Drawer>
      </Box>

      {/* tabIndex -1 lets the skip link move focus here. <main> is not a control, so it
          shows no outline; the next Tab goes to the first control on the page. */}
      <Box
        component="main"
        id="contenu"
        tabIndex={-1}
        sx={{ flexGrow: 1, minWidth: 0, '&:focus': { outline: 'none' } }}
      >
        <Toolbar />
        <Box sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, sm: 3, md: 4 }, py: { xs: 3, md: 4 } }}>
          <Suspense fallback={<LoadingState />}>
            <Outlet />
          </Suspense>
        </Box>
      </Box>
    </Box>
  );
}
