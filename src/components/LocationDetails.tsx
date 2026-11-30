import AddBoxIcon from '@mui/icons-material/AddBox';
import OutboxIcon from '@mui/icons-material/Outbox';
import { Box, Button, Chip, Divider, Paper, Stack, Typography } from '@mui/material';
import type { Location } from '../api/types';
import { daysSince, formatDateTime } from '../utils/format';
import { locationState } from './WarehouseGrid';

interface Props {
  location: Location | null;
  canOperate: boolean;
  onLoadHere: (code: string) => void;
  onUnload: (location: Location) => void;
}

function Row({ label, value, testId }: { label: string; value: React.ReactNode; testId?: string }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 1, py: 0.5 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600} data-testid={testId} sx={{ wordBreak: 'break-word' }}>
        {value}
      </Typography>
    </Box>
  );
}

export default function LocationDetails({ location, canOperate, onLoadHere, onUnload }: Props) {
  if (!location) {
    return (
      <Paper sx={{ p: 2.5 }} data-testid="location-details">
        <Typography color="text.secondary">Select a location on the map to see its details.</Typography>
      </Paper>
    );
  }
  const state = locationState(location);
  const pallet = location.pallet;

  return (
    <Paper sx={{ p: 2.5 }} data-testid="location-details" aria-live="polite">
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
        <Typography variant="h6" component="h2">
          Location {location.code}
        </Typography>
        <Chip
          label={state === 'transfer' ? 'Transfer point' : state === 'occupied' ? 'Occupied' : 'Free'}
          color={state === 'occupied' ? 'error' : state === 'free' ? 'success' : 'primary'}
          size="small"
          data-testid="details-state"
        />
      </Stack>
      <Divider sx={{ mb: 1.5 }} />

      {state === 'transfer' && (
        <Typography variant="body2" color="text.secondary">
          A1 is where pallets enter and leave the warehouse. It never stores stock: loads start here and unloaded
          pallets return here and leave warehouse stock.
        </Typography>
      )}

      {state === 'free' && (
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            This storage location is free.
          </Typography>
          {canOperate && (
            <Button variant="contained" color="success" startIcon={<AddBoxIcon />} onClick={() => onLoadHere(location.code)}>
              Load into {location.code}
            </Button>
          )}
        </Stack>
      )}

      {state === 'occupied' && pallet && (
        <Stack spacing={2}>
          <Box>
            <Row label="Pallet number" value={pallet.pallet_number} testId="details-pallet-number" />
            <Row label="Barcode" value={pallet.barcode} testId="details-barcode" />
            <Row label="Item" value={pallet.item_name} testId="details-item" />
            <Row label="Quantity" value={pallet.quantity.toLocaleString()} testId="details-quantity" />
            <Row label="Loaded" value={`${formatDateTime(pallet.loaded_at)} (${daysSince(pallet.loaded_at)} d ago)`} />
            <Row label="Loaded by" value={pallet.loaded_by ?? '—'} />
          </Box>
          {canOperate && (
            <Button variant="contained" color="error" startIcon={<OutboxIcon />} onClick={() => onUnload(location)}>
              Unload to A1
            </Button>
          )}
        </Stack>
      )}
    </Paper>
  );
}
