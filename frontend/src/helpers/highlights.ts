import type { Highlight } from '../types/dashboard.ts';

/**
 * Picks the cards to show first: the worst error highlight, the worst cost
 * highlight, then the next worst of any type. The API sorts by severity.
 */
export function pickTopHighlights(highlights: Highlight[], limit: number) {
  const top: Highlight[] = [];
  for (const type of ['error', 'cost'] as const) {
    const worst = highlights.find((h) => h.type === type);
    if (worst) top.push(worst);
  }
  for (const h of highlights) if (top.length < limit && !top.includes(h)) top.push(h);
  return top.slice(0, limit);
}

export const highlightKey = (h: Highlight) => [h.type, h.service, h.region].join('/');
