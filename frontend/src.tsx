import React, { useEffect, useId, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type {
  DashboardResponse,
  Highlight as Alert,
  Issue,
  RegionPanel,
  ThresholdRules,
} from '../backend/usage.ts';
import './style.css';

interface Filters {
  service?: string;
  region?: string;
  from?: string;
  to?: string;
  overviewRange?: string;
  highlightRange?: string;
  highlightFrom?: string;
  highlightTo?: string;
  errorThreshold?: number;
  costThreshold?: number;
  overviewErrorThreshold?: number;
  overviewCostThreshold?: number;
}

interface ThresholdProps {
  section: string;
  rules: ThresholdRules;
  defaults: ThresholdRules;
  onApply: (errorPercent: number, costPercent: number) => void;
}

const cities: Record<string, string> = {
  'ap-south-1': 'Mumbai',
  'ap-southeast-1': 'Singapore',
  'eu-west-1': 'Ireland',
  'us-east-1': 'N. Virginia',
};
const pretty = (d: string) =>
  new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
const money = (n: number | null) =>
  n == null ? '—' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const pct = (n: number | null) => (n == null ? '—' : n.toFixed(2) + '%');
const compact = (n: number) =>
  Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 }).format(n);
const paths = {
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  spark: 'm13 2-9 12h7l-1 8 10-13h-7z',
  globe: 'M2 12h20 M12 2c5 4 5 16 0 20 M12 2c-5 4-5 16 0 20',
  coin: 'M16 8h-5a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H8 M12 6v12',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  calendar: 'M4 7h16v14H4z M8 3v6m8-6v6M4 12h16',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  info: 'M12 11v6m0-10v1',
};
function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {['coin', 'globe', 'info'].includes(name) && <circle cx="12" cy="12" r="10" />}
      <path d={paths[name]} />
    </svg>
  );
}

const displayRange = (from: string, to: string) =>
  from === to ? pretty(from) : pretty(from) + ' – ' + pretty(to);

function PeriodOptions() {
  return (
    <>
      <option value="1d">Last 24 hours</option>
      <option value="3d">Last 3 days</option>
      <option value="7d">Last 7 days</option>
      <option value="1m">Last 1 month</option>
      <option value="30d">Last 30 days</option>
      <option value="custom">Custom range</option>
    </>
  );
}

function Thresholds({ section, rules, defaults, onApply }: ThresholdProps) {
  const [error, setError] = useState(String(rules.errorPercent));
  const [cost, setCost] = useState(String(rules.costIncreasePercent));
  function restore() {
    setError(String(defaults.errorPercent));
    setCost(String(defaults.costIncreasePercent));
    onApply(defaults.errorPercent, defaults.costIncreasePercent);
  }
  return (
    <details className="thresholds">
      <summary>
        {section} thresholds{' '}
        <span>
          Error &gt; {rules.errorPercent}% · Cost increase &gt; {rules.costIncreasePercent}%
        </span>
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onApply(Number(error), Number(cost));
        }}
      >
        <label>
          Daily error rate (%)
          <input
            type="number"
            min="0"
            max="100"
            step="any"
            required
            value={error}
            onChange={(e) => setError(e.target.value)}
          />
        </label>
        <label>
          Daily cost increase (%)
          <input
            type="number"
            min="0"
            step="any"
            required
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </label>
        <button>Apply thresholds</button>
        <button type="button" onClick={restore}>
          Restore defaults
        </button>
        <p>Cost is compared with the same service and region’s previous seven complete days.</p>
      </form>
    </details>
  );
}

function Issues({ items }: { items: Issue[] }) {
  return (
    items.length > 0 && (
      <details className="warning">
        <summary>
          Incomplete data · {items.length} reporting {items.length === 1 ? 'issue' : 'issues'}
        </summary>
        <ul>
          {items.map((i) => (
            <li key={[i.date, i.service, i.region].join('/')}>
              {pretty(i.date)} · {i.service} · {i.region} — {i.reason}
            </li>
          ))}
        </ul>
      </details>
    )
  );
}

function Chart({
  panel,
  kind,
  threshold,
}: {
  panel: RegionPanel;
  kind: 'cost' | 'errorRate';
  threshold: number;
}) {
  const points = panel.daily,
    error = kind === 'errorRate',
    format = error ? pct : money;
  const clipId = useId();
  const dayWidth = 426 / points.length;
  const breachedDays = error
    ? points.flatMap((day, index) => (day.errorBreaches.length ? [index] : []))
    : [];
  const [active, setActive] = useState<number | null>(null);
  const current = active === null ? undefined : points[active];
  const values = points.map((p) => p[kind]),
    max = Math.max(error ? 0.1 : 1, ...values.filter((v) => v != null)) * 1.12;
  const x = (i: number) => 44 + ((i + 0.5) * 426) / points.length,
    y = (v: number) => 81 - (v / max) * 70;
  const line = values
    .map((v, i) => (v == null ? '' : (i === 0 || values[i - 1] == null ? 'M' : 'L') + x(i) + ' ' + y(v)))
    .join(' ');
  const partial = error ? panel.reported < panel.expected : panel.priced < panel.expected;
  return (
    <section className={'plot ' + (error ? 'errors' : 'spend')}>
      <div className="plot-head">
        <span>
          <i />
          {error ? 'Error rate' : 'Recorded spend'} ·{' '}
          {displayRange(points[0].date, points[points.length - 1].date)}
        </span>
        {partial && <em>Partial data</em>}
      </div>
      <div className="value">{format(panel[kind === 'cost' ? 'cost' : 'errorRate'])}</div>
      <div className="metric-note">
        {error ? compact(panel.requests) + ' requests' : 'USD · selected period'}
      </div>
      {breachedDays.length > 0 && (
        <div className="breach-key">◆ Service error rate above {threshold}%</div>
      )}
      {!error && points.some((p) => p.costBreaches.length > 0) && (
        <div className="cost-key">◆ Service spend more than {threshold}% above baseline</div>
      )}
      <svg
        className="chart"
        viewBox="0 0 480 109"
        role="img"
        aria-label={(error ? 'Error rate' : 'Spend') + ' trend for ' + panel.region}
        tabIndex={0}
        onKeyDown={(e) => {
          if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
            e.preventDefault();
            setActive((i) =>
              Math.max(0, Math.min(points.length - 1, (i ?? -1) + (e.key === 'ArrowRight' ? 1 : -1))),
            );
          }
        }}
        onFocus={() => setActive(0)}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
        onMouseMove={(e) => {
          const matrix = e.currentTarget.getScreenCTM();
          if (!matrix) return;
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
          setActive(
            Math.min(points.length - 1, Math.max(0, Math.floor(((p.x - 44) / 426) * points.length))),
          );
        }}
      >
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1="44" x2="470" y1={y(max * v)} y2={y(max * v)} className="guide" />
            <text x="37" y={y(max * v) + 3} textAnchor="end">
              {error ? (max * v).toFixed(max < 1 ? 2 : 1) + '%' : '$' + Math.round(max * v)}
            </text>
          </g>
        ))}
        {error && <path d={line} className="trend" />}
        {breachedDays.length > 0 && (
          <>
            <defs>
              <clipPath id={clipId}>
                {breachedDays.map((i) => (
                  <rect key={i} x={44 + i * dayWidth} y="5" width={dayWidth} height="77" />
                ))}
              </clipPath>
            </defs>
            <g clipPath={'url(#' + clipId + ')'}>
              <rect x="44" y="5" width="426" height="77" className="breach-window" />
              <path d={line} className="trend breach-segment" />
            </g>
          </>
        )}
        {points.map((p, i) =>
          p[kind] == null ? (
            <text key={i} x={x(i)} y="78" textAnchor="middle">
              ×
            </text>
          ) : error ? (
            p.errorBreaches.length > 0 ? (
              <path
                key={i}
                transform={'translate(' + x(i) + ' ' + y(p[kind]) + ')'}
                d="M0 -4.5 L4.5 0 0 4.5 -4.5 0 Z"
                className="breach-point"
              >
                <title>
                  {pretty(p.date)} ·{' '}
                  {p.errorBreaches.map((b) => b.service + ' ' + pct(b.errorRate)).join(', ')}
                </title>
              </path>
            ) : (
              <circle
                key={i}
                cx={x(i)}
                cy={y(p[kind])}
                r={points.length > 14 ? 2 : 3.4}
                className={p.reported < p.expected ? 'partial dot' : 'dot'}
              />
            )
          ) : (
            <rect
              key={i}
              x={x(i) - Math.min(13, 125 / points.length)}
              y={y(p[kind])}
              width={Math.min(26, 250 / points.length)}
              height={Math.max(1, 81 - y(p[kind]))}
              rx="2"
              className={
                p.costBreaches.length ? 'cost-breach bar' : p.priced < p.expected ? 'partial bar' : 'bar'
              }
            />
          ),
        )}
        {[...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])].map((i) => (
          <text key={i} x={x(i)} y="103" textAnchor="middle">
            {pretty(points[i].date)}
          </text>
        ))}
        {current && active !== null && (
          <line x1={x(active)} x2={x(active)} y1="8" y2="83" className="cursor" />
        )}
      </svg>
      {current && (
        <div className="tip">
          {pretty(current.date)} · {format(current[kind])} ·{' '}
          {error
            ? current.errors.toLocaleString() +
              ' errors / ' +
              current.requests.toLocaleString() +
              ' requests'
            : current.priced + ' of ' + current.expected + ' costs reported'}
          {!error && current.costBreaches.length > 0 && (
            <div>
              Above cost threshold ·{' '}
              {current.costBreaches.map((b) => b.service + ' ' + money(b.cost)).join(', ')}
            </div>
          )}
          {error && current.errorBreaches.length > 0 && (
            <div>
              Above threshold ·{' '}
              {current.errorBreaches.map((b) => b.service + ' ' + pct(b.errorRate)).join(', ')}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function Highlight({
  item,
  onSelect,
  singleDay,
}: {
  item: Alert;
  onSelect: (item: Alert) => void;
  singleDay: boolean;
}) {
  const err = item.type === 'error';
  return (
    <button className={'alert ' + (err ? 'red' : 'gold')} onClick={() => onSelect(item)}>
      <div className="alert-kicker">
        <span>
          <Icon name={err ? 'pulse' : 'coin'} size={15} />
          {singleDay ? 'DAILY' : 'PEAK DAILY'} {err ? 'ERROR RATE' : 'SPEND'}
        </span>
        <Icon name="arrow" size={15} />
      </div>
      <div className="alert-value">{err ? pct(item.value) : money(item.value)}</div>
      <strong>{item.service}</strong>
      <span className="region-code">{item.region}</span>
      <div className="alert-foot">
        {pretty(item.date)} · {err ? pct(item.threshold) : money(item.threshold)} threshold
      </div>
    </button>
  );
}
function App() {
  const [query, setQuery] = useState<Filters>({}),
    [data, setData] = useState<DashboardResponse | null>(null),
    [failure, setFailure] = useState(''),
    [busy, setBusy] = useState(true);
  const [all, setAll] = useState(false),
    [custom, setCustom] = useState(false),
    [draft, setDraft] = useState({ from: '', to: '' });
  const [editingHighlightDates, setEditingHighlightDates] = useState(false);
  const [highlightDraft, setHighlightDraft] = useState({ from: '', to: '' });
  const overview = useRef<HTMLElement>(null);
  function goHome() {
    setCustom(false);
    setEditingHighlightDates(false);
    setAll(false);
    setQuery((q) => ({
      errorThreshold: q.errorThreshold,
      costThreshold: q.costThreshold,
      overviewErrorThreshold: q.overviewErrorThreshold,
      overviewCostThreshold: q.overviewCostThreshold,
    }));
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('highlights-title')?.focus({ preventScroll: true });
  }
  function selectHighlightRange(preset: string) {
    if (!data) return;
    if (preset === 'custom') {
      setHighlightDraft({ ...data.highlightWindow });
      setEditingHighlightDates(true);
    } else {
      setEditingHighlightDates(false);
      setQuery((q) => ({
        ...q,
        highlightRange: preset,
        highlightFrom: undefined,
        highlightTo: undefined,
      }));
    }
  }
  useEffect(() => {
    const ctrl = new AbortController();
    setBusy(true);
    setFailure('');
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
    fetch('/api/usage?' + params, { signal: ctrl.signal })
      .then(async (r): Promise<DashboardResponse> => {
        const payload = await r.json();
        if (!r.ok) throw Error(payload.error);
        return payload;
      })
      .then((value) => {
        setData(value);
        setBusy(false);
        setAll(false);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          setFailure(e.message);
          setBusy(false);
        }
      });
    return () => ctrl.abort();
  }, [query]);
  const options = data?.options ?? [],
    regions = [...new Set(options.map((p) => p.region))].sort();
  const services = [
    ...new Set(options.filter((p) => !query.region || p.region === query.region).map((p) => p.service)),
  ].sort();
  const highlights = data?.highlights ?? [],
    top: Alert[] = [];
  for (const type of ['error', 'cost']) {
    const item = highlights.find((h) => h.type === type);
    if (item) top.push(item);
  }
  for (const h of highlights) if (top.length < 3 && !top.includes(h)) top.push(h);
  function selectItem(item: Alert) {
    setCustom(true);
    setDraft({ from: item.date, to: item.date });
    setQuery((q) => ({
      ...q,
      from: item.date,
      to: item.date,
      region: item.region,
      service: item.service,
    }));
    overview.current?.scrollIntoView({ behavior: 'smooth' });
  }
  const preset = custom ? 'custom' : query.overviewRange || '7d';
  return (
    <>
      <header>
        <div className="shell mast">
          <div className="brand">
            <span className="mark">
              <Icon name="pulse" size={24} />
            </span>
            Safe AI
          </div>
          <span className="mast-label">Service operations</span>
          <button className="home" onClick={goHome}>
            Dashboard home
          </button>
          <span className="asof">
            <Icon name="calendar" size={15} />
            {data
              ? 'Data through ' + pretty(data.last) + ', ' + data.last.slice(0, 4)
              : 'Usage dashboard'}
          </span>
        </div>
      </header>
      <main className="shell">
        {failure && (
          <div className="warning" role="alert">
            {failure} <button onClick={() => setQuery({ ...query })}>Retry</button>
          </div>
        )}
        {!data ? (
          <h1>{failure ? 'Dashboard unavailable' : 'Loading dashboard…'}</h1>
        ) : (
          <>
            <section className="highlights">
              <div className="section-top">
                <div>
                  <div className="eyebrow">
                    <span className="live-dot" /> THRESHOLD MONITOR
                  </div>
                  <h1 id="highlights-title" tabIndex={-1}>
                    Highlights
                  </h1>
                </div>
                <label className="highlight-filter">
                  Highlights period
                  <select
                    value={editingHighlightDates ? 'custom' : query.highlightRange || '1d'}
                    onChange={(e) => selectHighlightRange(e.target.value)}
                  >
                    <PeriodOptions />
                  </select>
                </label>
              </div>
              {editingHighlightDates && (
                <form
                  className="custom"
                  aria-label="Custom Highlights dates"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setQuery((q) => ({
                      ...q,
                      highlightRange: 'custom',
                      highlightFrom: highlightDraft.from,
                      highlightTo: highlightDraft.to,
                    }));
                  }}
                >
                  {(['from', 'to'] as const).map((k) => (
                    <label key={k}>
                      {k === 'from' ? 'Highlights from' : 'Highlights through'}
                      <input
                        required
                        type="date"
                        min={k === 'to' ? highlightDraft.from : data.first}
                        max={k === 'from' ? highlightDraft.to : data.last}
                        value={highlightDraft[k]}
                        onChange={(e) => setHighlightDraft({ ...highlightDraft, [k]: e.target.value })}
                      />
                    </label>
                  ))}
                  <button>Apply dates</button>
                </form>
              )}
              <Thresholds
                section="Highlights"
                rules={data.rules}
                defaults={data.defaultRules}
                onApply={(errorThreshold, costThreshold) =>
                  setQuery((q) => ({ ...q, errorThreshold, costThreshold }))
                }
              />
              <p className="highlight-dates">
                {displayRange(data.highlightWindow.from, data.highlightWindow.to)}
              </p>
              {highlights.length ? (
                <>
                  <div className="alerts" id="threshold-alerts">
                    {(all ? highlights : top).map((h) => (
                      <Highlight
                        key={[h.type, h.service, h.region].join('/')}
                        item={h}
                        singleDay={data.highlightWindow.from === data.highlightWindow.to}
                        onSelect={selectItem}
                      />
                    ))}
                  </div>
                  <div className="alerts-bottom">
                    <span>
                      {highlights.length} service threshold{' '}
                      {highlights.length === 1 ? 'alert' : 'alerts'} in this period
                    </span>
                    {highlights.length > top.length && (
                      <button
                        aria-controls="threshold-alerts"
                        aria-expanded={all}
                        onClick={() => setAll(!all)}
                      >
                        {all ? 'Show fewer' : 'View all ' + highlights.length + ' alerts'}{' '}
                        <Icon name="arrow" size={14} />
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <p className="clear">No threshold breaches in the reported data.</p>
              )}
              <Issues items={data.highlightIssues} />
            </section>
            <section ref={overview} className="overview">
              <div className="section-top">
                <div>
                  <div className="eyebrow">
                    <Icon name="grid" size={13} /> REGIONAL METRICS
                  </div>
                  <h2>Overview</h2>
                </div>
              </div>
              <Thresholds
                section="Overview"
                rules={data.overviewRules}
                defaults={data.defaultRules}
                onApply={(overviewErrorThreshold, overviewCostThreshold) =>
                  setQuery((q) => ({ ...q, overviewErrorThreshold, overviewCostThreshold }))
                }
              />
              <div className="filters">
                <label>
                  Overview period
                  <select
                    value={preset}
                    onChange={(e) => {
                      const value = e.target.value;
                      setCustom(value === 'custom');
                      if (value === 'custom') setDraft({ from: data.from, to: data.to });
                      else
                        setQuery((q) => ({
                          ...q,
                          overviewRange: value,
                          from: undefined,
                          to: undefined,
                        }));
                    }}
                  >
                    <PeriodOptions />
                  </select>
                </label>
                <label>
                  Region
                  <select
                    value={query.region || ''}
                    onChange={(e) => setQuery((q) => ({ ...q, region: e.target.value, service: '' }))}
                  >
                    <option value="">All regions</option>
                    {regions.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Service
                  <select
                    value={query.service || ''}
                    onChange={(e) => setQuery((q) => ({ ...q, service: e.target.value }))}
                  >
                    <option value="">All services</option>
                    {services.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <button
                  className="reset"
                  onClick={() => {
                    setCustom(false);
                    setQuery((q) => ({
                      ...q,
                      overviewRange: undefined,
                      from: undefined,
                      to: undefined,
                      service: undefined,
                      region: undefined,
                    }));
                  }}
                >
                  Reset
                </button>
              </div>
              {custom && (
                <form
                  className="custom"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setQuery((q) => ({ ...q, ...draft }));
                  }}
                >
                  {(['from', 'to'] as const).map((k) => (
                    <label key={k}>
                      {k === 'from' ? 'From' : 'Through'}
                      <input
                        required
                        type="date"
                        min={k === 'to' ? draft.from : data.first}
                        max={k === 'from' ? draft.to : data.last}
                        value={draft[k]}
                        onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                      />
                    </label>
                  ))}
                  <button>Apply range</button>
                </form>
              )}
              <Issues items={data.issues} />
              <div className="panels" aria-busy={busy}>
                {data.panels.map((p) => (
                  <article key={p.region} className="panel">
                    <div className="panel-head">
                      <span className="globe">
                        <Icon name="globe" size={21} />
                      </span>
                      <div>
                        <h3>{cities[p.region] || p.region}</h3>
                        <code>{p.region}</code>
                      </div>
                      <span className="service-count">
                        {p.services.length} {p.services.length === 1 ? 'service' : 'services'}
                      </span>
                    </div>
                    <div className="plots">
                      <Chart panel={p} kind="errorRate" threshold={data.overviewRules.errorPercent} />
                      <Chart panel={p} kind="cost" threshold={data.overviewRules.costIncreasePercent} />
                    </div>
                  </article>
                ))}
              </div>
              <button className="return-home" onClick={goHome}>
                ↑ Back to dashboard home
              </button>
            </section>
          </>
        )}
      </main>
    </>
  );
}
const root = document.getElementById('root');
if (!root) throw new Error('Missing application root');
createRoot(root).render(<App />);
