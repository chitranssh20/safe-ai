/** SVG path data for each icon (24 × 24 view box). */
export const ICON_PATHS = {
  pulse: 'M2 12h5l3-8 4 16 3-8h5',
  spark: 'm13 2-9 12h7l-1 8 10-13h-7z',
  globe: 'M2 12h20 M12 2c5 4 5 16 0 20 M12 2c-5 4-5 16 0 20',
  coin: 'M16 8h-5a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H8 M12 6v12',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  calendar: 'M4 7h16v14H4z M8 3v6m8-6v6M4 12h16',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  info: 'M12 11v6m0-10v1',
};

/** Icons that are drawn inside a circle. */
export const CIRCLED_ICONS: (keyof typeof ICON_PATHS)[] = ['coin', 'globe', 'info'];
