import { useState } from 'react';
import type { ThresholdsFormProps } from '../../types/props.ts';

export function ThresholdsForm({ section, rules, defaults, onApply }: ThresholdsFormProps) {
  const [error, setError] = useState(String(rules.errorPercent));
  const [cost, setCost] = useState(String(rules.costIncreasePercent));

  function restoreDefaults() {
    setError(String(defaults.errorPercent));
    setCost(String(defaults.costIncreasePercent));
    onApply({ errorPercent: defaults.errorPercent, costIncreasePercent: defaults.costIncreasePercent });
  }

  return (
    <details className="thresholds">
      <summary>
        {section} thresholds{' '}
        <span>
          Error &gt; {rules.errorPercent}% · Cost increase &gt; {rules.costIncreasePercent}%
        </span>
      </summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onApply({ errorPercent: Number(error), costIncreasePercent: Number(cost) });
        }}
      >
        <label>
          Daily error rate (%)
          <input
            type="number"
            min="0"
            max="100"
            step="any"
            required
            value={error}
            onChange={(e) => setError(e.target.value)}
          />
        </label>
        <label>
          Daily cost increase (%)
          <input
            type="number"
            min="0"
            step="any"
            required
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </label>
        <button>Apply thresholds</button>
        <button type="button" onClick={restoreDefaults}>
          Restore defaults
        </button>
        <p>
          Cost is compared with the same service and region’s previous {rules.baselineDays} complete
          days.
        </p>
      </form>
    </details>
  );
}
