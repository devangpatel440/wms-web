import BatteryChargingFullIcon from '@mui/icons-material/BatteryChargingFull';
import DashboardIcon from '@mui/icons-material/Dashboard';
import GridViewIcon from '@mui/icons-material/GridView';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import PeopleIcon from '@mui/icons-material/People';
import WarehouseIcon from '@mui/icons-material/Warehouse';
import {
  AppBar,
  Box,
  Button,
  Chip,
  Container,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import type { Role } from '../api/types';
import { can, useAuth } from '../auth/AuthContext';

const NAV: { to: string; label: string; icon: JSX.Element; roles?: Role[] }[] = [
  { to: '/', label: 'Warehouse map', icon: <GridViewIcon /> },
  { to: '/shuttle', label: 'Shuttle', icon: <BatteryChargingFullIcon /> },
  { to: '/dashboard', label: 'Dashboard', icon: <DashboardIcon />, roles: can.viewDashboard },
  { to: '/users', label: 'Users', icon: <PeopleIcon />, roles: can.manageUsers },
];

export default function Layout() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((item) => !item.roles || hasRole(...item.roles));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="sticky" color="primary">
        <Toolbar sx={{ gap: 1 }}>
          <IconButton
            color="inherit"
            edge="start"
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
            sx={{ display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <WarehouseIcon sx={{ display: { xs: 'none', sm: 'block' } }} />
          <Typography variant="h6" component="span" sx={{ fontWeight: 700, mr: 2 }}>
            WMS
          </Typography>
          <Box component="nav" aria-label="Main" sx={{ display: { xs: 'none', md: 'flex' }, gap: 0.5, flexGrow: 1 }}>
            {items.map((item) => (
              <Button
                key={item.to}
                component={NavLink}
                to={item.to}
                end
                color="inherit"
                startIcon={item.icon}
                sx={{ '&.active': { bgcolor: 'rgba(255,255,255,0.16)' } }}
              >
                {item.label}
              </Button>
            ))}
          </Box>
          <Box sx={{ flexGrow: { xs: 1, md: 0 } }} />
          <Chip
            data-testid="current-user"
            label={`${user?.username} · ${user?.role}`}
            size="small"
            sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: 'inherit', maxWidth: { xs: 150, sm: 'none' } }}
          />
          <IconButton color="inherit" aria-label="Sign out" onClick={handleLogout}>
            <LogoutIcon />
          </IconButton>
        </Toolbar>
      </AppBar>
      <Drawer open={open} onClose={() => setOpen(false)}>
        <List sx={{ width: 250 }} component="nav" aria-label="Main">
          {items.map((item) => (
            <ListItemButton key={item.to} component={NavLink} to={item.to} end onClick={() => setOpen(false)}>
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>
      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 }, px: { xs: 2, sm: 3 } }}>
        <Outlet />
      </Container>
    </Box>
  );
}
