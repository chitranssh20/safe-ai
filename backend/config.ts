import type { PeriodOption, PresetId, ThresholdRules } from '../shared/types.ts';

interface Period extends PeriodOption {
  /** Number of days back from the latest date. Omitted for calendar and custom periods. */
  days?: number;
}

interface AppConfig {
  server: { host: string; port: number };
  files: { usage: URL; frontend: URL };
  thresholds: ThresholdRules;
  periods: Period[];
  defaultPeriods: { overview: PresetId; highlights: PresetId };
  maxRangeDays: number;
}

export const config: AppConfig = {
  server: {
    host: '127.0.0.1',
    port: Number(process.env.PORT || 4173),
  },
  files: {
    usage: new URL('./data/services.json', import.meta.url),
    frontend: new URL('../frontend/dist/', import.meta.url),
  },
  thresholds: { errorPercent: 1, costIncreasePercent: 25, baselineDays: 7 },
  periods: [
    { id: '1d', label: 'Last 24 hours', days: 1 },
    { id: '3d', label: 'Last 3 days', days: 3 },
    { id: '7d', label: 'Last 7 days', days: 7 },
    { id: '1m', label: 'Last 1 month' },
    { id: '30d', label: 'Last 30 days', days: 30 },
    { id: 'custom', label: 'Custom range' },
  ],
  defaultPeriods: { overview: '7d', highlights: '1d' },
  maxRangeDays: 366,
};
