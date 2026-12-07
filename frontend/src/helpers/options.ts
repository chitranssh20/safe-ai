import type { ServiceRegion } from '../types/dashboard.ts';

const uniqueSorted = (values: string[]) => [...new Set(values)].sort();

/** Regions found in the usage data. */
export const regionsOf = (options: ServiceRegion[]) => uniqueSorted(options.map((o) => o.region));

/** Services found in the usage data, limited to one region when a region is selected. */
export const servicesOf = (options: ServiceRegion[], region?: string) =>
  uniqueSorted(options.filter((o) => !region || o.region === region).map((o) => o.service));
