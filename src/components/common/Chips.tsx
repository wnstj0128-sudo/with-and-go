export interface ChipOption<T extends string> {
  value: T;
  label: string;
  count?: number;
  /** 의미 있는 상태에만 쓴다. 붉은색은 긴급, 호박색은 주의. */
  tone?: 'error' | 'warning';
}

const TONE_CLASS = { error: 'chip-error', warning: 'chip-warning' } as const;

export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ChipOption<T>[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((o) => {
        const on = o.value === value;
        const stateClass = o.tone
          ? TONE_CLASS[o.tone]
          : on
            ? 'border-fx-primary bg-fx-primary-soft text-fx-text'
            : 'border-fx-border text-fx-text-muted hover:text-fx-text';
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fx-primary ${stateClass}`}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={o.tone ? 'text-xs font-bold tabular-nums' : 'text-xs tabular-nums text-fx-text-muted'}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
