import { regionsOf, servicesOf } from '../../helpers/options.ts';
import type { ScopeFiltersProps } from '../../types/props.ts';

/** Region and service dropdowns. Both lists come from the usage data that the API sends. */
export function ScopeFilters({ options, scope, onChange }: ScopeFiltersProps) {
  return (
    <>
      <label>
        Region
        <select
          value={scope.region ?? ''}
          onChange={(e) => onChange({ region: e.target.value || undefined, service: undefined })}
        >
          <option value="">All regions</option>
          {regionsOf(options).map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <label>
        Service
        <select
          value={scope.service ?? ''}
          onChange={(e) => onChange({ ...scope, service: e.target.value || undefined })}
        >
          <option value="">All services</option>
          {servicesOf(options, scope.region).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
    </>
  );
}
