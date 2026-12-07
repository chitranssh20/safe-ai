import { formatDate, plural } from '../../helpers/format.ts';
import type { IssuesListProps } from '../../types/props.ts';

/** Lists rows that are missing, conflicting or have a cost that cannot be trusted. */
export function IssuesList({ items }: IssuesListProps) {
  if (!items.length) return null;
  return (
    <details className="warning">
      <summary>
        Incomplete data · {items.length} reporting {plural(items.length, 'issue')}
      </summary>
      <ul>
        {items.map((i) => (
          <li key={[i.date, i.service, i.region].join('/')}>
            {formatDate(i.date)} · {i.service} · {i.region} — {i.reason}
          </li>
        ))}
      </ul>
    </details>
  );
}
