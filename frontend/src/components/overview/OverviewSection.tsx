import { useState } from 'react';
import type { PeriodId } from '../../types/dashboard.ts';
import type { OverviewSectionProps } from '../../types/props.ts';
import { DateRangeForm } from '../common/DateRangeForm.tsx';
import { Icon } from '../common/Icon.tsx';
import { IssuesList } from '../common/IssuesList.tsx';
import { PeriodSelect } from '../common/PeriodSelect.tsx';
import { ThresholdsForm } from '../common/ThresholdsForm.tsx';
import { RegionCard } from './RegionCard.tsx';
import { ScopeFilters } from './ScopeFilters.tsx';

export function OverviewSection({
  data,
  scope,
  period,
  sectionRef,
  loading,
  onScopeChange,
  onPeriodChange,
  onThresholdsChange,
  onReset,
  onHome,
}: OverviewSectionProps) {
  // True after "Custom range" is picked but before the dates are applied.
  const [editingDates, setEditingDates] = useState(false);
  const selected: PeriodId =
    editingDates || period?.preset === 'custom'
      ? 'custom'
      : (period?.preset ?? data.defaultPeriods.overview);

  function changePeriod(id: PeriodId) {
    setEditingDates(id === 'custom');
    if (id !== 'custom') onPeriodChange({ preset: id });
  }

  return (
    <section ref={sectionRef} className="overview">
      <div className="section-top">
        <div>
          <div className="eyebrow">
            <Icon name="grid" size={13} /> REGIONAL METRICS
          </div>
          <h2>Overview</h2>
        </div>
      </div>
      <ThresholdsForm
        section="Overview"
        rules={data.overviewRules}
        defaults={data.defaultRules}
        onApply={onThresholdsChange}
      />
      <div className="filters">
        <PeriodSelect
          label="Overview period"
          periods={data.periods}
          value={selected}
          onChange={changePeriod}
        />
        <ScopeFilters options={data.options} scope={scope} onChange={onScopeChange} />
        <button
          className="reset"
          onClick={() => {
            setEditingDates(false);
            onReset();
          }}
        >
          Reset
        </button>
      </div>
      {selected === 'custom' && (
        <DateRangeForm
          key={data.from + data.to}
          fromLabel="From"
          toLabel="Through"
          submitLabel="Apply range"
          bounds={{ from: data.first, to: data.last }}
          initial={{ from: data.from, to: data.to }}
          onApply={(range) => onPeriodChange({ preset: 'custom', range })}
        />
      )}
      <IssuesList items={data.issues} />
      <div className="panels" aria-busy={loading}>
        {data.panels.map((panel) => (
          <RegionCard key={panel.region} panel={panel} rules={data.overviewRules} />
        ))}
      </div>
      <button className="return-home" onClick={onHome}>
        ↑ Back to dashboard home
      </button>
    </section>
  );
}
