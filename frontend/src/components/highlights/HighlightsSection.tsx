import { useEffect, useState } from 'react';
import { TOP_HIGHLIGHTS } from '../../constants/chart.ts';
import { formatRange, plural } from '../../helpers/format.ts';
import { highlightKey, pickTopHighlights } from '../../helpers/highlights.ts';
import type { PeriodId } from '../../types/dashboard.ts';
import type { HighlightsSectionProps } from '../../types/props.ts';
import { DateRangeForm } from '../common/DateRangeForm.tsx';
import { Icon } from '../common/Icon.tsx';
import { IssuesList } from '../common/IssuesList.tsx';
import { PeriodSelect } from '../common/PeriodSelect.tsx';
import { ThresholdsForm } from '../common/ThresholdsForm.tsx';
import { HighlightCard } from './HighlightCard.tsx';

export function HighlightsSection({
  data,
  period,
  onPeriodChange,
  onThresholdsChange,
  onSelect,
}: HighlightsSectionProps) {
  // True after "Custom range" is picked but before the dates are applied.
  const [editingDates, setEditingDates] = useState(false);
  const [showAll, setShowAll] = useState(false);
  useEffect(() => setShowAll(false), [data]);

  const { highlights, highlightWindow: window } = data;
  const top = pickTopHighlights(highlights, TOP_HIGHLIGHTS);
  const selected: PeriodId =
    editingDates || period?.preset === 'custom'
      ? 'custom'
      : (period?.preset ?? data.defaultPeriods.highlights);

  function changePeriod(id: PeriodId) {
    setEditingDates(id === 'custom');
    if (id !== 'custom') onPeriodChange({ preset: id });
  }

  return (
    <section className="highlights">
      <div className="section-top">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> THRESHOLD MONITOR
          </div>
          <h1 id="highlights-title" tabIndex={-1}>
            Highlights
          </h1>
        </div>
        <PeriodSelect
          label="Highlights period"
          className="highlight-filter"
          periods={data.periods}
          value={selected}
          onChange={changePeriod}
        />
      </div>
      {selected === 'custom' && (
        <DateRangeForm
          key={window.from + window.to}
          ariaLabel="Custom Highlights dates"
          fromLabel="Highlights from"
          toLabel="Highlights through"
          submitLabel="Apply dates"
          bounds={{ from: data.first, to: data.last }}
          initial={window}
          onApply={(range) => onPeriodChange({ preset: 'custom', range })}
        />
      )}
      <ThresholdsForm
        section="Highlights"
        rules={data.rules}
        defaults={data.defaultRules}
        onApply={onThresholdsChange}
      />
      <p className="highlight-dates">{formatRange(window.from, window.to)}</p>
      {highlights.length ? (
        <>
          <div className="alerts" id="threshold-alerts">
            {(showAll ? highlights : top).map((h) => (
              <HighlightCard
                key={highlightKey(h)}
                item={h}
                singleDay={window.from === window.to}
                onSelect={onSelect}
              />
            ))}
          </div>
          <div className="alerts-bottom">
            <span>
              {highlights.length} service threshold {plural(highlights.length, 'alert')} in this
              period
            </span>
            {highlights.length > top.length && (
              <button
                aria-controls="threshold-alerts"
                aria-expanded={showAll}
                onClick={() => setShowAll(!showAll)}
              >
                {showAll ? 'Show fewer' : 'View all ' + highlights.length + ' alerts'}{' '}
                <Icon name="arrow" size={14} />
              </button>
            )}
          </div>
        </>
      ) : (
        <p className="clear">No threshold breaches in the reported data.</p>
      )}
      <IssuesList items={data.highlightIssues} />
    </section>
  );
}
