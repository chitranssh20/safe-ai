import { useRef, useState } from 'react';
import { HighlightsSection } from './components/highlights/HighlightsSection.tsx';
import { Header } from './components/common/Header.tsx';
import { RejectedRows } from './components/common/RejectedRows.tsx';
import { OverviewSection } from './components/overview/OverviewSection.tsx';
import { useDashboard } from './hooks/useDashboard.ts';
import type { Highlight } from './types/dashboard.ts';
import { type DashboardFilters, emptyFilters } from './types/filters.ts';

export function App() {
  const [filters, setFilters] = useState<DashboardFilters>(emptyFilters);
  // Changing this key remounts both sections, which clears their local UI state.
  const [resetKey, setResetKey] = useState(0);
  const { data, error, loading, retry } = useDashboard(filters);
  const overviewRef = useRef<HTMLElement>(null);

  /** Clears periods and scope but keeps the thresholds the user set. */
  function goHome() {
    setFilters((f) => ({
      scope: {},
      overview: { thresholds: f.overview.thresholds },
      highlights: { thresholds: f.highlights.thresholds },
    }));
    setResetKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('highlights-title')?.focus({ preventScroll: true });
  }

  /** Shows the service and day of a highlight in the overview. */
  function openInOverview(item: Highlight) {
    setFilters((f) => ({
      ...f,
      scope: { region: item.region, service: item.service },
      overview: { ...f.overview, period: { preset: 'custom', range: { from: item.date, to: item.date } } },
    }));
    overviewRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <>
      <Header lastDate={data?.last ?? null} onHome={goHome} />
      <main className="shell">
        {error && (
          <div className="warning" role="alert">
            {error} <button onClick={retry}>Retry</button>
          </div>
        )}
        {!data ? (
          <h1>{error ? 'Dashboard unavailable' : 'Loading dashboard…'}</h1>
        ) : (
          <>
            <RejectedRows rows={data.rejected} />
            <HighlightsSection
              key={'highlights-' + resetKey}
              data={data}
              period={filters.highlights.period}
              onPeriodChange={(period) =>
                setFilters((f) => ({ ...f, highlights: { ...f.highlights, period } }))
              }
              onThresholdsChange={(thresholds) =>
                setFilters((f) => ({ ...f, highlights: { ...f.highlights, thresholds } }))
              }
              onSelect={openInOverview}
            />
            <OverviewSection
              key={'overview-' + resetKey}
              data={data}
              scope={filters.scope}
              period={filters.overview.period}
              sectionRef={overviewRef}
              loading={loading}
              onScopeChange={(scope) => setFilters((f) => ({ ...f, scope }))}
              onPeriodChange={(period) =>
                setFilters((f) => ({ ...f, overview: { ...f.overview, period } }))
              }
              onThresholdsChange={(thresholds) =>
                setFilters((f) => ({ ...f, overview: { ...f.overview, thresholds } }))
              }
              onReset={() =>
                setFilters((f) => ({ ...f, scope: {}, overview: { thresholds: f.overview.thresholds } }))
              }
              onHome={goHome}
            />
          </>
        )}
      </main>
    </>
  );
}
