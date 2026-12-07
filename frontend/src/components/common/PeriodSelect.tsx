import type { PeriodId } from '../../types/dashboard.ts';
import type { PeriodSelectProps } from '../../types/props.ts';

export function PeriodSelect({ label, className, periods, value, onChange }: PeriodSelectProps) {
  return (
    <label className={className}>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value as PeriodId)}>
        {periods.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
    </label>
  );
}
