import Battery20Icon from '@mui/icons-material/Battery20';
import BatteryFullIcon from '@mui/icons-material/BatteryFull';
import { Alert, Box, Chip, CircularProgress, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { useShuttles } from '../api/queries';
import { formatDateTime } from '../utils/format';

export default function ShuttlePage() {
  const { data, isLoading, error } = useShuttles();

  if (isLoading) return <CircularProgress aria-label="Loading shuttle" />;
  if (error || !data) return <Alert severity="error">Could not load shuttle status.</Alert>;
  if (data.length === 0) return <Alert severity="warning">No shuttle is configured.</Alert>;

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1" fontWeight={700}>
        Shuttle status
      </Typography>
      {data.map((shuttle) => {
        const low = shuttle.battery_percent < 20;
        return (
          <Paper key={shuttle.id} sx={{ p: 3, maxWidth: 520 }} data-testid="shuttle-card">
            <Stack spacing={2}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Box>
                  <Typography variant="overline" color="text.secondary">
                    Identifier
                  </Typography>
                  <Typography variant="h6" data-testid="shuttle-identifier">
                    {shuttle.identifier}
                  </Typography>
                </Box>
                <Chip
                  label={shuttle.status_label}
                  color={shuttle.available ? 'success' : 'warning'}
                  data-testid="shuttle-status"
                />
              </Stack>
              <Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="overline" color="text.secondary">
                    Battery
                  </Typography>
                  <Stack direction="row" alignItems="center" spacing={0.5}>
                    {low ? <Battery20Icon color="error" /> : <BatteryFullIcon color="success" />}
                    <Typography fontWeight={700} data-testid="shuttle-battery">
                      {shuttle.battery_percent}%
                    </Typography>
                  </Stack>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={shuttle.battery_percent}
                  color={low ? 'error' : 'success'}
                  sx={{ height: 10, borderRadius: 5 }}
                  aria-label={`Battery ${shuttle.battery_percent} percent`}
                />
              </Box>
              {!shuttle.available && (
                <Alert severity="warning">Load and unload are blocked while the shuttle is {shuttle.status_label.toLowerCase()}.</Alert>
              )}
              <Typography variant="body2" color="text.secondary">
                Last operation: {formatDateTime(shuttle.last_operation_at)}
                <br />
                Record updated: {formatDateTime(shuttle.updated_at)}
              </Typography>
            </Stack>
          </Paper>
        );
      })}
    </Stack>
  );
}
