import { useState } from 'react';
import type { DateRange } from '../../types/dashboard.ts';
import type { DateRangeFormProps } from '../../types/props.ts';

/** Remount (change its `key`) to reset the draft to a new `initial` range. */
export function DateRangeForm({
  ariaLabel,
  fromLabel,
  toLabel,
  submitLabel,
  bounds,
  initial,
  onApply,
}: DateRangeFormProps) {
  const [draft, setDraft] = useState<DateRange>(initial);
  return (
    <form
      className="custom"
      aria-label={ariaLabel}
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draft);
      }}
    >
      <label>
        {fromLabel}
        <input
          required
          type="date"
          min={bounds.from}
          max={draft.to}
          value={draft.from}
          onChange={(e) => setDraft({ ...draft, from: e.target.value })}
        />
      </label>
      <label>
        {toLabel}
        <input
          required
          type="date"
          min={draft.from}
          max={bounds.to}
          value={draft.to}
          onChange={(e) => setDraft({ ...draft, to: e.target.value })}
        />
      </label>
      <button>{submitLabel}</button>
    </form>
  );
}
