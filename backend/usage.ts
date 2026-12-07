interface ServiceRegion {
  service: string;
  region: string;
}
interface UsageRecord extends ServiceRegion {
  date: string;
  requests: number;
  errors: number;
  cost_usd: number;
  p95_ms: number | null;
}
interface DateRange {
  from: string;
  to: string;
}
export interface Issue extends ServiceRegion {
  date: string;
  reason: string;
}
export interface Highlight extends ServiceRegion {
  type: 'error' | 'cost';
  date: string;
  value: number;
  threshold: number;
  days: number;
}
export type ThresholdRules = typeof rules;
type UsageData = ReturnType<typeof prepare>;
export type DashboardResponse = ReturnType<typeof dashboard>;
export type RegionPanel = DashboardResponse['panels'][number];

const DAY = 86400000;
export const rules = { errorPercent: 1, costIncreasePercent: 25, baselineDays: 7 };
const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const key = (date: string, region: string, service: string) => [date, region, service].join('|');
const unique = (values: string[]) => [...new Set(values)].sort();
const rate = (errors: number, requests: number) => (requests ? (errors * 100) / requests : null);
const validDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  shift(value, 0) === value;

export function prepare(raw: UsageRecord[]) {
  const rows = new Map<string, UsageRecord>(),
    conflicts = new Set<string>(),
    pairs = new Map<string, ServiceRegion>();
  for (const record of raw) {
    const row = { ...record, service: record.service.trim().toLowerCase() };
    const id = key(row.date, row.region, row.service);
    pairs.set(key('', row.region, row.service), { region: row.region, service: row.service });
    const previous = rows.get(id);
    if (
      previous &&
      (['requests', 'errors', 'cost_usd', 'p95_ms'] as const).some(
        (field) => previous[field] !== row[field],
      )
    ) {
      conflicts.add(id);
    }
    rows.set(id, row);
  }
  for (const id of conflicts) rows.delete(id);
  const dates = unique(raw.map((row) => row.date));
  return { rows, conflicts, pairs: [...pairs.values()], first: dates[0], last: dates[dates.length - 1] };
}

function dateWindow(last: string, preset: unknown, from: unknown, to: unknown): DateRange {
  const days: Record<string, number> = { '1d': 1, '3d': 3, '7d': 7, '30d': 30 };
  if (typeof preset === 'string' && Object.hasOwn(days, preset))
    return { from: shift(last, 1 - days[preset]), to: last };
  if (preset === '1m') {
    const end = new Date(last);
    const previousMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0));
    previousMonth.setUTCDate(Math.min(end.getUTCDate(), previousMonth.getUTCDate()));
    return { from: shift(previousMonth.toISOString().slice(0, 10), 1), to: last };
  }
  if (
    preset === 'custom' &&
    validDate(from) &&
    validDate(to) &&
    from <= to &&
    Date.parse(to) - Date.parse(from) < 366 * DAY
  ) {
    return { from, to };
  }
  throw Error('Choose a valid date range of up to 366 days.');
}

function readThreshold(input: unknown, fallback: number, max: number, label: string) {
  if (input === undefined) return fallback;
  const value = Number(input);
  if (
    typeof input !== 'string' ||
    !input.trim() ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > max
  ) {
    throw Error('Invalid ' + label + ' threshold.');
  }
  return value;
}

function breachedErrorRate(row: UsageRecord, threshold: number) {
  const value = rate(row.errors, row.requests);
  return value !== null && value > threshold ? value : null;
}

function dailyCostLimit(data: UsageData, row: UsageRecord, rules: ThresholdRules) {
  let sum = 0;
  for (let offset = 1; offset <= rules.baselineDays; offset++) {
    const cost = data.rows.get(key(shift(row.date, -offset), row.region, row.service))?.cost_usd;
    if (cost === undefined || !Number.isFinite(cost) || cost < 0) return null;
    sum += cost;
  }
  return sum > 0 ? (sum / rules.baselineDays) * (1 + rules.costIncreasePercent / 100) : null;
}

function findHighlights(
  data: UsageData,
  pairs: ServiceRegion[],
  window: DateRange,
  rules: ThresholdRules,
) {
  const highlights = new Map<string, Highlight>(),
    issues: Issue[] = [];
  function breach(type: Highlight['type'], row: UsageRecord, value: number, threshold: number) {
    const id = key(type, row.region, row.service);
    const previous = highlights.get(id);
    const event = {
      type,
      service: row.service,
      region: row.region,
      date: row.date,
      value,
      threshold,
      days: (previous?.days ?? 0) + 1,
    };
    if (previous && previous.value / previous.threshold >= value / threshold) previous.days++;
    else highlights.set(id, event);
  }

  for (let date = window.from; date <= window.to; date = shift(date, 1)) {
    for (const { region, service } of pairs) {
      const id = key(date, region, service);
      const row = data.rows.get(id);
      if (!row) {
        issues.push({
          date,
          region,
          service,
          reason: data.conflicts.has(id) ? 'Conflicting records' : 'Missing record',
        });
        continue;
      }
      const error = breachedErrorRate(row, rules.errorPercent);
      if (error !== null) breach('error', row, error, rules.errorPercent);
      if (!Number.isFinite(row.cost_usd) || row.cost_usd < 0) {
        issues.push({ date, region, service, reason: 'Unverified cost' });
        continue;
      }
      const threshold = dailyCostLimit(data, row, rules);
      if (threshold !== null && row.cost_usd > threshold) breach('cost', row, row.cost_usd, threshold);
    }
  }
  return {
    highlights: [...highlights.values()].sort((a, b) => b.value / b.threshold - a.value / a.threshold),
    highlightIssues: issues,
  };
}

export function dashboard(data: UsageData, query: Record<string, unknown>) {
  const { service, region } = query;
  const services = unique(data.pairs.map((p) => p.service));
  const regions = unique(data.pairs.map((p) => p.region));
  if (
    (service !== undefined && (typeof service !== 'string' || !services.includes(service))) ||
    (region !== undefined && (typeof region !== 'string' || !regions.includes(region)))
  )
    throw Error('Unknown region or service.');
  const customOverview = query.from !== undefined || query.to !== undefined;
  const { from, to } = dateWindow(
    data.last,
    customOverview ? 'custom' : (query.overviewRange ?? '7d'),
    query.from,
    query.to,
  );
  const activeRules = {
    errorPercent: readThreshold(query.errorThreshold, rules.errorPercent, 100, 'error rate'),
    costIncreasePercent: readThreshold(
      query.costThreshold,
      rules.costIncreasePercent,
      Number.MAX_SAFE_INTEGER,
      'cost increase',
    ),
    baselineDays: rules.baselineDays,
  };
  const overviewRules = {
    errorPercent: readThreshold(
      query.overviewErrorThreshold,
      rules.errorPercent,
      100,
      'overview error rate',
    ),
    costIncreasePercent: readThreshold(
      query.overviewCostThreshold,
      rules.costIncreasePercent,
      Number.MAX_SAFE_INTEGER,
      'overview cost increase',
    ),
    baselineDays: rules.baselineDays,
  };
  const dates: string[] = [];
  for (let day = from; day <= to; day = shift(day, 1)) dates.push(day);
  const pairs = data.pairs.filter(
    (p) => (!region || p.region === region) && (!service || p.service === service),
  );
  const issues: Issue[] = [];
  const panels = unique(pairs.map((p) => p.region)).map((regionId) => {
    const members = pairs.filter((p) => p.region === regionId);
    const daily = dates.map((date) => {
      const errorBreaches = [],
        costBreaches = [];
      let requests = 0,
        errors = 0,
        cents = 0,
        reported = 0,
        priced = 0;
      for (const { service: name } of members) {
        const id = key(date, regionId, name),
          row = data.rows.get(id);
        const issue = (reason: string) => issues.push({ date, region: regionId, service: name, reason });
        if (!row) {
          issue(data.conflicts.has(id) ? 'Conflicting records' : 'Missing record');
          continue;
        }
        const serviceError = breachedErrorRate(row, overviewRules.errorPercent);
        if (serviceError !== null) errorBreaches.push({ service: name, errorRate: serviceError });
        reported++;
        requests += row.requests;
        errors += row.errors;
        if (!Number.isFinite(row.cost_usd) || row.cost_usd < 0) {
          issue('Unverified cost');
          continue;
        }
        const limit = dailyCostLimit(data, row, overviewRules);
        if (limit !== null && row.cost_usd > limit)
          costBreaches.push({ service: name, cost: row.cost_usd, threshold: limit });
        priced++;
        cents += Math.round(row.cost_usd * 100);
      }
      return {
        date,
        requests,
        errors,
        errorBreaches,
        costBreaches,
        errorRate: rate(errors, requests),
        cost: priced ? cents / 100 : null,
        reported,
        priced,
        expected: members.length,
      };
    });
    const sum = (field: 'requests' | 'errors' | 'reported' | 'priced' | 'expected') =>
      daily.reduce((total, day) => total + day[field], 0);
    const requests = sum('requests');
    return {
      region: regionId,
      services: members.map((p) => p.service).sort(),
      requests,
      errorRate: rate(sum('errors'), requests),
      cost: sum('priced')
        ? daily.reduce((acc, d) => acc + Math.round((d.cost ?? 0) * 100), 0) / 100
        : null,
      reported: sum('reported'),
      priced: sum('priced'),
      expected: sum('expected'),
      daily,
    };
  });
  const window = dateWindow(
    data.last,
    query.highlightRange ?? '1d',
    query.highlightFrom,
    query.highlightTo,
  );
  return {
    highlightWindow: window,
    ...findHighlights(data, pairs, window, activeRules),
    from,
    to,
    first: data.first,
    last: data.last,
    options: data.pairs,
    rules: activeRules,
    overviewRules,
    defaultRules: rules,
    panels,
    issues,
  };
}
