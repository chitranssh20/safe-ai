import { config } from './config.ts';
import type {
  CostBreach,
  DailyPoint,
  DashboardResponse,
  DateRange,
  ErrorBreach,
  Highlight,
  Issue,
  IssueReason,
  RegionPanel,
  RejectedRow,
  ServiceRegion,
  ThresholdRules,
  UsageRecord,
} from '../shared/types.ts';

type UsageData = ReturnType<typeof prepare>;

const DAY = 86400000;
const rules = config.thresholds;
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

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * Checks the shape of one row of the usage file. Returns a clean record,
 * or the reason why the row cannot be used.
 * A cost that is not a number is kept as NaN: the row still counts for
 * requests and errors, and the cost is reported as "Unverified cost".
 */
export function parseRecord(value: unknown): UsageRecord | string {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return 'Row is not an object';
  const r = value as Record<string, unknown>;
  const service = text(r.service).toLowerCase();
  const region = text(r.region);
  if (!service) return 'Missing service';
  if (!region) return 'Missing region';
  if (!validDate(r.date)) return 'Invalid date';
  if (!isCount(r.requests)) return 'Invalid requests';
  if (!isCount(r.errors)) return 'Invalid errors';
  if (r.errors > r.requests) return 'More errors than requests';
  return {
    date: r.date,
    service,
    region,
    requests: r.requests,
    errors: r.errors,
    cost_usd: typeof r.cost_usd === 'number' ? r.cost_usd : NaN,
    p95_ms: typeof r.p95_ms === 'number' ? r.p95_ms : null,
  };
}

export function prepare(raw: unknown) {
  if (!Array.isArray(raw)) throw Error('The usage file must contain a JSON array of rows.');
  const rows = new Map<string, UsageRecord>(),
    conflicts = new Set<string>(),
    pairs = new Map<string, ServiceRegion>(),
    rejected: RejectedRow[] = [],
    dates = new Set<string>();
  raw.forEach((value, index) => {
    const row = parseRecord(value);
    if (typeof row === 'string') {
      rejected.push({ row: index + 1, reason: row });
      return;
    }
    const id = key(row.date, row.region, row.service);
    dates.add(row.date);
    pairs.set(key('', row.region, row.service), { region: row.region, service: row.service });
    const previous = rows.get(id);
    if (
      previous &&
      (['requests', 'errors', 'cost_usd', 'p95_ms'] as const).some(
        (field) => !Object.is(previous[field], row[field]),
      )
    ) {
      conflicts.add(id);
    }
    rows.set(id, row);
  });
  if (!dates.size) throw Error('The usage file has no valid rows.');
  for (const id of conflicts) rows.delete(id);
  const sorted = [...dates].sort();
  return {
    rows,
    conflicts,
    rejected,
    pairs: [...pairs.values()],
    first: sorted[0],
    last: sorted[sorted.length - 1],
  };
}

function dateWindow(last: string, preset: unknown, from: unknown, to: unknown): DateRange {
  const period = config.periods.find((p) => p.id === preset);
  if (period?.days) return { from: shift(last, 1 - period.days), to: last };
  if (period?.id === '1m') {
    const end = new Date(last);
    const previousMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0));
    previousMonth.setUTCDate(Math.min(end.getUTCDate(), previousMonth.getUTCDate()));
    return { from: shift(previousMonth.toISOString().slice(0, 10), 1), to: last };
  }
  if (
    period?.id === 'custom' &&
    validDate(from) &&
    validDate(to) &&
    from <= to &&
    Date.parse(to) - Date.parse(from) < config.maxRangeDays * DAY
  ) {
    return { from, to };
  }
  throw Error('Choose a valid date range of up to ' + config.maxRangeDays + ' days.');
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
    const event: Highlight = {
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

export function dashboard(data: UsageData, query: Record<string, unknown>): DashboardResponse {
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
    customOverview ? 'custom' : (query.overviewRange ?? config.defaultPeriods.overview),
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
  const panels = unique(pairs.map((p) => p.region)).map((regionId): RegionPanel => {
    const members = pairs.filter((p) => p.region === regionId);
    const daily = dates.map((date): DailyPoint => {
      const errorBreaches: ErrorBreach[] = [],
        costBreaches: CostBreach[] = [];
      let requests = 0,
        errors = 0,
        cents = 0,
        reported = 0,
        priced = 0;
      for (const { service: name } of members) {
        const id = key(date, regionId, name),
          row = data.rows.get(id);
        const issue = (reason: IssueReason) => issues.push({ date, region: regionId, service: name, reason });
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
    query.highlightRange ?? config.defaultPeriods.highlights,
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
    periods: config.periods.map(({ id, label }) => ({ id, label })),
    defaultPeriods: config.defaultPeriods,
    rules: activeRules,
    overviewRules,
    defaultRules: rules,
    panels,
    issues,
    rejected: data.rejected,
  };
}
