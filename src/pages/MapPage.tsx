import AddBoxIcon from '@mui/icons-material/AddBox';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { ApiError } from '../api/client';
import { useLocations, useUnloadPallet } from '../api/queries';
import type { Location } from '../api/types';
import { can, useAuth } from '../auth/AuthContext';
import LoadDialog from '../components/LoadDialog';
import LocationDetails from '../components/LocationDetails';
import { useNotify } from '../components/Notifier';
import WarehouseGrid, { Legend } from '../components/WarehouseGrid';
import { formatTime } from '../utils/format';

export default function MapPage() {
  const { hasRole } = useAuth();
  const canOperate = hasRole(...can.operate);
  const notify = useNotify();
  const { data, error, isLoading, dataUpdatedAt, isRefetchError } = useLocations();
  const unload = useUnloadPallet();
  const [selected, setSelected] = useState<string | null>(null);
  const [loadOpen, setLoadOpen] = useState(false);
  const [loadTarget, setLoadTarget] = useState<string | null>(null);
  const [unloadTarget, setUnloadTarget] = useState<Location | null>(null);

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 300 }}>
        <CircularProgress aria-label="Loading warehouse map" />
      </Box>
    );
  }
  if (!data) {
    return <Alert severity="error">Could not load the warehouse map. {error instanceof ApiError ? error.message : ''}</Alert>;
  }

  const selectedLocation = data.locations.find((l) => l.code === selected) ?? null;
  // The pallet the user is confirming must still be the one at that location (polling may change it).
  const liveUnloadLocation = unloadTarget ? data.locations.find((l) => l.code === unloadTarget.code) : null;
  const unloadStale = Boolean(unloadTarget && liveUnloadLocation?.pallet?.id !== unloadTarget.pallet?.id);

  const openLoad = (code: string | null) => {
    setLoadTarget(code);
    setLoadOpen(true);
  };

  const confirmUnload = async () => {
    if (!unloadTarget?.pallet) return;
    const { code, pallet } = unloadTarget;
    try {
      await unload.mutateAsync({ location: code, pallet_id: pallet.id });
      notify(`Pallet ${pallet.pallet_number} unloaded from ${code} to A1 and removed from stock.`);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Unload failed.', 'error');
    } finally {
      setUnloadTarget(null);
    }
  };

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={1}>
        <Box>
          <Typography variant="h5" component="h1" fontWeight={700}>
            Warehouse map
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mt: 0.5 }} flexWrap="wrap" useFlexGap>
            <Chip size="small" color="error" variant="outlined" label={`${data.summary.occupied} occupied`} data-testid="summary-occupied" />
            <Chip size="small" color="success" variant="outlined" label={`${data.summary.free} free`} data-testid="summary-free" />
            <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>
              Updated {formatTime(new Date(dataUpdatedAt).toISOString())} · refreshes every 3 s
            </Typography>
          </Stack>
        </Box>
        {canOperate && (
          <Button variant="contained" startIcon={<AddBoxIcon />} onClick={() => openLoad(null)} data-testid="open-load">
            Load pallet
          </Button>
        )}
      </Stack>

      {isRefetchError && (
        <Alert severity="warning">Live updates are failing; the map may be out of date. Retrying…</Alert>
      )}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 3fr) minmax(280px, 2fr)' },
          gap: 2,
          alignItems: 'start',
        }}
      >
        <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <WarehouseGrid locations={data.locations} selected={selected} onSelect={setSelected} />
          <Box sx={{ mt: 2 }}>
            <Legend />
          </Box>
        </Paper>
        <LocationDetails
          location={selectedLocation}
          canOperate={canOperate}
          onLoadHere={openLoad}
          onUnload={setUnloadTarget}
        />
      </Box>

      <LoadDialog
        open={loadOpen}
        onClose={() => setLoadOpen(false)}
        locations={data.locations}
        initialDestination={loadTarget}
        onLoaded={(pallet) => {
          setLoadOpen(false);
          setSelected(pallet.location);
          notify(`Pallet ${pallet.pallet_number} loaded into ${pallet.location}.`);
        }}
      />

      <Dialog open={Boolean(unloadTarget)} onClose={unload.isPending ? undefined : () => setUnloadTarget(null)}>
        <DialogTitle>Unload pallet {unloadTarget?.pallet?.pallet_number}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The shuttle returns the pallet from {unloadTarget?.code} to A1 and it leaves warehouse stock
            ({unloadTarget?.pallet?.item_name}, qty {unloadTarget?.pallet?.quantity}). This cannot be undone; the
            pallet would have to be loaded again.
          </DialogContentText>
          {unloadStale && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              This location changed in another session. Close this dialog and review the map.
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setUnloadTarget(null)} disabled={unload.isPending}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={confirmUnload}
            disabled={unload.isPending || unloadStale}
            data-testid="confirm-unload"
          >
            {unload.isPending ? 'Unloading…' : 'Unload'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
