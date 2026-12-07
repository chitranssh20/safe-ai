import type { DateRange, PresetId, Thresholds } from './dashboard.ts';

/** A preset window (for example "last 7 days") or an explicit custom range. */
export type Period = { preset: PresetId } | { preset: 'custom'; range: DateRange };

/** Narrows the dashboard to one region and/or one service. Empty means "all". */
export interface Scope {
  region?: string;
  service?: string;
}

/**
 * Settings for one dashboard section. A missing value means
 * "use the API default", so the API stays the single source of defaults.
 */
export interface SectionSettings {
  period?: Period;
  thresholds?: Thresholds;
}

export interface DashboardFilters {
  scope: Scope;
  overview: SectionSettings;
  highlights: SectionSettings;
}

export const emptyFilters: DashboardFilters = { scope: {}, overview: {}, highlights: {} };
