import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { config } from './config.ts';
import { dashboard, prepare } from './usage.ts';
const data = prepare(JSON.parse(readFileSync(config.files.usage, 'utf8')));
test('latest week for Search has weighted error rate and a latest-day highlight', () => {
  const result = dashboard(data, { service: 'search' });
  assert.equal(result.from, '2026-10-24');
  assert.equal(result.panels.length, 1);
  assert.equal(result.panels[0].requests, 1564182);
  assert.equal(result.panels[0].errorRate, (42156 / 1564182) * 100);
  const alert = result.highlights.find((h) => h.type === 'error');
  assert.ok(alert);
  assert.equal(alert.days, 1);
  assert.equal(alert.date, '2026-10-30');
  assert.equal(alert.value.toFixed(2), '3.59');
});
test('missing and conflicting records reduce coverage; duplicates count once', () => {
  const oneDay = (day: string, extras: { region?: string; service?: string }) =>
    dashboard(data, { from: day, to: day, ...extras });
  const region = oneDay('2026-10-19', { region: 'ap-south-1' });
  assert.equal(region.issues.length, 2);
  assert.equal(region.panels[0].reported, 3);
  assert.equal(region.panels[0].expected, 5);
  assert.equal(oneDay('2026-10-12', { service: 'payments-api' }).panels[0].requests, 92895);
  assert.equal(oneDay('2026-10-09', { service: 'search' }).panels[0].cost, null);
  assert.throws(() => dashboard(data, { from: '2026-02-31', to: '2026-03-03' }));
});

test('Highlights windows are independent of the overview and include both custom endpoints', () => {
  for (const [preset, start] of Object.entries({
    '1d': '2026-10-30',
    '3d': '2026-10-28',
    '7d': '2026-10-24',
    '1m': '2026-10-01',
    '30d': '2026-10-01',
  })) {
    const result = dashboard(data, { from: '2026-10-05', to: '2026-10-05', highlightRange: preset });
    assert.deepEqual(result.highlightWindow, { from: start, to: '2026-10-30' });
    assert.equal(result.panels[0].daily[0].date, '2026-10-05');
  }
  const result = dashboard(data, {
    service: 'search',
    highlightRange: 'custom',
    highlightFrom: '2026-10-29',
    highlightTo: '2026-10-30',
  });
  assert.equal(result.highlights.find((h) => h.type === 'error')?.days, 2);
  assert.throws(() =>
    dashboard(data, {
      highlightRange: 'custom',
      highlightFrom: '2026-10-31',
      highlightTo: '2026-10-30',
    }),
  );
});

test('both sections support the same preset windows', () => {
  for (const preset of ['1d', '3d', '7d', '1m', '30d']) {
    const result = dashboard(data, { overviewRange: preset, highlightRange: preset });
    assert.deepEqual(result.highlightWindow, { from: result.from, to: result.to });
  }
});
test('error and cost thresholds can be changed independently', () => {
  const query = { highlightRange: '30d' };
  const base = dashboard(data, query);
  const errors = dashboard(data, { ...query, errorThreshold: '100' });
  assert.deepEqual(
    errors.highlights,
    base.highlights.filter((h) => h.type === 'cost'),
  );
  const costs = dashboard(data, { ...query, costThreshold: '5000' });
  assert.deepEqual(
    costs.highlights,
    base.highlights.filter((h) => h.type === 'error'),
  );
  assert.equal(dashboard(data, { errorThreshold: '0' }).rules.errorPercent, 0);
  assert.throws(() => dashboard(data, { costThreshold: '-1' }));
  assert.throws(() => dashboard(data, { errorThreshold: '101' }));
});

test('section thresholds start equal and change independently for error and cost', () => {
  const query = { overviewRange: '30d', highlightRange: '30d' };
  const base = dashboard(data, query);
  assert.deepEqual(base.rules, base.overviewRules);
  const days = base.panels.flatMap((p) => p.daily);
  assert.ok(days.some((d) => d.costBreaches.length));
  assert.ok(days.some((d) => d.errorBreaches.length));
  const quietOverview = dashboard(data, {
    ...query,
    overviewErrorThreshold: '100',
    overviewCostThreshold: '5000',
  });
  assert.deepEqual(quietOverview.highlights, base.highlights);
  assert.ok(
    quietOverview.panels.every((p) =>
      p.daily.every((d) => !d.errorBreaches.length && !d.costBreaches.length),
    ),
  );
  const quietHighlights = dashboard(data, { ...query, errorThreshold: '100', costThreshold: '5000' });
  assert.deepEqual(quietHighlights.highlights, []);
  assert.deepEqual(quietHighlights.panels, base.panels);
});
test('a service breach marks a chart day even if its traffic-weighted rate is below threshold', () => {
  const row = { date: '2026-10-30', region: 'test', p95_ms: 10, cost_usd: 1 };
  const sample = prepare([
    { ...row, service: 'small', requests: 10, errors: 1 },
    { ...row, service: 'large', requests: 1000, errors: 0 },
  ]);
  const panel = dashboard(sample, { overviewRange: '1d' }).panels[0];
  assert.ok(panel.errorRate !== null && panel.errorRate < 1);
  assert.deepEqual(panel.daily[0].errorBreaches, [{ service: 'small', errorRate: 10 }]);
});

test('regions and services come only from the usage file; periods come from the API', () => {
  const result = dashboard(data, {});
  assert.deepEqual(
    [...new Set(result.options.map((o) => o.region))].sort(),
    ['ap-south-1', 'ap-southeast-1', 'eu-west-1', 'us-east-1'],
  );
  assert.equal(new Set(result.options.map((o) => o.service)).size, 8);
  assert.deepEqual(
    result.periods.map((p) => p.id),
    config.periods.map((p) => p.id),
  );
  const row = { date: '2026-10-30', requests: 1, errors: 0, cost_usd: 1, p95_ms: 1 };
  const other = dashboard(prepare([{ ...row, region: 'xx-test-1', service: 'Alpha ' }]), {});
  assert.deepEqual(other.options, [{ region: 'xx-test-1', service: 'alpha' }]);
  assert.equal(other.panels[0].region, 'xx-test-1');
});

test('invalid rows are skipped and reported, and never crash or corrupt totals', () => {
  const ok = { date: '2026-10-30', region: 'r1', service: 'a', requests: 10, errors: 1, cost_usd: 1, p95_ms: 1 };
  const data = prepare([
    ok,
    { ...ok, service: undefined },
    { ...ok, service: 42 },
    { ...ok, region: '  ' },
    { ...ok, service: 'b', date: 'zzzz' },
    { ...ok, service: 'b', date: '2026-02-31' },
    { ...ok, service: 'b', requests: '10' },
    { ...ok, service: 'b', errors: -1 },
    { ...ok, service: 'b', errors: 11 },
    null,
    { ...ok, service: 'c', cost_usd: 'free' },
  ]);
  assert.deepEqual(
    data.rejected.map((r) => r.row + ' ' + r.reason),
    [
      '2 Missing service',
      '3 Missing service',
      '4 Missing region',
      '5 Invalid date',
      '6 Invalid date',
      '7 Invalid requests',
      '8 Invalid errors',
      '9 More errors than requests',
      '10 Row is not an object',
    ],
  );
  const result = dashboard(data, { overviewRange: '1d' });
  assert.equal(result.last, '2026-10-30');
  assert.equal(result.panels[0].requests, 20);
  assert.equal(result.panels[0].cost, 1);
  assert.deepEqual(result.issues, [
    { date: '2026-10-30', region: 'r1', service: 'c', reason: 'Unverified cost' },
  ]);
  assert.equal(result.rejected.length, 9);
  assert.equal(dashboard(prepare([ok, ok]), { overviewRange: '1d' }).issues.length, 0);
  assert.throws(() => prepare({}), /JSON array/);
  assert.throws(() => prepare([null]), /no valid rows/);
});

test('the real usage file has no invalid rows', () => {
  assert.deepEqual(data.rejected, []);
});
