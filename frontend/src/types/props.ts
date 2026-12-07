import type { RefObject } from 'react';
import type { ICON_PATHS } from '../constants/icons.ts';
import type {
  DashboardResponse,
  DateRange,
  Highlight,
  Issue,
  PeriodId,
  PeriodOption,
  RegionPanel,
  RejectedRow,
  ServiceRegion,
  ThresholdRules,
  Thresholds,
} from './dashboard.ts';
import type { Period, Scope } from './filters.ts';

export type IconName = keyof typeof ICON_PATHS;
export type ChartKind = 'errorRate' | 'cost';

// ---- common ----

export interface IconProps {
  name: IconName;
  size?: number;
}

export interface HeaderProps {
  /** Latest date in the data, or null while loading. */
  lastDate: string | null;
  onHome: () => void;
}

export interface PeriodSelectProps {
  label: string;
  className?: string;
  /** The period options that the API sends. */
  periods: PeriodOption[];
  value: PeriodId;
  onChange: (id: PeriodId) => void;
}

export interface DateRangeFormProps {
  ariaLabel?: string;
  fromLabel: string;
  toLabel: string;
  submitLabel: string;
  /** First and last dates that exist in the data. */
  bounds: DateRange;
  initial: DateRange;
  onApply: (range: DateRange) => void;
}

export interface ThresholdsFormProps {
  section: string;
  /** The thresholds that the API used for this response. */
  rules: ThresholdRules;
  defaults: ThresholdRules;
  onApply: (thresholds: Thresholds) => void;
}

export interface IssuesListProps {
  items: Issue[];
}

export interface RejectedRowsProps {
  rows: RejectedRow[];
}

// ---- highlights ----

export interface HighlightsSectionProps {
  data: DashboardResponse;
  period?: Period;
  onPeriodChange: (period: Period) => void;
  onThresholdsChange: (thresholds: Thresholds) => void;
  /** Opens the highlight's service and day in the overview. */
  onSelect: (item: Highlight) => void;
}

export interface HighlightCardProps {
  item: Highlight;
  /** True when the highlight window is one day, so the value is not a peak. */
  singleDay: boolean;
  onSelect: (item: Highlight) => void;
}

// ---- overview ----

export interface OverviewSectionProps {
  data: DashboardResponse;
  scope: Scope;
  period?: Period;
  sectionRef: RefObject<HTMLElement | null>;
  /** True while a new response is loading. */
  loading: boolean;
  onScopeChange: (scope: Scope) => void;
  onPeriodChange: (period: Period) => void;
  onThresholdsChange: (thresholds: Thresholds) => void;
  onReset: () => void;
  onHome: () => void;
}

export interface ScopeFiltersProps {
  /** Every region and service pair found in the usage file. */
  options: ServiceRegion[];
  scope: Scope;
  onChange: (scope: Scope) => void;
}

export interface RegionCardProps {
  panel: RegionPanel;
  rules: ThresholdRules;
}

export interface TrendChartProps {
  panel: RegionPanel;
  kind: ChartKind;
  threshold: number;
}
