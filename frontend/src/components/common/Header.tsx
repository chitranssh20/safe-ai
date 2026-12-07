import { formatDate } from '../../helpers/format.ts';
import { Icon } from './Icon.tsx';
import type { HeaderProps } from '../../types/props.ts';

export function Header({ lastDate, onHome }: HeaderProps) {
  return (
    <header>
      <div className="shell mast">
        <div className="brand">
          <span className="mark">
            <Icon name="pulse" size={24} />
          </span>
          Safe AI
        </div>
        <span className="mast-label">Service operations</span>
        <button className="home" onClick={onHome}>
          Dashboard home
        </button>
        <span className="asof">
          <Icon name="calendar" size={15} />
          {lastDate
            ? 'Data through ' + formatDate(lastDate) + ', ' + lastDate.slice(0, 4)
            : 'Usage dashboard'}
        </span>
      </div>
    </header>
  );
}
