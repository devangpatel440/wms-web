import {
  Alert,
  Box,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { ReactNode, useDeferredValue, useState } from 'react';
import { useDashboard, useMovements, usePallets } from '../api/queries';
import { ColumnOccupancyChart, OccupancyHistoryChart, OperationsChart, StockByItemChart } from '../components/charts';
import { statusColors } from '../theme';
import { daysSince, formatDateTime, formatDay } from '../utils/format';

function Stat({ label, value, testId, color }: { label: string; value: ReactNode; testId: string; color?: string }) {
  return (
    <Paper sx={{ p: 2, flex: '1 1 140px' }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" fontWeight={700} data-testid={testId} sx={{ color }}>
        {value}
      </Typography>
    </Paper>
  );
}

function Section({ title, children, subtitle }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <Paper sx={{ p: { xs: 1.5, sm: 2.5 } }}>
      <Typography variant="h6" component="h2">
        {title}
      </Typography>
      {subtitle && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {subtitle}
        </Typography>
      )}
      {children}
    </Paper>
  );
}

export default function DashboardPage() {
  const { data, isLoading, error } = useDashboard();
  const movements = useMovements();
  const [search, setSearch] = useState('');
  const pallets = usePallets(useDeferredValue(search.trim()));

  if (isLoading) return <CircularProgress aria-label="Loading dashboard" />;
  if (error || !data) return <Alert severity="error">Could not load the dashboard.</Alert>;

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1" fontWeight={700}>
        Auditor dashboard
      </Typography>

      <Stack direction="row" flexWrap="wrap" gap={2}>
        <Stat label="Occupied locations" value={data.occupied} testId="stat-occupied" color={statusColors.occupied.text} />
        <Stat label="Free locations" value={data.free} testId="stat-free" color={statusColors.free.text} />
        <Stat label="Occupancy" value={`${data.occupancy_percent}%`} testId="stat-percent" />
        <Stat label="Units in stock" value={data.total_quantity.toLocaleString()} testId="stat-units" />
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '3fr 2fr' }, gap: 2 }}>
        <Section
          title="Occupancy, last 7 days"
          subtitle="End-of-day occupancy (23:59 UTC) for past days, reconstructed from load/unload times. Today is live."
        >
          <Box sx={{ position: 'relative', width: '100%', height: 300 }} data-testid="history-chart">
            <OccupancyHistoryChart data={data} />
          </Box>
        </Section>
        <Section title="Loads and unloads" subtitle="Shuttle operations per day, last 7 days.">
          <Box sx={{ position: 'relative', width: '100%', height: 300 }} data-testid="operations-chart">
            <OperationsChart data={data} />
          </Box>
        </Section>
      </Box>

      <Section title="Daily values" subtitle="The numbers behind the two charts above.">
        <TableContainer sx={{ mt: 1 }}>
          <Table size="small" aria-label="Daily occupancy values" data-testid="history-table">
            <TableHead>
              <TableRow>
                <TableCell>Day (UTC)</TableCell>
                <TableCell align="right">Occupied</TableCell>
                <TableCell align="right">Free</TableCell>
                <TableCell align="right">Loads</TableCell>
                <TableCell align="right">Unloads</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.history.map((h) => (
                <TableRow key={h.date}>
                  <TableCell>{formatDay(h.date)}</TableCell>
                  <TableCell align="right">{h.occupied}</TableCell>
                  <TableCell align="right">{h.free}</TableCell>
                  <TableCell align="right">{h.loads}</TableCell>
                  <TableCell align="right">{h.unloads}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>

      <Section title="Stock by item" subtitle="Units in stock for the top items. Hover a bar for its pallet count.">
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '3fr 2fr' }, gap: 2, alignItems: 'start' }}>
          <Box
            sx={{ position: 'relative', width: '100%', height: Math.max(160, data.items.length * 36 + 40) }}
            data-testid="items-chart"
          >
            <StockByItemChart data={data} />
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Item</TableCell>
                  <TableCell align="right">Pallets</TableCell>
                  <TableCell align="right">Units</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.item_name}>
                    <TableCell>{item.item_name}</TableCell>
                    <TableCell align="right">{item.pallets}</TableCell>
                    <TableCell align="right">{item.quantity.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Section>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        <Section title="Occupancy by column" subtitle="Occupied and free storage locations in each column of the rack.">
          <Box sx={{ position: 'relative', width: '100%', height: 260 }} data-testid="column-chart">
            <ColumnOccupancyChart data={data} />
          </Box>
        </Section>
        <Section title="Longest-stored pallets" subtitle="Candidates for inspection or rotation.">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Pallet</TableCell>
                  <TableCell>Location</TableCell>
                  <TableCell align="right">Days stored</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.oldest_pallets.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.pallet_number}</TableCell>
                    <TableCell>{p.location}</TableCell>
                    <TableCell align="right">{daysSince(p.loaded_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Section>
      </Box>

      <Section title="Pallets in stock" subtitle="Search by pallet number, barcode, item or location code.">
        <TextField
          size="small"
          label="Search pallets"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ my: 1, width: { xs: '100%', sm: 320 } }}
        />
        <TableContainer sx={{ maxHeight: 420 }}>
          <Table size="small" stickyHeader data-testid="pallet-table">
            <TableHead>
              <TableRow>
                <TableCell>Location</TableCell>
                <TableCell>Pallet</TableCell>
                <TableCell>Barcode</TableCell>
                <TableCell>Item</TableCell>
                <TableCell align="right">Qty</TableCell>
                <TableCell>Loaded</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(pallets.data ?? []).map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.location}</TableCell>
                  <TableCell>{p.pallet_number}</TableCell>
                  <TableCell>{p.barcode}</TableCell>
                  <TableCell>{p.item_name}</TableCell>
                  <TableCell align="right">{p.quantity}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(p.loaded_at)}</TableCell>
                </TableRow>
              ))}
              {pallets.data?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6}>No matching pallets.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>

      <Section title="Recent operations">
        <TableContainer>
          <Table size="small" data-testid="movement-table">
            <TableHead>
              <TableRow>
                <TableCell>When</TableCell>
                <TableCell>Operation</TableCell>
                <TableCell>Pallet</TableCell>
                <TableCell>Route</TableCell>
                <TableCell>By</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(movements.data ?? []).map((m) => (
                <TableRow key={m.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(m.created_at)}</TableCell>
                  <TableCell>{m.kind === 'load' ? 'Load' : 'Unload'}</TableCell>
                  <TableCell>{m.pallet_number}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>
                    {m.from_location} → {m.to_location}
                  </TableCell>
                  <TableCell>{m.performed_by ?? '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>
    </Stack>
  );
}
