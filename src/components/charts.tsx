import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  ChartOptions,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import type { Dashboard } from '../api/types';
import { formatDay } from '../utils/format';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

/** Chart palette. Validated for colour-blind separation and contrast on the white card surface. */
export const chartColors = {
  occupied: '#1e3a5f', // brand navy
  free: '#9fb3cc', // lighter step of the same navy ramp
  loads: '#257de0',
  unloads: '#f47230',
  ink: '#191919',
  inkSecondary: '#666666',
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  surface: '#ffffff',
};

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
ChartJS.defaults.font.family = FONT;
ChartJS.defaults.color = chartColors.inkSecondary;

const BAR_MAX = 24;
const RADIUS = 4;

/** Two-line axis label ("Tue" / "24") so seven days fit side by side without tilting, even on a phone. */
function shortDayLabel(date: string): string[] {
  const d = new Date(`${date}T00:00:00Z`);
  return [d.toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' }), String(d.getUTCDate())];
}

/** Day-based charts: short tick labels, full date in the tooltip title, no tilted labels. */
function dayAxis(options: ChartOptions<'bar'>, data: Dashboard) {
  options.scales!.x!.ticks = { ...options.scales!.x!.ticks, maxRotation: 0, autoSkip: false };
  options.plugins!.tooltip!.callbacks = {
    ...options.plugins!.tooltip!.callbacks,
    title: (items) => formatDay(data.history[items[0].dataIndex].date),
  };
}

function baseOptions(horizontal = false): ChartOptions<'bar'> {
  const valueAxis = {
    beginAtZero: true,
    grid: { color: chartColors.grid, drawTicks: false },
    border: { display: false },
    ticks: { precision: 0, padding: 8 },
  };
  const categoryAxis = {
    grid: { display: false },
    border: { color: chartColors.axis },
    ticks: { padding: 6 },
  };
  return {
    indexAxis: horizontal ? 'y' : 'x',
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 400 },
    interaction: { mode: 'index', intersect: false },
    scales: horizontal ? { x: valueAxis, y: categoryAxis } : { x: categoryAxis, y: valueAxis },
    plugins: {
      legend: {
        position: 'top',
        align: 'start',
        labels: { usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 10, boxHeight: 10, padding: 16, color: chartColors.ink },
      },
      tooltip: {
        backgroundColor: chartColors.surface,
        titleColor: chartColors.ink,
        bodyColor: chartColors.ink,
        borderColor: 'rgba(11,11,11,0.12)',
        borderWidth: 1,
        padding: 10,
        boxPadding: 4,
        usePointStyle: true,
        titleFont: { weight: 600 },
      },
    },
  };
}

/** Stacked occupied/free per day. Bars are the same height (capacity); the navy share is occupancy. */
export function OccupancyHistoryChart({ data }: { data: Dashboard }) {
  const labels = data.history.map((h) => shortDayLabel(h.date));
  const options = baseOptions();
  options.scales!.x!.stacked = true;
  options.scales!.y = { ...options.scales!.y!, stacked: true, max: data.capacity, title: { display: true, text: 'Locations' } };
  options.plugins!.tooltip!.callbacks = {
    footer: (items) => {
      const occupied = items.find((i) => i.dataset.label === 'Occupied')?.parsed.y ?? 0;
      return `Occupancy: ${Math.round((occupied / data.capacity) * 100)}%`;
    },
  };
  dayAxis(options, data);
  return (
    <Bar
      aria-label="Stacked column chart of occupied and free storage locations for each of the last 7 days"
      role="img"
      options={options}
      data={{
        labels,
        datasets: [
          {
            label: 'Occupied',
            data: data.history.map((h) => h.occupied),
            backgroundColor: chartColors.occupied,
            maxBarThickness: BAR_MAX,
            borderSkipped: false,
            borderRadius: 0,
          },
          {
            label: 'Free',
            data: data.history.map((h) => h.free),
            backgroundColor: chartColors.free,
            maxBarThickness: BAR_MAX,
            // 2px surface gap between the segments, rounded data-end on top.
            borderColor: chartColors.surface,
            borderWidth: { top: 0, bottom: 2, left: 0, right: 0 },
            borderSkipped: false,
            borderRadius: { topLeft: RADIUS, topRight: RADIUS },
          },
        ],
      }}
    />
  );
}

/** Loads vs unloads per day, grouped. */
export function OperationsChart({ data }: { data: Dashboard }) {
  const options = baseOptions();
  options.datasets = { bar: { categoryPercentage: 0.6, barPercentage: 0.85 } };
  dayAxis(options, data);
  return (
    <Bar
      aria-label="Grouped column chart of loads and unloads for each of the last 7 days"
      role="img"
      options={options}
      data={{
        labels: data.history.map((h) => shortDayLabel(h.date)),
        datasets: [
          { label: 'Loads', data: data.history.map((h) => h.loads), backgroundColor: chartColors.loads },
          { label: 'Unloads', data: data.history.map((h) => h.unloads), backgroundColor: chartColors.unloads },
        ].map((d) => ({ ...d, maxBarThickness: BAR_MAX, borderRadius: RADIUS, borderSkipped: 'start' as const })),
      }}
    />
  );
}

/** Occupied vs free per storage column (A–E), horizontal stacked. */
export function ColumnOccupancyChart({ data }: { data: Dashboard }) {
  const options = baseOptions(true);
  const max = Math.max(...data.by_column.map((c) => c.capacity), 1);
  options.scales!.x = { ...options.scales!.x!, stacked: true, max };
  options.scales!.y!.stacked = true;
  return (
    <Bar
      aria-label="Stacked bar chart of occupied and free locations in each storage column"
      role="img"
      options={options}
      data={{
        labels: data.by_column.map((c) => `Column ${c.column}`),
        datasets: [
          {
            label: 'Occupied',
            data: data.by_column.map((c) => c.occupied),
            backgroundColor: chartColors.occupied,
            maxBarThickness: BAR_MAX,
            borderSkipped: false,
            borderRadius: 0,
          },
          {
            label: 'Free',
            data: data.by_column.map((c) => c.capacity - c.occupied),
            backgroundColor: chartColors.free,
            maxBarThickness: BAR_MAX,
            borderColor: chartColors.surface,
            borderWidth: { left: 2, top: 0, bottom: 0, right: 0 },
            borderSkipped: false,
            borderRadius: { topRight: RADIUS, bottomRight: RADIUS },
          },
        ],
      }}
    />
  );
}

/** Units in stock per item, horizontal, single series (no legend — the section title names it). */
export function StockByItemChart({ data }: { data: Dashboard }) {
  const options = baseOptions(true);
  options.plugins!.legend = { display: false };
  options.plugins!.tooltip!.callbacks = {
    label: (ctx) => {
      const item = data.items[ctx.dataIndex];
      return ` ${item.quantity.toLocaleString()} units on ${item.pallets} pallet${item.pallets === 1 ? '' : 's'}`;
    },
  };
  return (
    <Bar
      aria-label="Bar chart of units in stock for each item"
      role="img"
      options={options}
      data={{
        labels: data.items.map((i) => i.item_name),
        datasets: [
          {
            label: 'Units',
            data: data.items.map((i) => i.quantity),
            backgroundColor: chartColors.occupied,
            maxBarThickness: BAR_MAX,
            borderRadius: RADIUS,
            borderSkipped: 'start',
          },
        ],
      }}
    />
  );
}
