import { formatDate, formatMoney, formatPercent } from '../../helpers/format.ts';
import type { HighlightCardProps } from '../../types/props.ts';
import { Icon } from '../common/Icon.tsx';

export function HighlightCard({ item, singleDay, onSelect }: HighlightCardProps) {
  const isError = item.type === 'error';
  const format = isError ? formatPercent : formatMoney;
  return (
    <button className={'alert ' + (isError ? 'red' : 'gold')} onClick={() => onSelect(item)}>
      <div className="alert-kicker">
        <span>
          <Icon name={isError ? 'pulse' : 'coin'} size={15} />
          {singleDay ? 'DAILY' : 'PEAK DAILY'} {isError ? 'ERROR RATE' : 'SPEND'}
        </span>
        <Icon name="arrow" size={15} />
      </div>
      <div className="alert-value">{format(item.value)}</div>
      <strong>{item.service}</strong>
      <span className="region-code">{item.region}</span>
      <div className="alert-foot">
        {formatDate(item.date)} · {format(item.threshold)} threshold
      </div>
    </button>
  );
}
