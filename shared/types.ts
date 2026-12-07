// Types shared by the API (backend) and the page (frontend).
// The backend annotates its return values with these types, so the
// compiler fails if the API response and the page drift apart.

export type PeriodId = '1d' | '3d' | '7d' | '1m' | '30d' | 'custom';
export type PresetId = Exclude<PeriodId, 'custom'>;

export interface PeriodOption {
  id: PeriodId;
  label: string;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface ServiceRegion {
  service: string;
  region: string;
}

export interface UsageRecord extends ServiceRegion {
  date: string;
  requests: number;
  errors: number;
  cost_usd: number;
  p95_ms: number | null;
}

/** A row of the usage file that failed validation and was skipped. */
export interface RejectedRow {
  /** 1-based position of the row in the usage file. */
  row: number;
  reason: string;
}

export type IssueReason = 'Missing record' | 'Conflicting records' | 'Unverified cost';

export interface Issue extends ServiceRegion {
  date: string;
  reason: IssueReason;
}

export interface Thresholds {
  errorPercent: number;
  costIncreasePercent: number;
}

export interface ThresholdRules extends Thresholds {
  baselineDays: number;
}

export interface Highlight extends ServiceRegion {
  type: 'error' | 'cost';
  date: string;
  value: number;
  threshold: number;
  days: number;
}

export interface ErrorBreach {
  service: string;
  errorRate: number;
}

export interface CostBreach {
  service: string;
  cost: number;
  threshold: number;
}

export interface DailyPoint {
  date: string;
  requests: number;
  errors: number;
  errorBreaches: ErrorBreach[];
  costBreaches: CostBreach[];
  errorRate: number | null;
  cost: number | null;
  reported: number;
  priced: number;
  expected: number;
}

export interface RegionPanel {
  region: string;
  services: string[];
  requests: number;
  errorRate: number | null;
  cost: number | null;
  reported: number;
  priced: number;
  expected: number;
  daily: DailyPoint[];
}

export interface DashboardResponse {
  from: string;
  to: string;
  first: string;
  last: string;
  options: ServiceRegion[];
  periods: PeriodOption[];
  defaultPeriods: { overview: PresetId; highlights: PresetId };
  rules: ThresholdRules;
  overviewRules: ThresholdRules;
  defaultRules: ThresholdRules;
  panels: RegionPanel[];
  issues: Issue[];
  highlightWindow: DateRange;
  highlights: Highlight[];
  highlightIssues: Issue[];
  rejected: RejectedRow[];
}
