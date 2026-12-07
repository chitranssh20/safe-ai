import { plural } from '../../helpers/format.ts';
import type { RegionCardProps } from '../../types/props.ts';
import { Icon } from '../common/Icon.tsx';
import { TrendChart } from './TrendChart.tsx';

export function RegionCard({ panel, rules }: RegionCardProps) {
  return (
    <article className="panel">
      <div className="panel-head">
        <span className="globe">
          <Icon name="globe" size={21} />
        </span>
        <div>
          <h3>{panel.region}</h3>
        </div>
        <span className="service-count">
          {panel.services.length} {plural(panel.services.length, 'service')}
        </span>
      </div>
      <div className="plots">
        <TrendChart panel={panel} kind="errorRate" threshold={rules.errorPercent} />
        <TrendChart panel={panel} kind="cost" threshold={rules.costIncreasePercent} />
      </div>
    </article>
  );
}
