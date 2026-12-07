import { CIRCLED_ICONS, ICON_PATHS } from '../../constants/icons.ts';
import type { IconProps } from '../../types/props.ts';

export function Icon({ name, size = 18 }: IconProps) {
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
      {CIRCLED_ICONS.includes(name) && <circle cx="12" cy="12" r="10" />}
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
