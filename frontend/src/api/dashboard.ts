import type { DashboardResponse } from '../types/dashboard.ts';
import type { DashboardFilters } from '../types/filters.ts';

/** Maps the structured filters to the query parameters that GET /api/usage reads. */
export function toSearchParams({ scope, overview, highlights }: DashboardFilters) {
  const params = new URLSearchParams();
  const set = (name: string, value: string | number | undefined) => {
    if (value !== undefined && value !== '') params.set(name, String(value));
  };

  set('service', scope.service);
  set('region', scope.region);

  if (overview.period?.preset === 'custom') {
    set('from', overview.period.range.from);
    set('to', overview.period.range.to);
  } else {
    set('overviewRange', overview.period?.preset);
  }
  set('overviewErrorThreshold', overview.thresholds?.errorPercent);
  set('overviewCostThreshold', overview.thresholds?.costIncreasePercent);

  set('highlightRange', highlights.period?.preset);
  if (highlights.period?.preset === 'custom') {
    set('highlightFrom', highlights.period.range.from);
    set('highlightTo', highlights.period.range.to);
  }
  set('errorThreshold', highlights.thresholds?.errorPercent);
  set('costThreshold', highlights.thresholds?.costIncreasePercent);

  return params;
}

export async function fetchDashboard(
  filters: DashboardFilters,
  signal?: AbortSignal,
): Promise<DashboardResponse> {
  const response = await fetch('/api/usage?' + toSearchParams(filters), { signal });
  const payload = await response.json();
  if (!response.ok) throw Error(payload.error ?? 'Request failed.');
  return payload;
}
