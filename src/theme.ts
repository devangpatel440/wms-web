import { createTheme } from '@mui/material';

/** Status colours. Green/red are always paired with text and an icon, never used alone. */
export const statusColors = {
  free: { bg: '#e6f4ea', border: '#2e7d32', text: '#1b5e20' },
  occupied: { bg: '#fdecea', border: '#c62828', text: '#8e1b1b' },
  transfer: { bg: '#e3ecf7', border: '#1e3a5f', text: '#1e3a5f' },
};

export const theme = createTheme({
  palette: {
    primary: { main: '#1e3a5f' },
    success: { main: '#2e7d32' },
    error: { main: '#c62828' },
    background: { default: '#f4f6f8' },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true } },
    MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { border: '1px solid #e0e4e8' } } },
    MuiAppBar: { styleOverrides: { root: { border: 'none' } } },
  },
});
