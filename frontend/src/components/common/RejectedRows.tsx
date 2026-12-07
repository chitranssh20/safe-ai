import { plural } from '../../helpers/format.ts';
import type { RejectedRowsProps } from '../../types/props.ts';

/** Rows of the usage file that failed validation. They are not in any number on the page. */
export function RejectedRows({ rows }: RejectedRowsProps) {
  if (!rows.length) return null;
  return (
    <details className="warning">
      <summary>
        {rows.length} {plural(rows.length, 'row')} of the usage file skipped · not in any total
      </summary>
      <ul>
        {rows.map((r) => (
          <li key={r.row}>
            Row {r.row} — {r.reason}
          </li>
        ))}
      </ul>
    </details>
  );
}
