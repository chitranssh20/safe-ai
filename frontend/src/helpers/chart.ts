import { CHART } from '../constants/chart.ts';
import type { ChartKind } from '../types/props.ts';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Maps day indexes and values to SVG coordinates for one trend chart. */
export function chartScale(values: (number | null)[], kind: ChartKind) {
  const count = values.length;
  const known = values.filter((v): v is number => v != null);
  const max = Math.max(kind === 'errorRate' ? 0.1 : 1, ...known) * CHART.headroom;
  const x = (i: number) => CHART.left + ((i + 0.5) * CHART.width) / count;
  const y = (v: number) => CHART.bottom - (v / max) * CHART.plotHeight;
  const line = values
    .map((v, i) => (v == null ? '' : (i === 0 || values[i - 1] == null ? 'M' : 'L') + x(i) + ' ' + y(v)))
    .join(' ');
  /** Day index under a horizontal position in view-box units. */
  const indexAt = (plotX: number) =>
    clamp(Math.floor(((plotX - CHART.left) / CHART.width) * count), 0, count - 1);
  return { max, x, y, line, indexAt, dayWidth: CHART.width / count };
}

/** First, middle and last day: the days that get a date label on the x axis. */
export const axisLabelIndexes = (count: number) => [
  ...new Set([0, Math.floor((count - 1) / 2), count - 1]),
];

export const stepIndex = (current: number | null, step: number, count: number) =>
  clamp((current ?? -1) + step, 0, count - 1);
