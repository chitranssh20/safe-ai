export const formatDate = (date: string) =>
  new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

export const formatRange = (from: string, to: string) =>
  from === to ? formatDate(from) : formatDate(from) + ' – ' + formatDate(to);

export const formatMoney = (n: number | null) =>
  n == null ? '—' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export const formatPercent = (n: number | null) => (n == null ? '—' : n.toFixed(2) + '%');

export const formatCompact = (n: number) =>
  Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 }).format(n);

export const plural = (count: number, one: string, many = one + 's') => (count === 1 ? one : many);
