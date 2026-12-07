import { useEffect, useState } from 'react';
import type { DashboardResponse } from '../types/dashboard.ts';
import { fetchDashboard } from '../api/dashboard.ts';
import type { DashboardFilters } from '../types/filters.ts';

/** Loads the dashboard for the given filters. Keeps the last good data while a new request runs. */
export function useDashboard(filters: DashboardFilters) {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetchDashboard(filters, controller.signal)
      .then((value) => {
        setData(value);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [filters, attempt]);

  return { data, error, loading, retry: () => setAttempt((n) => n + 1) };
}
