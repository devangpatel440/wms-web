import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { FormEvent, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { useLoadPallet } from '../api/queries';
import type { Location, LoadInput, Pallet } from '../api/types';

type Form = Record<'pallet_number' | 'barcode' | 'item_name' | 'quantity' | 'destination', string>;
const EMPTY: Form = { pallet_number: '', barcode: '', item_name: '', quantity: '', destination: '' };

/** Mirrors the API's validation so most mistakes are caught before submitting. */
function validate(form: Form, freeCodes: string[]): Partial<Form> {
  const errors: Partial<Form> = {};
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/.test(form.pallet_number.trim()))
    errors.pallet_number = 'Required: 1–32 letters, digits, - or _.';
  if (!/^[A-Za-z0-9-]{4,64}$/.test(form.barcode.trim())) errors.barcode = 'Required: 4–64 letters, digits or -.';
  if (!form.item_name.trim()) errors.item_name = 'Item name is required.';
  else if (form.item_name.trim().length > 120) errors.item_name = 'Maximum 120 characters.';
  const qty = Number(form.quantity);
  if (!/^\d+$/.test(form.quantity.trim()) || qty < 1 || qty > 100000)
    errors.quantity = 'Whole number from 1 to 100000.';
  if (!form.destination) errors.destination = 'Choose a destination.';
  else if (!freeCodes.includes(form.destination)) errors.destination = `${form.destination} is no longer free.`;
  return errors;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onLoaded: (pallet: Pallet) => void;
  locations: Location[];
  initialDestination: string | null;
}

export default function LoadDialog({ open, onClose, onLoaded, locations, initialDestination }: Props) {
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'));
  const mutation = useLoadPallet();
  const [form, setForm] = useState<Form>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [serverErrors, setServerErrors] = useState<Partial<Form>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const freeCodes = locations.filter((l) => l.kind === 'storage' && !l.occupied).map((l) => l.code);

  useEffect(() => {
    if (open) {
      setForm({ ...EMPTY, destination: initialDestination && freeCodes.includes(initialDestination) ? initialDestination : '' });
      setTouched(false);
      setServerErrors({});
      setFormError(null);
      mutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const clientErrors = validate(form, freeCodes);
  const errorFor = (field: keyof Form) => (touched ? clientErrors[field] : undefined) ?? serverErrors[field];

  const update = (field: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setServerErrors((s) => ({ ...s, [field]: undefined }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    setFormError(null);
    if (Object.keys(clientErrors).length) return;
    const input: LoadInput = {
      pallet_number: form.pallet_number.trim(),
      barcode: form.barcode.trim(),
      item_name: form.item_name.trim(),
      quantity: Number(form.quantity),
      destination: form.destination,
    };
    try {
      const pallet = await mutation.mutateAsync(input);
      onLoaded(pallet);
    } catch (err) {
      if (err instanceof ApiError) {
        const fields: Partial<Form> = {};
        for (const [key, messages] of Object.entries(err.fieldErrors)) {
          if (key in EMPTY) fields[key as keyof Form] = messages.join(' ');
        }
        setServerErrors(fields);
        setFormError(err.message);
      } else {
        setFormError('Load failed. Please try again.');
      }
    }
  };

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : onClose} fullScreen={fullScreen} fullWidth maxWidth="sm">
      <form onSubmit={onSubmit} noValidate aria-label="Load pallet">
        <DialogTitle>Load pallet</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert severity="info" variant="outlined">
              The pallet is palletised at A1 and the shuttle moves it to the destination.
            </Alert>
            {formError && (
              <Alert severity="error" data-testid="load-error">
                {formError}
              </Alert>
            )}
            {freeCodes.length === 0 && <Alert severity="warning">All 24 storage locations are occupied.</Alert>}
            <TextField
              label="Pallet number"
              value={form.pallet_number}
              onChange={update('pallet_number')}
              error={Boolean(errorFor('pallet_number'))}
              helperText={errorFor('pallet_number') ?? 'Stored in upper case, e.g. PLT-2001'}
              required
              autoFocus
              inputProps={{ maxLength: 32 }}
            />
            <TextField
              label="Barcode"
              value={form.barcode}
              onChange={update('barcode')}
              error={Boolean(errorFor('barcode'))}
              helperText={errorFor('barcode')}
              required
              inputProps={{ maxLength: 64 }}
            />
            <TextField
              label="Item / product name"
              value={form.item_name}
              onChange={update('item_name')}
              error={Boolean(errorFor('item_name'))}
              helperText={errorFor('item_name')}
              required
              inputProps={{ maxLength: 120 }}
            />
            <TextField
              label="Quantity"
              value={form.quantity}
              onChange={update('quantity')}
              error={Boolean(errorFor('quantity'))}
              helperText={errorFor('quantity')}
              required
              inputMode="numeric"
              inputProps={{ inputMode: 'numeric', pattern: '[0-9]*' }}
            />
            <TextField
              select
              label="Destination location"
              value={form.destination}
              onChange={update('destination')}
              error={Boolean(errorFor('destination'))}
              helperText={errorFor('destination') ?? `${freeCodes.length} free storage locations`}
              required
              SelectProps={{ MenuProps: { PaperProps: { sx: { maxHeight: 320 } } } }}
              data-testid="destination-select"
            >
              {freeCodes.map((code) => (
                <MenuItem key={code} value={code}>
                  {code} — free
                </MenuItem>
              ))}
              {form.destination && !freeCodes.includes(form.destination) && (
                <MenuItem value={form.destination} disabled>
                  {form.destination} — occupied
                </MenuItem>
              )}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending || freeCodes.length === 0}>
            {mutation.isPending ? 'Loading…' : 'Load pallet'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
