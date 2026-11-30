import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import InventoryIcon from '@mui/icons-material/Inventory2';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import { Box, ButtonBase, Stack, Typography } from '@mui/material';
import type { Location } from '../api/types';
import { statusColors } from '../theme';

const COLUMNS = ['A', 'B', 'C', 'D', 'E'];
const ROWS = [1, 2, 3, 4, 5];

export function locationState(location: Location): 'transfer' | 'occupied' | 'free' {
  if (location.kind === 'transfer') return 'transfer';
  return location.occupied ? 'occupied' : 'free';
}

const STATE_LABEL = { transfer: 'Transfer', occupied: 'Occupied', free: 'Free' };
const STATE_ICON = {
  transfer: <SwapHorizIcon fontSize="small" />,
  occupied: <InventoryIcon fontSize="small" />,
  free: <CheckCircleOutlineIcon fontSize="small" />,
};

interface Props {
  locations: Location[];
  selected: string | null;
  onSelect: (code: string) => void;
}

export default function WarehouseGrid({ locations, selected, onSelect }: Props) {
  const byCode = new Map(locations.map((l) => [l.code, l]));
  const header = { fontWeight: 700, color: 'text.secondary', textAlign: 'center' as const, alignSelf: 'center' };

  return (
    <Box
      role="grid"
      aria-label="Warehouse floor, columns A to E and rows 1 to 5"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'auto repeat(5, minmax(0, 1fr))',
        gap: { xs: 0.75, sm: 1 },
        width: '100%',
        maxWidth: 640,
      }}
    >
      <Box />
      {COLUMNS.map((c) => (
        <Typography key={c} sx={header} role="columnheader">
          {c}
        </Typography>
      ))}
      {ROWS.map((row) => (
        <Box key={row} role="row" sx={{ display: 'contents' }}>
          <Typography sx={{ ...header, pr: 0.5 }} role="rowheader">
            {row}
          </Typography>
          {COLUMNS.map((column) => {
            const loc = byCode.get(`${column}${row}`);
            if (!loc) return <Box key={column} />;
            const state = locationState(loc);
            const colors = statusColors[state];
            const isSelected = selected === loc.code;
            const label =
              state === 'occupied'
                ? `${loc.code}, occupied by pallet ${loc.pallet?.pallet_number}`
                : state === 'free'
                  ? `${loc.code}, free storage location`
                  : `${loc.code}, transfer point`;
            return (
              <ButtonBase
                key={loc.code}
                role="gridcell"
                aria-label={label}
                aria-selected={isSelected}
                data-testid={`location-${loc.code}`}
                data-state={state}
                onClick={() => onSelect(loc.code)}
                sx={{
                  aspectRatio: '1',
                  minWidth: 0,
                  borderRadius: 2,
                  border: `2px ${state === 'transfer' ? 'dashed' : 'solid'} ${colors.border}`,
                  bgcolor: colors.bg,
                  color: colors.text,
                  outline: isSelected ? '3px solid #ffb300' : 'none',
                  outlineOffset: 2,
                  boxShadow: isSelected ? 3 : 0,
                  transition: 'background-color 200ms, box-shadow 150ms',
                  p: 0.5,
                  '&:focus-visible': { outline: '3px solid #ffb300' },
                }}
              >
                <Stack alignItems="center" spacing={0.25} sx={{ minWidth: 0, width: '100%' }}>
                  <Typography fontWeight={800} sx={{ fontSize: { xs: '0.95rem', sm: '1.15rem' }, lineHeight: 1 }}>
                    {loc.code}
                  </Typography>
                  {STATE_ICON[state]}
                  <Typography
                    sx={{ fontSize: { xs: '0.6rem', sm: '0.75rem' }, fontWeight: 600, lineHeight: 1.1 }}
                    noWrap
                    data-testid={`location-${loc.code}-status`}
                  >
                    {STATE_LABEL[state]}
                  </Typography>
                  {loc.pallet && (
                    <Typography
                      sx={{ fontSize: '0.7rem', display: { xs: 'none', sm: 'block' }, maxWidth: '100%' }}
                      noWrap
                    >
                      {loc.pallet.pallet_number}
                    </Typography>
                  )}
                </Stack>
              </ButtonBase>
            );
          })}
        </Box>
      ))}
    </Box>
  );
}

export function Legend() {
  const items: { state: keyof typeof statusColors; label: string }[] = [
    { state: 'free', label: 'Free storage' },
    { state: 'occupied', label: 'Occupied storage' },
    { state: 'transfer', label: 'A1 transfer point (in/out)' },
  ];
  return (
    <Stack direction="row" flexWrap="wrap" gap={1.5} component="ul" aria-label="Legend" sx={{ p: 0, m: 0, listStyle: 'none' }}>
      {items.map(({ state, label }) => (
        <Stack key={state} component="li" direction="row" alignItems="center" spacing={0.75}>
          <Box
            sx={{
              width: 22,
              height: 22,
              borderRadius: 1,
              display: 'grid',
              placeItems: 'center',
              bgcolor: statusColors[state].bg,
              color: statusColors[state].text,
              border: `2px ${state === 'transfer' ? 'dashed' : 'solid'} ${statusColors[state].border}`,
              '& svg': { fontSize: 14 },
            }}
          >
            {STATE_ICON[state]}
          </Box>
          <Typography variant="body2">{label}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}
