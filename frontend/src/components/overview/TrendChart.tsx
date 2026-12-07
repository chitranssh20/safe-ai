import { useId, useState } from 'react';
import { CHART } from '../../constants/chart.ts';
import { axisLabelIndexes, chartScale, stepIndex } from '../../helpers/chart.ts';
import { formatCompact, formatDate, formatMoney, formatPercent, formatRange } from '../../helpers/format.ts';
import type { TrendChartProps } from '../../types/props.ts';

/** Daily error rate (line) or daily spend (bars) for one region, with threshold breaches marked. */
export function TrendChart({ panel, kind, threshold }: TrendChartProps) {
  const points = panel.daily;
  const isError = kind === 'errorRate';
  const format = isError ? formatPercent : formatMoney;
  const clipId = useId();
  const [active, setActive] = useState<number | null>(null);
  const current = active === null ? undefined : points[active];

  const values = points.map((p) => p[kind]);
  const { max, x, y, line, indexAt, dayWidth } = chartScale(values, kind);
  const breachedDays = isError
    ? points.flatMap((day, index) => (day.errorBreaches.length ? [index] : []))
    : [];
  const partial = isError ? panel.reported < panel.expected : panel.priced < panel.expected;

  return (
    <section className={'plot ' + (isError ? 'errors' : 'spend')}>
      <div className="plot-head">
        <span>
          <i />
          {isError ? 'Error rate' : 'Recorded spend'} ·{' '}
          {formatRange(points[0].date, points[points.length - 1].date)}
        </span>
        {partial && <em>Partial data</em>}
      </div>
      <div className="value">{format(panel[kind])}</div>
      <div className="metric-note">
        {isError ? formatCompact(panel.requests) + ' requests' : 'USD · selected period'}
      </div>
      {breachedDays.length > 0 && (
        <div className="breach-key">◆ Service error rate above {threshold}%</div>
      )}
      {!isError && points.some((p) => p.costBreaches.length > 0) && (
        <div className="cost-key">◆ Service spend more than {threshold}% above baseline</div>
      )}
      <svg
        className="chart"
        viewBox={CHART.viewBox}
        role="img"
        aria-label={(isError ? 'Error rate' : 'Spend') + ' trend for ' + panel.region}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            setActive((i) => stepIndex(i, e.key === 'ArrowRight' ? 1 : -1, points.length));
          }
        }}
        onFocus={() => setActive(0)}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
        onMouseMove={(e) => {
          const matrix = e.currentTarget.getScreenCTM();
          if (!matrix) return;
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
          setActive(indexAt(p.x));
        }}
      >
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={CHART.left} x2={CHART.right} y1={y(max * v)} y2={y(max * v)} className="guide" />
            <text x={CHART.left - 7} y={y(max * v) + 3} textAnchor="end">
              {isError ? (max * v).toFixed(max < 1 ? 2 : 1) + '%' : '$' + Math.round(max * v)}
            </text>
          </g>
        ))}
        {isError && <path d={line} className="trend" />}
        {breachedDays.length > 0 && (
          <>
            <defs>
              <clipPath id={clipId}>
                {breachedDays.map((i) => (
                  <rect
                    key={i}
                    x={CHART.left + i * dayWidth}
                    y={CHART.top}
                    width={dayWidth}
                    height={CHART.areaHeight}
                  />
                ))}
              </clipPath>
            </defs>
            <g clipPath={'url(#' + clipId + ')'}>
              <rect
                x={CHART.left}
                y={CHART.top}
                width={CHART.width}
                height={CHART.areaHeight}
                className="breach-window"
              />
              <path d={line} className="trend breach-segment" />
            </g>
          </>
        )}
        {points.map((p, i) => {
          const value = p[kind];
          if (value == null)
            return (
              <text key={i} x={x(i)} y="78" textAnchor="middle">
                ×
              </text>
            );
          if (!isError)
            return (
              <rect
                key={i}
                x={x(i) - Math.min(13, 125 / points.length)}
                y={y(value)}
                width={Math.min(26, 250 / points.length)}
                height={Math.max(1, CHART.bottom - y(value))}
                rx="2"
                className={
                  p.costBreaches.length ? 'cost-breach bar' : p.priced < p.expected ? 'partial bar' : 'bar'
                }
              />
            );
          if (p.errorBreaches.length)
            return (
              <path
                key={i}
                transform={'translate(' + x(i) + ' ' + y(value) + ')'}
                d="M0 -4.5 L4.5 0 0 4.5 -4.5 0 Z"
                className="breach-point"
              >
                <title>
                  {formatDate(p.date)} ·{' '}
                  {p.errorBreaches.map((b) => b.service + ' ' + formatPercent(b.errorRate)).join(', ')}
                </title>
              </path>
            );
          return (
            <circle
              key={i}
              cx={x(i)}
              cy={y(value)}
              r={points.length > 14 ? 2 : 3.4}
              className={p.reported < p.expected ? 'partial dot' : 'dot'}
            />
          );
        })}
        {axisLabelIndexes(points.length).map((i) => (
          <text key={i} x={x(i)} y={CHART.labelY} textAnchor="middle">
            {formatDate(points[i].date)}
          </text>
        ))}
        {current && active !== null && (
          <line x1={x(active)} x2={x(active)} y1="8" y2="83" className="cursor" />
        )}
      </svg>
      {current && (
        <div className="tip">
          {formatDate(current.date)} · {format(current[kind])} ·{' '}
          {isError
            ? current.errors.toLocaleString() + ' errors / ' + current.requests.toLocaleString() + ' requests'
            : current.priced + ' of ' + current.expected + ' costs reported'}
          {!isError && current.costBreaches.length > 0 && (
            <div>
              Above cost threshold ·{' '}
              {current.costBreaches.map((b) => b.service + ' ' + formatMoney(b.cost)).join(', ')}
            </div>
          )}
          {isError && current.errorBreaches.length > 0 && (
            <div>
              Above threshold ·{' '}
              {current.errorBreaches.map((b) => b.service + ' ' + formatPercent(b.errorRate)).join(', ')}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
